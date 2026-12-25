import { formatNumber, stat, xpToNext, type CodeStatsUser, type Stat } from "./codestats.js";
import { langColor } from "./langColors.js";
import { clamp, roundTo } from "./math.js";

export interface CommonOptions {
  theme?: string | null;
  borderless?: boolean;
  width?: string | null;
}

export interface CardOptions extends CommonOptions {
  limit?: string | null;
  lang?: string | null;
  compact?: boolean;
  progressBar?: boolean;
  layout?: "rows" | "grid" | "compact-bar";
}

export interface ActivityOptions extends CommonOptions {
  now?: Date;
  weekStart?: string | null;
}

/** Colors of the original Code::Stats badge */
const DARK = {
  bg: "#0d1117",
  border: "#30363d",
  title: "#58a6ff",
  text: "#c9d1d9",
  muted: "#8b949e",
  track: "#30363d",
  accent: "#58a6ff",
  square: "#4caf50",
  empty: "#44444444",
};
const LIGHT: typeof DARK = {
  bg: "#ffffff",
  border: "#d0d7de",
  title: "#0969da",
  text: "#24292f",
  muted: "#57606a",
  track: "#d0d7de",
  accent: "#0969da",
  square: "#8bc34a",
  empty: "#eeeeeeec",
};
const BADGE_COLORS: Record<string, string> = { blue: "#0969da", red: "#b1361e" };
const PILL = "#0969da";
const FONT = `font-family="Segoe UI, Helvetica, Arial, sans-serif"`;

type Palette = typeof DARK;

const esc = (v: unknown) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const palette = (theme?: string | null): Palette => (theme === "light" || theme === "auto" ? LIGHT : DARK);
const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/**
 * Generates CSS rules for the "auto" theme, which adapts to the viewer's preferred color scheme.
 * The light palette is drawn, and the rules swap every color to its dark counterpart.
 * @param theme The theme string (should be "auto" to enable this behavior)
 * @returns A style tag with media queries for dark mode, or an empty string if not "auto"
 */
function autoStyle(theme?: string | null): string {
  if (theme !== "auto") return "";
  const rules = (Object.keys(LIGHT) as (keyof Palette)[]).map((key) => {
    const property = key === "border" ? "stroke" : "fill";
    return `[${property}="${LIGHT[key]}"]{${property}:${DARK[key]}}`;
  });
  return `<style>@media (prefers-color-scheme:dark){${rules.join("")}}</style>`;
}

/**
 * Determines the actual size to use for an SVG dimension based on the requested size and natural size.
 * @param natural The natural size of the SVG dimension
 * @param requested The requested size as a string (e.g., from query parameters)
 * @returns The computed size in pixels
 */
function sized(natural: number, requested?: string | null): number {
  const px = Number(requested);
  return px > 0 ? Math.round(clamp(px, 50, 2000)) : natural;
}

/**
 * Opens an SVG tag with the specified width and height, and sets the displayed size.
 * @param width The natural width of the SVG
 * @param height The natural height of the SVG
 * @param shown The displayed width of the SVG
 * @returns An SVG opening tag string
 */
function open(width: number, height: number, shown: number): string {
  const root = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" ${FONT}`;
  return `${root} width="${shown}" height="${Math.round((height * shown) / width)}"`;
}

const frame = (width: number, height: number, t: Palette, borderless?: boolean) =>
  `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="6" fill="${t.bg}" stroke="${borderless ? "none" : t.border}"/>`;

/**
 * Renders a single line for a language: name, progress to the next level, level and XP.
 * @param label The name of the language
 * @param s Level, XP and progress of the language
 * @param y The vertical position for the line
 * @param t The color palette to use
 * @param total The total width of the image
 * @param progressBar Whether to show the progress bar
 * @returns An SVG string representing the language line
 */
