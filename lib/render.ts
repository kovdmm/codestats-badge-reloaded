import {
  activity as drawActivity,
  activityDays,
  badge as drawBadge,
  card as drawCard,
  cut,
  palette,
  shares,
  strip,
  type ActivityOptions,
  type BadgeOptions,
  type CardOptions as CoreCardOptions,
  type CommonOptions,
  type Entry,
  type Look,
  type Theme,
} from "badges-core";
import { formatNumber, stat, xpToNext, type CodeStatsUser, type Stat } from "./codestats.js";

export type { ActivityOptions, BadgeOptions, CommonOptions };

export interface CardOptions extends Omit<CoreCardOptions, "layout"> {
  layout?: "rows" | "grid" | "compact-bar";
}

/** Colors of the original Code::Stats badge */
const THEME = {
  dark: {
    bg: "#0d1117",
    border: "#30363d",
    title: "#58a6ff",
    text: "#c9d1d9",
    muted: "#8b949e",
    track: "#30363d",
    accent: "#58a6ff",
    square: "#4caf50",
    empty: "#44444444",
  },
  light: {
    bg: "#ffffff",
    border: "#d0d7de",
    title: "#0969da",
    text: "#24292f",
    muted: "#57606a",
    track: "#d0d7de",
    accent: "#0969da",
    square: "#8bc34a",
    empty: "#eeeeeeec",
  },
} satisfies Theme;
const BADGE_COLORS: Record<string, string> = { blue: "#0969da", red: "#b1361e" };
const PILL = "#0969da";

/** Where this site differs from the others: narrower bars, long names cut, a bar for the total under the header */
const LOOK: Look = {
  theme: THEME,
  trackWidth: 150,
  rowsLabelMax: 18,
  gridLabelMax: 14,
  rowsTop: (progressBar) => (progressBar ? 94 : 78),
  gridTop: 94,
};

/** One language as a card entry; `accent` is the bar color of the theme being drawn */
const entry = (label: string, s: Stat, accent: string): Entry => ({
  label,
  level: `Level ${s.level}`,
  value: `${formatNumber(s.xp)} XP`,
  progress: s.progress,
  barColor: accent,
  pillColor: PILL,
});

/**
 * Renders a one-line strip: language, progress to the next level, level and XP.
 * @param label The name for the strip (a language or "Total")
 */
export const bar = (label: string, s: Stat, options: CommonOptions = {}): string =>
  strip(entry(label, s, palette(options.theme, THEME).accent), LOOK, options);

/**
 * Renders a Code::Stats card with the total level and the top languages.
 * @param data The Code::Stats user data
 * @param languages Languages to list, already sorted and limited
 */
export function card(data: CodeStatsUser, languages: [name: string, xp: number][], options: CardOptions = {}): string {
  const { layout = "rows" } = options;
  const t = palette(options.theme, THEME);
  if (layout === "compact-bar")
    return shares({ title: `${cut(data.user, 24)}: top languages`, titleFill: t.title, languages }, LOOK, options);
  const total = stat(data.total_xp);
  return drawCard(
    {
      title: `${cut(data.user, 28)} on Code::Stats`,
      titleFill: t.title,
      lead: `Level ${total.level}`,
      leadFill: t.text,
      summary: `${formatNumber(total.xp)} XP · ${formatNumber(xpToNext(total))} XP to next level`,
      total: { progress: total.progress, fill: t.accent },
      entries: languages.map(([name, xp]) => entry(name, stat(xp), t.accent)),
    },
    LOOK,
    { ...options, layout },
  );
}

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
 * Renders an activity heatmap: XP per day (UTC) over the last year.
 * @param data The Code::Stats user data
 */
export function activity(data: CodeStatsUser, options: ActivityOptions = {}): string {
  const t = palette(options.theme, THEME);
  const daily = activityDays(options).map((day): [day: string, xp: number] => [day, data.dates[day] ?? 0]);
  // levels are relative to the days that are drawn
  const levels = quartiles(daily.map(([, xp]) => xp));
  const total = daily.reduce((sum, [, xp]) => sum + xp, 0);
  const days = daily.filter(([, xp]) => xp > 0).length;
  const cells = daily.map(([day, xp]) => ({
    paint: xp > 0 ? `fill="${t.square}" fill-opacity="${OPACITIES[activityLevel(xp, levels)]}"` : `fill="${t.empty}"`,
    tip: `${day}: ${formatNumber(xp)} XP`,
  }));
  return drawActivity(
    {
      title: `${cut(data.user, 28)}: ${formatNumber(total)} XP on ${days} days in the last year`,
      titleFill: t.title,
      cells,
    },
    THEME,
    options,
  );
}

/**
 * Generates an SVG badge with a label and value.
 * @param fill The background color for the right side of the badge ("blue", "red" or a hex color)
 */
export const badge = (label: string, value: string, fill: string, options: BadgeOptions = {}): string =>
  drawBadge(label, value, BADGE_COLORS[fill] ?? fill, options);
