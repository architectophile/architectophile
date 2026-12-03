// Renders the profile cards (dark + light) from .cache/stats.json into assets/.
import fs from "node:fs";

const s = JSON.parse(fs.readFileSync(".cache/stats.json", "utf8"));
fs.mkdirSync("assets", { recursive: true });

const THEMES = {
  dark: {
    bg: "#0d1117", card: "#0f141b", border: "#262c36", text: "#e6edf3", muted: "#8b949e", faint: "#30363d",
    a1: "#8b5cf6", a2: "#22d3ee", a3: "#f472b6", empty: "#161b22",
    ramp: ["#161b22", "#1e3a5f", "#1f6feb", "#3fb5f0", "#7ee8fa"],
  },
  light: {
    bg: "#ffffff", card: "#ffffff", border: "#d0d7de", text: "#1f2328", muted: "#57606a", faint: "#eaeef2",
    a1: "#7c3aed", a2: "#0891b2", a3: "#db2777", empty: "#ebedf0",
    ramp: ["#ebedf0", "#c7e3fb", "#79b8ff", "#2f81f7", "#0b4fae"],
  },
};
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif`;
const MONO = `ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,monospace`;
const esc = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const n = (x) => x.toLocaleString("en-US");

// ---------- derived numbers ----------
const dayKey = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: s.tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const today = dayKey(new Date());
const addDays = (key, k) => {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + k);
  return d.toISOString().slice(0, 10);
};
const yearDays = Array.from({ length: 365 }, (_, i) => addDays(today, i - 364));
const yearCommits = yearDays.reduce((a, d) => a + (s.daily[d] ?? 0), 0);
const activeDays = yearDays.filter((d) => s.daily[d]).length;
const last30 = Array.from({ length: 30 }, (_, i) => addDays(today, -i)).reduce((a, d) => a + (s.daily[d] ?? 0), 0);
let current = 0;
for (let d = s.daily[today] ? today : addDays(today, -1); s.daily[d]; d = addDays(d, -1)) current++;
let longest = 0;
{
  const days = Object.keys(s.daily).sort();
  let run = 0;
  let prev = null;
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
}
const busiest = Math.max(...yearDays.map((d) => s.daily[d] ?? 0));
const updated = new Date(s.generatedAt).toISOString().slice(0, 10);

function svg(w, h, t, body, extraStyle = "") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<style>
text{font-family:${FONT}}
.mono{font-family:${MONO}}
.fade{opacity:0;animation:fade .7s ease-out forwards}
@keyframes fade{to{opacity:1}}
${extraStyle}
</style>
<defs>
<linearGradient id="acc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${t.a1}"/><stop offset="1" stop-color="${t.a2}"/></linearGradient>
</defs>
${body}
</svg>
`;
}
const frame = (w, h, t) => `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="14" fill="${t.card}" stroke="${t.border}"/>`;
const title = (x, y, label, t) =>
  `<rect x="${x}" y="${y - 11}" width="4" height="14" rx="2" fill="url(#acc)"/><text x="${x + 12}" y="${y}" font-size="14" font-weight="600" fill="${t.text}">${esc(label)}</text>`;