function row(label: string, s: Stat, y: number, t: Palette, total: number, progressBar = true): string {
  const extra = total - 495;
  const track = 150 + extra;
  const width = Math.max(4, Math.round(s.progress * track));
  const levelX = progressBar ? 305 + extra : Math.round(total / 2);
  const xpX = total - 20;
  return `<text x="20" y="${y + 9}" fill="${t.text}" font-size="13">${esc(cut(label, 18))}</text>
${
  progressBar
    ? `<rect x="140" y="${y}" width="${track}" height="10" rx="5" fill="${t.track}"/>
<rect x="140" y="${y}" width="${width}" height="10" rx="5" fill="${t.accent}"/>`
    : ""
}
<text x="${levelX}" y="${y + 9}" fill="${t.text}" font-size="12">Level ${s.level}</text>
<text x="${xpX}" y="${y + 9}" fill="${t.muted}" font-size="12" text-anchor="end">${formatNumber(s.xp)} XP</text>`;
}

function gridItem(label: string, s: Stat, index: number, width: number, t: Palette): string {
  const columnGap = 12;
  const columnWidth = (width - 40 - columnGap) / 2;
  const x = 20 + (index % 2) * (columnWidth + columnGap);
  const y = 94 + Math.floor(index / 2) * 58;
  const text = `Level ${s.level}`;
  const pillWidth = Math.max(50, Math.round(text.length * 7 + 16));
  const pillX = x + columnWidth - pillWidth - 10;

  return `<rect x="${x}" y="${y}" width="${columnWidth}" height="48" rx="6" fill="${t.track}"/>
<text x="${x + 12}" y="${y + 18}" fill="${t.text}" font-size="13">${esc(cut(label, 14))}</text>
<rect x="${pillX}" y="${y + 8}" width="${pillWidth}" height="22" rx="11" fill="${PILL}"/>
<text x="${pillX + pillWidth / 2}" y="${y + 23}" fill="#ffffff" font-size="11" text-anchor="middle">${text}</text>
<text x="${x + 12}" y="${y + 39}" fill="${t.muted}" font-size="11">${formatNumber(s.xp)} XP</text>`;
}

/**
 * Renders a one-line strip: language, progress to the next level, level and XP.
 * @param label The label for the strip (a language or "Total")
 * @param s Level, XP and progress to show
 * @param options Rendering options
 * @returns An SVG string representing the strip
 */
export function bar(label: string, s: Stat, options: CommonOptions = {}): string {
  const t = palette(options.theme);
  const shown = sized(495, options.width);
  const width = Math.max(495, shown);
  return `${open(width, 36, shown)}>${autoStyle(options.theme)}
${frame(width, 36, t, options.borderless)}
${row(label, s, 13, t, width)}
</svg>`;
}

/**
 * Renders the compact-bar card: a title, one bar split by language shares and two columns of languages.
 * Shares are counted from the XP of the shown languages only.
 * @param user The user name for the title
 * @param languages Languages to show: display name and XP, sorted, already limited
 * @param options Rendering options for the card
 * @returns An SVG string representing the card
 */
function compactBar(user: string, languages: [name: string, xp: number][], options: CardOptions): string {
  const { theme, borderless } = options;
  const t = palette(theme);
  const shown = sized(495, options.width);
  const width = Math.max(495, shown);
  const inner = width - 50;
  const sum = languages.reduce((total, [, xp]) => total + xp, 0);
  const share = (xp: number) => (sum > 0 ? xp / sum : 0);
  const perColumn = Math.ceil(languages.length / 2);
  const height = 80 + perColumn * 25 + 10;

  let x = 0;
  const segments = languages
    .map(([name, xp]) => {
      const w = roundTo(share(xp) * inner, 2);
      const rect = `<rect x="${roundTo(25 + x, 2)}" y="55" width="${w}" height="8" fill="${langColor(name)}"/>`;
      x += w;
      return rect;
    })
    .join("\n");

  const items = languages
    .map(([name, xp], i) => {
      const column = Math.floor(i / perColumn);
      const cx = 25 + column * (inner / 2);
      const y = 80 + (i % perColumn) * 25;
      return `<circle cx="${roundTo(cx + 5, 2)}" cy="${y + 6}" r="5" fill="${langColor(name)}"/>
<text x="${roundTo(cx + 15, 2)}" y="${y + 10}" fill="${t.text}" font-size="12">${esc(cut(name, 18))} ${roundTo(share(xp) * 100, 1).toFixed(1)}%</text>`;
    })
    .join("\n");

  return `${open(width, height, shown)}>${autoStyle(theme)}
<clipPath id="bar"><rect x="25" y="55" width="${inner}" height="8" rx="4"/></clipPath>
${frame(width, height, t, borderless)}
<text x="25" y="35" fill="${t.title}" font-size="18" font-weight="bold">${esc(cut(user, 24))}: top languages</text>
<rect x="25" y="55" width="${inner}" height="8" rx="4" fill="${t.track}"/>
<g clip-path="url(#bar)">
${segments}
</g>
${items}
</svg>`;
}

