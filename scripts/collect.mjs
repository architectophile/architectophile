// Counts the owner's commits across every repository (public and private) of the configured owners,
// straight from git history, and writes aggregate numbers only — no repository names, messages or code.
//
// env: GH_TOKEN (repo scope) · STATS_OWNERS ("user,org") · STATS_EMAILS ("a@x,b@y") · STATS_TZ (default Asia/Seoul)
// out: .cache/stats.json
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const token = required("GH_TOKEN");
const owners = list(required("STATS_OWNERS"));
const emails = new Set(list(required("STATS_EMAILS")).map((e) => e.toLowerCase()));
const tz = process.env.STATS_TZ || "Asia/Seoul";
const cache = path.resolve(".cache");
const repoCache = path.join(cache, "repos");
fs.mkdirSync(repoCache, { recursive: true });

function required(name) {
  const v = process.env[name];
  if (!v) throw new Error(`missing env ${name}`);
  return v;
}
function list(v) {
  return v.split(",").map((s) => s.trim()).filter(Boolean);
}
const opaque = (s) => createHash("sha256").update(s).digest("hex").slice(0, 12);

async function api(url) {
  const res = await fetch(url.startsWith("http") ? url : `https://api.github.com${url}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "profile-stats" },
  });
  if (!res.ok) return { status: res.status, body: null, next: null };
  const next = /<([^>]+)>;\s*rel="next"/.exec(res.headers.get("link") ?? "")?.[1] ?? null;
  return { status: res.status, body: await res.json(), next };
}
async function all(url) {
  const out = [];
  for (let u = url; u; ) {
    const r = await api(u);
    if (!r.body) return r.status === 404 ? null : out;
    out.push(...r.body);
    u = r.next;
  }
  return out;
}

const me = (await api("/user")).body?.login;
const repos = [];
for (const owner of owners) {
  let rs = await all(`/orgs/${owner}/repos?type=all&per_page=100`);
  if (rs === null) {
    rs = owner === me
      ? (await all(`/user/repos?affiliation=owner&visibility=all&per_page=100`)).filter((r) => r.owner.login === owner)
      : await all(`/users/${owner}/repos?per_page=100`);
  }
  repos.push(...rs.filter((r) => !r.fork && r.size > 0));
}
console.log(`repositories: ${repos.length}`);

const seen = new Map(); // dedupe key → epoch seconds (imported histories repeat commits)
const languages = {};
let reposWithCommits = 0;
let reposActiveYear = 0;
const yearAgo = Date.now() / 1000 - 365 * 86400;

for (const r of repos) {
  const dir = path.join(repoCache, opaque(r.full_name) + ".git");
  const url = `https://x-access-token:${token}@github.com/${r.full_name}.git`;
  try {
    if (fs.existsSync(dir)) git(["--git-dir", dir, "fetch", "--quiet", "--prune", url, "+refs/heads/*:refs/heads/*"]);
    else git(["clone", "--quiet", "--bare", "--filter=blob:none", url, dir]);
  } catch {
    console.log(`skip ${opaque(r.full_name)} (clone failed)`);
    continue;
  }
  const log = git(["--git-dir", dir, "log", "--all", "--no-merges", "--format=%at%x09%ae%x09%s"]);
  let mine = 0;
  let recent = false;
  for (const line of log.split("\n")) {
    if (!line) continue;
    const [at, email, subject = ""] = line.split("\t");
    if (!emails.has(email.toLowerCase())) continue;
    mine++;
    const t = Number(at);
    if (t >= yearAgo) recent = true;
    seen.set(`${at}|${subject}`, t);
  }
  if (mine === 0) continue;
  reposWithCommits++;
  if (recent) reposActiveYear++;
  const langs = (await api(`/repos/${r.full_name}/languages`)).body ?? {};
  for (const [k, v] of Object.entries(langs)) languages[k] = (languages[k] ?? 0) + v;
}

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 512 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
}

const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "short" });
const daily = {};
const hours = Array(24).fill(0);
const weekdays = Array(7).fill(0);
const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
for (const t of seen.values()) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(t * 1000)).map((x) => [x.type, x.value]));
  const day = `${p.year}-${p.month}-${p.day}`;
  daily[day] = (daily[day] ?? 0) + 1;
  hours[Number(p.hour)]++;
  weekdays[wd[p.weekday]]++;
}

const stats = {
  generatedAt: new Date().toISOString(),
  tz,
  totalCommits: seen.size,
  reposWithCommits,
  reposActiveYear,
  daily,
  hours,
  weekdays,
  languages,
};
fs.writeFileSync(path.join(cache, "stats.json"), JSON.stringify(stats));
console.log(`commits: ${stats.totalCommits} · active days: ${Object.keys(daily).length}`);
