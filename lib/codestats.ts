import { clamp } from "badges-core";

export interface CodeStatsUser {
  user: string;
  total_xp: number;
  new_xp: number;
  languages: Record<string, { xps: number; new_xps: number }>;
  /** XP earned per day, "YYYY-MM-DD" keys, for roughly the last year */
  dates: Record<string, number>;
}

/** Level, XP and progress towards the next level */
export interface Stat {
  level: number;
  xp: number;
  progress: number;
}

/** Code::Stats level formula: https://codestats.net/ */
export const LEVEL_FACTOR = 0.025;

export const levelOf = (xp: number): number => Math.floor(LEVEL_FACTOR * Math.sqrt(xp));

export const xpForLevel = (level: number): number => (level / LEVEL_FACTOR) ** 2;

export function stat(xp: number): Stat {
  const level = levelOf(xp);
  const current = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, xp, progress: clamp((xp - current) / (next - current), 0, 1) };
}

/** XP still missing for the next level */
export const xpToNext = ({ level, xp }: Stat): number => Math.max(0, Math.ceil(xpForLevel(level + 1) - xp));

export const formatNumber = (value: number): string => value.toLocaleString("en-US");

async function api(user: string): Promise<CodeStatsUser> {
  const res = await fetch(`https://codestats.net/api/users/${encodeURIComponent(user)}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 404) {
    throw new Error("User not found");
  }
  if (!res.ok) {
    throw new Error(`Code::Stats error ${res.status}`);
  }
  return (await res.json()) as CodeStatsUser;
}

export async function getUser(user: string | null): Promise<CodeStatsUser> {
  if (!user) {
    throw new Error("Add ?user=NAME to the URL");
  }
  return api(user);
}

/** Finds a language by name, ignoring case; returns the name as Code::Stats spells it */
export function findLanguage(data: CodeStatsUser, name: string): [name: string, xp: number] | undefined {
  const key = name.toLowerCase();
  const found = Object.entries(data.languages).find(([language]) => language.toLowerCase() === key);
  return found && [found[0], found[1].xps];
}

/** Languages sorted by XP, largest first */
export const topLanguages = (data: CodeStatsUser): [name: string, xp: number][] =>
  Object.entries(data.languages)
    .map(([name, { xps }]): [string, number] => [name, xps])
    .sort((a, b) => b[1] - a[1]);