/**
 * Renders a Code::Stats card with the total level and the top languages.
 * @param data The Code::Stats user data
 * @param languages Languages to list, already sorted and limited
 * @param options Rendering options for the card
 * @returns An SVG string representing the user's card
 */
export function card(data: CodeStatsUser, languages: [name: string, xp: number][], options: CardOptions = {}): string {
  const { theme, borderless, compact, progressBar = true, layout = "rows" } = options;
  if (layout === "compact-bar") return compactBar(data.user, languages, options);
  const t = palette(theme);
  const total = stat(data.total_xp);
  const gridRows = Math.ceil(languages.length / 2);
  const rowsTop = progressBar ? 94 : 78;
  const height = compact ? 72 : layout === "grid" ? 106 + gridRows * 58 : rowsTop + 12 + languages.length * 26;

  const shown = sized(495, options.width);
  const width = Math.max(495, shown);

  const rows = compact
    ? ""
    : layout === "grid"
      ? languages.map(([name, xp], i) => gridItem(name, stat(xp), i, width, t)).join("\n")
      : languages.map(([name, xp], i) => row(name, stat(xp), rowsTop + i * 26, t, width, progressBar)).join("\n");

  const totalBar =
    progressBar && !compact
      ? `<rect x="20" y="66" width="${width - 40}" height="8" rx="4" fill="${t.track}"/>
<rect x="20" y="66" width="${Math.max(4, Math.round(total.progress * (width - 40)))}" height="8" rx="4" fill="${t.accent}"/>`
      : "";

  return `${open(width, height, shown)}>${autoStyle(theme)}
${frame(width, height, t, borderless)}
<text x="20" y="32" fill="${t.title}" font-size="18" font-weight="bold">${esc(cut(data.user, 28))} on Code::Stats</text>
<text x="20" y="55" fill="${t.muted}" font-size="13"><tspan fill="${t.text}" font-weight="bold">Level ${total.level}</tspan> · ${formatNumber(total.xp)} XP · ${formatNumber(xpToNext(total))} XP to next level</text>
${totalBar}
${rows}
</svg>`;
}

const DAY = 86_400_000;
/** Opacity of a day's square by activity quartile, as in the original badge */
const OPACITIES = [0.3, 0.55, 0.8, 1];

/** The XP values that split non-zero days into four levels */
export function quartiles(values: number[]): [number, number, number] {
  const sorted = values.filter((xp) => xp > 0).sort((a, b) => a - b);
  const at = (q: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]! : 0);
  return [at(0.25), at(0.5), at(0.75)];
}

export const activityLevel = (xp: number, [q1, q2, q3]: [number, number, number]): number =>
  xp <= q1 ? 0 : xp <= q2 ? 1 : xp <= q3 ? 2 : 3;

/**
 * Renders an activity heatmap. Each column represents a week, and each row represents a day (UTC).
 * @param data The Code::Stats user data
 * @param options Optional rendering options
 * @returns An SVG string representing the activity heatmap
 */
