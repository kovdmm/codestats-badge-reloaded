import assert from "node:assert";
import test, { type TestContext } from "node:test";
import { GET as activity } from "../api/activity.js";
import { GET as badge } from "../api/badge.js";
import { GET as card } from "../api/card.js";
import { levelOf, stat, xpForLevel, type CodeStatsUser } from "../lib/codestats.js";
import { activityLevel, quartiles } from "../lib/render.js";

const day = (offset: number) => new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);
const language = (xps: number) => ({ xps, new_xps: 0 });
const sample: CodeStatsUser = {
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
  },
  dates: { [day(0)]: 100, [day(1)]: 400, [day(2)]: 900, [day(3)]: 5000, "2001-01-01": 7 },
};

function mockApi(t: TestContext, data: CodeStatsUser = sample) {
  t.mock.method(globalThis, "fetch", async () => Response.json(data));
}

async function call(handler: (request: Request) => Promise<Response>, query: string) {
  return (await handler(new Request(`http://localhost/api?${query}`))).text();
}

test("levels follow the Code::Stats formula", () => {
  assert.strictEqual(levelOf(0), 0);
  assert.strictEqual(levelOf(1_600), 1);
  assert.strictEqual(levelOf(1_234_567), 27);
  assert.strictEqual(xpForLevel(1), 1_600);
  assert.strictEqual(stat(800).progress, 0.5);
  assert.ok(stat(1_234_567).progress >= 0 && stat(1_234_567).progress <= 1);
});

test("handlers render data and errors", async (t) => {
  mockApi(t);
  assert.match(await call(card, "user=kovdmm"), /TypeScript/);
  assert.match(await call(badge, "user=kovdmm&lang=rust"), /Rust/);
  assert.match(await call(badge, "user=kovdmm&lang=rust"), /Level 13 · 300,000 XP/);
  assert.match(await call(badge, "user=kovdmm&lang=__proto__"), /Language not found/);
  for (const handler of [card, badge, activity]) assert.match(await call(handler, ""), /Add \?user=NAME/);
});

test("a missing profile says so", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("", { status: 404 }));
  for (const handler of [card, badge, activity]) assert.match(await call(handler, "user=nobody"), /User not found/);
  t.mock.method(globalThis, "fetch", async () => new Response("", { status: 503 }));
  assert.match(await call(card, "user=kovdmm"), /Code::Stats error 503/);
});