// ---------- banner ----------
function banner(t, mode) {
  const W = 840, H = 210;
  const glow = mode === "dark" ? 0.55 : 0.22;
  return svg(W, H, t, `
<defs>
<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter>
<clipPath id="clip"><rect width="${W}" height="${H}" rx="16"/></clipPath>
</defs>
<g clip-path="url(#clip)">
<rect width="${W}" height="${H}" fill="${mode === "dark" ? "#070b14" : "#f6f8fc"}"/>
<g filter="url(#blur)" opacity="${glow}">
<circle class="b1" cx="140" cy="40" r="120" fill="${t.a1}"/>
<circle class="b2" cx="700" cy="180" r="130" fill="${t.a2}"/>
<circle class="b3" cx="470" cy="-10" r="90" fill="${t.a3}"/>
</g>
<g opacity="${mode === "dark" ? 0.07 : 0.06}" stroke="${t.text}">
${Array.from({ length: 28 }, (_, i) => `<line x1="${i * 30}" y1="0" x2="${i * 30}" y2="${H}"/>`).join("")}
${Array.from({ length: 8 }, (_, i) => `<line x1="0" y1="${i * 30}" x2="${W}" y2="${i * 30}"/>`).join("")}
</g>
</g>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" fill="none" stroke="${t.border}"/>
<g class="fade">
<text x="48" y="72" class="mono" font-size="13" fill="${t.a2}" letter-spacing="2">$ whoami</text>
<text x="46" y="118" font-size="44" font-weight="800" fill="${t.text}" letter-spacing="-1">Jason Yoo</text>
<text x="48" y="150" font-size="17" fill="${t.text}" opacity=".85">Senior Full-Stack Engineer · Software Architect</text>
<text x="48" y="178" class="mono" font-size="12.5" fill="${t.muted}">Next.js · NestJS · TypeScript · GraphQL · PostgreSQL · AWS · LLM · Blockchain</text>
</g>
<g class="fade" style="animation-delay:.25s" transform="translate(632 58)">
<rect width="170" height="98" rx="12" fill="${mode === "dark" ? "#0d1117" : "#ffffff"}" fill-opacity=".72" stroke="${t.border}"/>
<text x="16" y="28" font-size="11" fill="${t.muted}" letter-spacing="1">COMMITS · 12 MONTHS</text>
<text x="16" y="66" class="mono" font-size="32" font-weight="700" fill="url(#acc)">${n(yearCommits)}</text>
<circle class="pulse" cx="20" cy="83" r="3.5" fill="#3fb950"/>
<text x="30" y="87" font-size="11" fill="${t.muted}">${activeDays} active days this year</text>
</g>`, `
.b1{animation:f1 14s ease-in-out infinite alternate}
.b2{animation:f2 17s ease-in-out infinite alternate}
.b3{animation:f1 11s ease-in-out infinite alternate-reverse}
@keyframes f1{to{transform:translate(90px,30px)}}
@keyframes f2{to{transform:translate(-110px,-20px)}}
.pulse{animation:p 1.6s ease-in-out infinite}
@keyframes p{50%{opacity:.25}}`);
}

