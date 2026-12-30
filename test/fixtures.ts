/** Canned data shared by the snapshot test and the fixture server. */
import type { CodeStatsUser } from "../lib/codestats.js";

export const NOW = new Date("2026-12-30T12:00:00Z");
export const LONG = "AVeryLongLanguageNameThatDoesNotFit";

const day = (offset: number) => new Date(NOW.getTime() - offset * 86_400_000).toISOString().slice(0, 10);
const language = (xps: number) => ({ xps, new_xps: 0 });
const dates: Record<string, number> = {};
for (let i = 0; i < 330; i++) {
  const r = (i * 7919) % 13;
  if (r > 3) dates[day(i)] = r * r * 40;
}
export const sample: CodeStatsUser = {
  user: "kovdmm",
  total_xp: 1_234_567,
  new_xp: 0,
  languages: {
    TypeScript: language(600_000),
    Rust: language(300_000),
    "C#": language(150_000),
    "<unknown>": language(90_000),
    Python: language(60_000),
    Markdown: language(34_567),
    [LONG]: language(20_000),
    Go: language(12_000),
    Lua: language(6_000),
    Zig: language(3_000),
  },
  dates,
};

/** Replaces fetch with the canned Code::Stats API. */
export function cannedFetch(): typeof fetch {
  return (async (url: string) => {
    const user = decodeURIComponent(url.split("/users/")[1] ?? "");
    if (user === "nobody") return new Response("", { status: 404 });
    if (user === "broken") return new Response("", { status: 503 });
    return Response.json({ ...sample, user });
  }) as unknown as typeof fetch;
}