test("language names and usernames are escaped", async (t) => {
  mockApi(t, { ...sample, user: "a<b&c" });
  for (const handler of [card, activity]) {
    const svg = await call(handler, "user=x");
    assert.doesNotMatch(svg, /<unknown>|a<b/);
  }
  const svg = await call(card, "user=x");
  assert.match(svg, /&#60;unknown&#62;/);
  assert.match(svg, /a&#60;b&#38;c on Code::Stats/);
});

test("only successful images are cached", async (t) => {
  mockApi(t);
  const get = (query: string) => card(new Request(`http://localhost/api/card?${query}`));
  assert.match((await get("user=kovdmm")).headers.get("Cache-Control")!, /max-age=1800/);
  assert.strictEqual((await get("")).headers.get("Cache-Control"), "no-store");
});

test("a wider image is laid out, not scaled", async (t) => {
  mockApi(t);
  assert.match(await call(card, "user=kovdmm&width=846"), /viewBox="0 0 846 \d+"[^>]* width="846" height="\d+">/);
  assert.match(await call(activity, "user=kovdmm&width=846"), /viewBox="0 0 846 191"[^>]* width="846" height="191">/);
  assert.match(await call(card, "user=kovdmm&width=330"), /viewBox="0 0 495 \d+"[^>]* width="330"/);
  assert.match(await call(card, "user=kovdmm&width=99999"), /width="2000"/);
  assert.match(await call(card, "user=kovdmm&width=abc"), /width="495"/);
  assert.match(await call(badge, "user=kovdmm&width=300"), /width="300"/);
});

test("limit and lang choose the languages", async (t) => {
  mockApi(t);
  const two = await call(card, "user=kovdmm&limit=2");
  assert.match(two, /TypeScript/);
  assert.match(two, /Rust/);
  assert.doesNotMatch(two, /Python/);
  const one = await call(card, "user=kovdmm&lang=rust&limit=5");
  assert.match(one, /Rust/);
  assert.doesNotMatch(one, /TypeScript<\/text>/);
});

test("hiding progress bars drops the bars", async (t) => {
  mockApi(t);
  assert.match(await call(card, "user=kovdmm"), /<rect x="140"/);
  assert.doesNotMatch(await call(card, "user=kovdmm&showProgressBar=false"), /<rect x="140"/);
});

test("compact card is the header only", async (t) => {
  mockApi(t);
  const svg = await call(card, "user=kovdmm&compact=true");
  assert.match(svg, /viewBox="0 0 495 72"/);
  assert.doesNotMatch(svg, /TypeScript/);
});

test("grid layout renders languages in two columns", async (t) => {
  mockApi(t);
  const svg = await call(card, "user=kovdmm&limit=4&layout=grid");
  assert.match(svg, /<text x="32" y="112"[^>]*>TypeScript<\/text>/);
  assert.match(svg, /<text x="32" y="170"[^>]*>C#<\/text>/);
  assert.doesNotMatch(svg, /<rect x="140"/);
});

test("bar badge is one line with the language, progress and numbers", async (t) => {
  mockApi(t);
  const svg = await call(badge, "user=kovdmm&lang=rust&style=bar&width=846");
  assert.match(svg, /width="846" height="36"/);
  for (const text of [">Rust<", ">Level 13<", ">300,000 XP<"]) assert.ok(svg.includes(text), text);
  assert.match(await call(badge, "user=kovdmm&style=bar"), />Total</);
});

test("theme=auto carries both palettes, dark is the default", async (t) => {
  mockApi(t);
  for (const svg of [
    await call(card, "user=kovdmm&theme=auto"),
    await call(activity, "user=kovdmm&theme=auto"),
    await call(badge, "user=kovdmm&style=bar&theme=auto"),
  ]) {
    assert.match(svg, /prefers-color-scheme:dark/);
    assert.match(svg, /\[fill="#ffffff"\]\{fill:#0d1117\}/);
  }
  const dark = await call(card, "user=kovdmm");
  assert.doesNotMatch(dark, /<style>/);
  assert.match(dark, /fill="#0d1117"/);
  assert.match(dark, /stroke="#30363d"/);
  assert.match(await call(card, "user=kovdmm&theme=light"), /fill="#ffffff"/);
  assert.match(await call(card, "user=kovdmm&borderless=true"), /stroke="none"/);
});

test("badge takes its own width and height", async (t) => {
  mockApi(t);
  assert.match(
    await call(badge, "user=kovdmm&height=20"),
    /width="\d+" height="20" font-size="11" font-weight="normal"/,
  );
  assert.match(await call(badge, "user=kovdmm&height=20&width=400"), /width="400" height="20"/);
  const narrow = await call(badge, "user=kovdmm&width=50");
  assert.match(narrow, /height="28" font-size="12"/);
  assert.doesNotMatch(narrow, /width="50"/);
});

test("activity sums XP and buckets days into four levels", async (t) => {
  mockApi(t);
  const svg = await call(activity, "user=kovdmm");
  assert.match(svg, /kovdmm activity on Code::Stats<\/text>/);
  assert.match(svg, /<tspan [^>]*>6,400 XP<\/tspan> · 4 active days in the last year/);
  assert.doesNotMatch(svg, /2001-01-01/);
  // the default color is blue; three of the four levels occur in the sample
  const fills = [...svg.matchAll(/<rect x="[\d.]+" y="[\d.]+" width="9" height="9" rx="2" fill="(#\w+)"/g)].map(
    (m) => m[1],
  );
  assert.deepStrictEqual([...new Set(fills)].filter((f) => f !== "#44444444").sort(), [
    "#0c2d6b",
    "#1a5fc4",
    "#388bfd",
  ]);
  const values = [100, 200, 300, 400, 500, 600, 700, 800];
  const levels = quartiles([0, ...values]);
  assert.deepStrictEqual(
    [100, 400, 600, 800].map((xp) => activityLevel(xp, levels)),
    [0, 1, 2, 3],
  );
});

test("color picks the squares; an unknown color is the default, blue", async (t) => {
  mockApi(t);
  const fills = async (query: string) =>
    new Set([...(await call(activity, query)).matchAll(/width="9" height="9" rx="2" fill="(#\w+)"/g)].map((m) => m[1]));
  const blue = await fills("user=kovdmm");
  assert.ok(blue.has("#388bfd"));
  for (const color of ["nope", "__proto__", "BLUE", ""])
    assert.deepStrictEqual(await fills(`user=kovdmm&color=${color}`), blue, color);
  assert.ok((await fills("user=kovdmm&color=green")).has("#2ea043"));
  assert.ok((await fills("user=kovdmm&color=green&theme=light")).has("#1a7f37"));
  const auto = await call(activity, "user=kovdmm&color=purple&theme=auto");
  assert.match(auto, /\[fill="#8250df"\]\{fill:#a371f7\}/);
});

test("card bars are thin and in the color of the language; the total is neutral", async (t) => {
  mockApi(t);
  const svg = await call(card, "user=kovdmm");
  assert.match(svg, /<rect x="140" y="\d+" width="150" height="6" rx="3" fill="#21262d"\/>/);
  assert.match(svg, /height="6" rx="3" fill="#3178c6"\/>/); // TypeScript
  assert.match(svg, /<rect x="20" y="67" width="\d+" height="6" rx="3" fill="#8b949e"\/>/);
  assert.doesNotMatch(svg, /#58a6ff/);
  const title = svg.match(/<text [^>]*fill="(#\w+)" font-size="18"/)?.[1];
  assert.strictEqual(title, "#c9d1d9");
});

test("weekStart=monday moves the first day of the week", async (t) => {
  mockApi(t);
  const sunday = await call(activity, "user=kovdmm");
  const monday = await call(activity, "user=kovdmm&weekStart=monday");
  assert.notStrictEqual(sunday, monday);
  assert.match(sunday, /<rect x="20" y="68"/);
  assert.match(monday, /<rect x="20" y="68"/);
});

test("compact-bar layout draws one bar and percentages of the shown languages", async (t) => {
  mockApi(t);
  const svg = await call(card, "user=kovdmm&layout=compact-bar&limit=2");
  assert.match(svg, /kovdmm: top languages/);
  assert.strictEqual(svg.match(/<circle /g)?.length, 2);
  assert.match(svg, /%</);
  const shares = [...svg.matchAll(/ (\d+\.\d)%</g)].map((m) => Number(m[1]));
  assert.ok(Math.abs(shares.reduce((a, b) => a + b, 0) - 100) < 0.2);
  assert.doesNotMatch(svg, /Level \d+/);
});

test("compact-bar limit defaults to 6 and is capped at 10", async (t) => {
  mockApi(t);
  const count = async (query: string) => (await call(card, query)).match(/<circle /g)?.length ?? 0;
  assert.ok((await count("user=kovdmm&layout=compact-bar")) <= 6);
  assert.ok((await count("user=kovdmm&layout=compact-bar&limit=30")) <= 10);
});