export function activity(data: CodeStatsUser, options: ActivityOptions = {}): string {
  const { theme, borderless, weekStart, now = new Date() } = options;
  const t = palette(theme);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  // weeks start on Sunday as on GitHub; weekStart=monday moves Sunday to the bottom row
  const shift = weekStart === "monday" ? 6 : 0;
  const start = today - (52 * 7 + ((new Date(today).getUTCDay() + shift) % 7)) * DAY;
  const shown = sized(621, options.width);
  const width = Math.max(621, shown);
  // 53 columns fill the width: 581px of grid at the natural size
  const scale = (width - 40) / 581;
  const px = (n: number) => roundTo(n * scale, 2);
  const height = Math.round(67 + 75 * scale);
  const daily: [day: string, xp: number][] = [];
  for (let time = start; time <= today; time += DAY) {
    const day = new Date(time).toISOString().slice(0, 10);
    daily.push([day, data.dates[day] ?? 0]);
  }
  // levels are relative to the days that are drawn
  const levels = quartiles(daily.map(([, xp]) => xp));
  const total = daily.reduce((sum, [, xp]) => sum + xp, 0);
  const days = daily.filter(([, xp]) => xp > 0).length;
  let cells = "";
  for (const [i, [day, xp]] of daily.entries()) {
    const fill =
      xp > 0 ? `fill="${t.square}" fill-opacity="${OPACITIES[activityLevel(xp, levels)]}"` : `fill="${t.empty}"`;
    cells += `<rect x="${20 + px(Math.floor(i / 7) * 11)}" y="${48 + px((i % 7) * 11)}" width="${px(9)}" height="${px(9)}" rx="${px(2)}" ${fill}><title>${day}: ${formatNumber(xp)} XP</title></rect>`;
  }
  return `${open(width, height, shown)}>${autoStyle(theme)}
${frame(width, height, t, borderless)}
<text x="20" y="30" fill="${t.title}" font-size="14" font-weight="bold">${esc(cut(data.user, 28))}: ${formatNumber(total)} XP on ${days} days in the last year</text>
${cells}
</svg>`;
}

export interface BadgeOptions {
  width?: string | null;
  height?: string | null;
}

/**
 * Generates an SVG badge with a label and value, styled according to the specified fill color and options.
 * @param label The text label for the left side of the badge
 * @param value The text value for the right side of the badge
 * @param fill The background color for the right side of the badge ("blue", "red" or a hex color)
 * @param options Additional options for the badge, such as width and height
 * @returns The SVG string representing the badge
 */
export function badge(label: string, value: string, fill: string, options: BadgeOptions = {}): string {
  const h = Math.round(clamp(Number(options.height) || 28, 16, 60));
  const flat = h < 24;
  const k = h / (flat ? 20 : 28);
  const font = (flat ? 11 : 12) * k;
  const pad = (flat ? 6 : 10) * k;
  const radius = Math.round((flat ? 3 : 4) * k);
  const size = (text: string) => Math.round(text.length * font * 0.625 + pad * 2);
  const natural = size(label) + size(value);
  // never narrower than the text needs
  const total = Math.round(clamp(Number(options.width) || 0, natural, 2000));
  const l = Math.round((size(label) * total) / natural);
  const v = total - l;
  const y = Math.round(h / 2 + font / 3);
  const color = BADGE_COLORS[fill] ?? fill;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${h}" ${FONT} width="${total}" height="${h}" font-size="${Math.round(font * 10) / 10}" font-weight="${flat ? "normal" : "bold"}">
<rect width="${total}" height="${h}" rx="${radius}" fill="#24292f"/>
<rect x="${l}" width="${v}" height="${h}" rx="${radius}" fill="${color}"/>
<rect x="${l}" width="${radius}" height="${h}" fill="${color}"/>
<text x="${l / 2}" y="${y}" fill="#ffffff" text-anchor="middle">${esc(label)}</text>
<text x="${l + v / 2}" y="${y}" fill="#ffffff" text-anchor="middle">${esc(value)}</text>
</svg>`;
}