// ---------- stats ----------
function stats(t) {
  const W = 840, H = 150;
  const items = [
    ["Commits", n(yearCommits), "last 12 months"],
    ["Active days", n(activeDays), `of 365 · ${Math.round((activeDays / 365) * 100)}%`],
    ["Longest streak", `${longest} days`, current > 1 ? `current ${current} days` : `${n(Math.round(yearCommits / Math.max(activeDays, 1)))} commits per active day`],
    ["Last 30 days", n(last30), `${n(s.reposActiveYear)} repositories active this year`],
  ];
  const cw = (W - 48 - 3 * 14) / 4;
  return svg(W, H, t, `${frame(W, H, t)}
${title(24, 34, "Activity", t)}
<text x="${W - 24}" y="34" text-anchor="end" font-size="11.5" fill="${t.muted}">incl. private &amp; proprietary repositories · updated ${updated}</text>
${items
  .map(([label, value, sub], i) => {
    const x = 24 + i * (cw + 14);
    return `<g class="fade" style="animation-delay:${i * 0.12}s" transform="translate(${x} 52)">
<rect width="${cw}" height="76" rx="10" fill="${t.bg}" stroke="${t.faint}"/>
<text x="14" y="22" font-size="11" fill="${t.muted}" letter-spacing=".5">${esc(label.toUpperCase())}</text>
<text x="14" y="52" class="mono" font-size="24" font-weight="700" fill="${i === 0 ? "url(#acc)" : t.text}">${esc(value)}</text>
<text x="14" y="68" font-size="10.5" fill="${t.muted}">${esc(sub)}</text>
</g>`;
  })
  .join("\n")}`);
}

// ---------- heatmap ----------
function heatmap(t) {
  const W = 840, cell = 11, gap = 3, step = cell + gap;
  const left = 46, top = 66;
  const end = new Date(`${today}T12:00:00Z`);
  const startOffset = 52 * 7 + end.getUTCDay();
  const first = addDays(today, -startOffset);
  const weeks = 53;
  const H = top + 7 * step + 46;
  const nz = yearDays.map((d) => s.daily[d] ?? 0).filter(Boolean).sort((a, b) => a - b);
  const q = (f) => nz[Math.floor((nz.length - 1) * f)] ?? 1;
  const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
  const lvl = (c) => (c === 0 ? 0 : c <= q1 ? 1 : c <= q2 ? 2 : c <= q3 ? 3 : 4);
  let cells = "";
  let months = "";
  let lastMonth = "";
  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < 7; d++) {
      const key = addDays(first, w * 7 + d);
      if (key > today) continue;
      const c = s.daily[key] ?? 0;
      cells += `<rect x="${left + w * step}" y="${top + d * step}" width="${cell}" height="${cell}" rx="2.5" fill="${t.ramp[lvl(c)]}"><title>${key}: ${c} commits</title></rect>`;
      if (d === 0) {
        const m = key.slice(0, 7);
        if (m !== lastMonth && w < weeks - 1 && !(w === 0 && addDays(key, 14).slice(0, 7) !== m)) {
          lastMonth = m;
          const label = new Date(`${key}T12:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" });
          months += `<text x="${left + w * step}" y="${top - 8}" font-size="10" fill="${t.muted}">${label}</text>`;
        }
      }
    }
  }
  const days = ["", "Mon", "", "Wed", "", "Fri", ""]
    .map((l, i) => (l ? `<text x="${left - 8}" y="${top + i * step + 9}" text-anchor="end" font-size="9.5" fill="${t.muted}">${l}</text>` : ""))
    .join("");
  const legendX = W - 24 - 5 * step - 70;
  const legend = `<text x="${legendX}" y="${H - 18}" font-size="10" fill="${t.muted}">Less</text>
${t.ramp.map((c, i) => `<rect x="${legendX + 28 + i * step}" y="${H - 27}" width="${cell}" height="${cell}" rx="2.5" fill="${c}"/>`).join("")}
<text x="${legendX + 32 + 5 * step}" y="${H - 18}" font-size="10" fill="${t.muted}">More</text>`;
  return svg(W, H, t, `${frame(W, H, t)}
${title(24, 34, "Commit calendar", t)}
<text x="${W - 24}" y="34" text-anchor="end" font-size="11.5" fill="${t.muted}"><tspan class="mono" fill="${t.text}" font-weight="600">${n(yearCommits)}</tspan> commits in the last year · busiest day ${busiest}</text>
<g class="fade">${months}${days}${cells}</g>
<text x="24" y="${H - 18}" font-size="10" fill="${t.muted}">Counted from git history · ${esc(s.tz)}</text>
${legend}`);
}

// ---------- languages ----------
const LANG_COLORS = {
  TypeScript: "#3178c6", JavaScript: "#f1e05a", Python: "#3572A5", Dart: "#00B4AB", Solidity: "#AA6746",
  CSS: "#663399", HTML: "#e34c26", Go: "#00ADD8", Java: "#b07219", Kotlin: "#A97BFF", Swift: "#F05138",
  Shell: "#89e051", SCSS: "#c6538c", "C++": "#f34b7d", C: "#555555", Rust: "#dea584",
};
function languages(t) {
  const W = 413, H = 230;
  const footer = `<text x="24" y="${H - 20}" font-size="10.5" fill="${t.muted}">across ${s.reposWithCommits} repositories I committed to · by code size</text>`;
  const hidden = new Set(["HTML", "CSS", "SCSS", "Shell", "Dockerfile", "Makefile", "Procfile", "PLpgSQL", "Batchfile", "PowerShell", "Ruby", "Objective-C", "Swift", "Kotlin", "CMake", "C++", "C"]);
  const entries = Object.entries(s.languages).filter(([k]) => !hidden.has(k)).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((a, [, v]) => a + v, 0) || 1;
  const top = entries.slice(0, 5);
  const other = total - top.reduce((a, [, v]) => a + v, 0);
  if (other / total > 0.005) top.push(["Other", other]);
  let x = 24;
  const barW = W - 48;
  const bar = top
    .map(([k, v]) => {
      const w = Math.max((v / total) * barW, 2);
      const r = `<rect x="${x}" y="54" width="${w}" height="10" fill="${LANG_COLORS[k] ?? t.muted}"/>`;
      x += w;
      return r;
    })
    .join("");
  const rows = top
    .map(([k, v], i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const px = 24 + col * (barW / 2), py = 98 + row * 30;
      return `<g class="fade" style="animation-delay:${i * 0.08}s"><circle cx="${px + 5}" cy="${py - 4}" r="5" fill="${LANG_COLORS[k] ?? t.muted}"/>
<text x="${px + 18}" y="${py}" font-size="12.5" fill="${t.text}">${esc(k)}</text>
<text x="${px + barW / 2 - 16}" y="${py}" text-anchor="end" class="mono" font-size="12" fill="${t.muted}">${((v / total) * 100).toFixed(1)}%</text></g>`;
    })
    .join("");
  return svg(W, H, t, `${frame(W, H, t)}
${title(24, 34, "Languages", t)}
${footer}
<clipPath id="bar"><rect x="24" y="54" width="${barW}" height="10" rx="5"/></clipPath>
<g clip-path="url(#bar)">${bar}</g>
${rows}`);
}

// ---------- rhythm ----------
function rhythm(t) {
  const W = 413, H = 230;
  const max = Math.max(...s.hours, 1);
  const bw = 12, gap = 3.3, base = 176, hMax = 104, x0 = 24;
  const peak = s.hours.indexOf(Math.max(...s.hours));
  const bars = s.hours
    .map((c, h) => {
      const bh = Math.max((c / max) * hMax, 2);
      return `<rect class="grow" style="animation-delay:${h * 0.03}s" x="${x0 + h * (bw + gap)}" y="${base - bh}" width="${bw}" height="${bh}" rx="3" fill="${h === peak ? "url(#acc)" : t.ramp[2]}" opacity="${h === peak ? 1 : 0.55 + 0.45 * (c / max)}"><title>${String(h).padStart(2, "0")}:00 · ${c}</title></rect>`;
    })
    .join("");
  const ticks = [0, 6, 12, 18, 23]
    .map((h) => `<text x="${x0 + h * (bw + gap) + bw / 2}" y="${base + 18}" text-anchor="middle" class="mono" font-size="10" fill="${t.muted}">${String(h).padStart(2, "0")}</text>`)
    .join("");
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const topDay = dayNames[s.weekdays.indexOf(Math.max(...s.weekdays))];
  return svg(W, H, t, `${frame(W, H, t)}
${title(24, 34, "Coding rhythm", t)}
<text x="${W - 24}" y="34" text-anchor="end" font-size="11.5" fill="${t.muted}">peak ${String(peak).padStart(2, "0")}:00 · most on ${topDay}</text>
<line x1="${x0}" y1="${base + 0.5}" x2="${W - 24}" y2="${base + 0.5}" stroke="${t.faint}"/>
${bars}${ticks}`, `.grow{transform-box:fill-box;transform-origin:bottom;transform:scaleY(0);animation:g .8s cubic-bezier(.2,.8,.2,1) forwards}@keyframes g{to{transform:scaleY(1)}}`);
}

for (const [mode, t] of Object.entries(THEMES)) {
  for (const [name, fn] of Object.entries({ banner, stats, heatmap, languages, rhythm })) {
    fs.writeFileSync(`assets/${name}-${mode}.svg`, fn(t, mode));
  }
}
console.log(`rendered · ${n(yearCommits)} commits / ${activeDays} active days / streak ${current} (longest ${longest})`);
