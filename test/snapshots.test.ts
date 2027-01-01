import assert from "node:assert";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import test from "node:test";
import { GET as activity } from "../api/activity.js";
import { GET as badge } from "../api/badge.js";
import { GET as card } from "../api/card.js";
import { cannedFetch, LONG, NOW } from "./fixtures.js";

/**
 * Byte-for-byte snapshots of every kind of answer the site gives: status, Content-Type, Cache-Control and body.
 * The data is canned and the date is fixed. Run with UPDATE_SNAPSHOTS=1 to rewrite them on purpose.
 */
const DIR = new URL("./snapshots/", import.meta.url);
type Handler = (request: Request) => Promise<Response>;
const cases: [name: string, handler: Handler, query: string][] = [
  ["card", card, "user=kovdmm"],
  ["card-light", card, "user=kovdmm&theme=light"],
  ["card-auto", card, "user=kovdmm&theme=auto"],
  ["card-grid", card, "user=kovdmm&layout=grid"],
  ["card-grid-light", card, "user=kovdmm&layout=grid&theme=light"],
  ["card-percent", card, "user=kovdmm&layout=compact-bar&limit=8"],
  ["card-percent-light", card, "user=kovdmm&layout=compact-bar&limit=10&theme=light"],
  ["card-percent-auto-wide", card, "user=kovdmm&layout=compact-bar&theme=auto&width=846"],
  ["card-compact", card, "user=kovdmm&compact=true"],
  ["card-no-progress", card, "user=kovdmm&showProgressBar=false"],
  ["card-borderless", card, "user=kovdmm&borderless=true"],
  ["card-wide", card, "user=kovdmm&width=846"],
  ["card-grid-wide", card, "user=kovdmm&layout=grid&width=846&limit=9"],
  ["card-limit-3", card, "user=kovdmm&limit=3"],
  ["card-limit-30", card, "user=kovdmm&limit=30"],
  ["card-lang", card, "user=kovdmm&lang=rust"],
  ["card-lang-sharp", card, "user=kovdmm&lang=C%23"],
  ["card-lang-long", card, `user=kovdmm&lang=${LONG}`],
  ["card-all-long-names", card, "user=kovdmm&limit=30&layout=grid"],
  ["card-lang-missing", card, "user=kovdmm&lang=nope"],
  ["card-lang-proto", card, "user=kovdmm&lang=__proto__"],
  ["card-escaped-user", card, "user=a%3Cb%26c"],
  ["card-no-user", card, ""],
  ["card-user-404", card, "user=nobody"],
  ["card-api-503", card, "user=broken"],
  ["badge", badge, "user=kovdmm"],
  ["badge-lang", badge, "user=kovdmm&lang=rust"],
  ["badge-lang-long", badge, `user=kovdmm&lang=${LONG}`],
  ["badge-height", badge, "user=kovdmm&height=20"],
  ["badge-width", badge, "user=kovdmm&width=300&height=40"],
  ["badge-bar", badge, "user=kovdmm&style=bar"],
  ["badge-bar-lang", badge, "user=kovdmm&style=bar&lang=typescript"],
  ["badge-bar-lang-long", badge, `user=kovdmm&style=bar&lang=${LONG}`],
  ["badge-bar-light", badge, "user=kovdmm&style=bar&theme=light"],
  ["badge-bar-auto-wide", badge, "user=kovdmm&style=bar&theme=auto&width=846"],
  ["badge-bar-borderless", badge, "user=kovdmm&style=bar&borderless=true"],
  ["badge-lang-missing", badge, "user=kovdmm&lang=nope"],
  ["badge-no-user", badge, ""],
  ["badge-user-404", badge, "user=nobody"],
  ["activity", activity, "user=kovdmm"],
  ["activity-light", activity, "user=kovdmm&theme=light"],
  ["activity-auto", activity, "user=kovdmm&theme=auto"],
  ["activity-wide", activity, "user=kovdmm&width=846"],
  ["activity-monday", activity, "user=kovdmm&weekStart=monday"],
  ["activity-blue", activity, "user=kovdmm&color=blue"],
  ["activity-green", activity, "user=kovdmm&color=green"],
  ["activity-purple-light", activity, "user=kovdmm&color=purple&theme=light"],
  ["activity-orange-auto", activity, "user=kovdmm&color=orange&theme=auto"],
  ["activity-red", activity, "user=kovdmm&color=red"],
  ["activity-color-unknown", activity, "user=kovdmm&color=pink"],
  ["activity-borderless", activity, "user=kovdmm&borderless=true"],
  ["activity-escaped-user", activity, "user=a%3Cb%26c"],
  ["activity-no-user", activity, ""],
  ["activity-user-404", activity, "user=nobody"],
];

async function answer(handler: Handler, query: string): Promise<string> {
  const response = await handler(new Request(`http://localhost/api?${query}`));
  const head = [
    `status: ${response.status}`,
    `content-type: ${response.headers.get("Content-Type")}`,
    `cache-control: ${response.headers.get("Cache-Control")}`,
  ];
  return `${head.join("\n")}\n\n${await response.text()}`;
}

test("answers match the stored snapshots byte for byte", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: NOW });
  t.mock.method(globalThis, "fetch", cannedFetch());

  const update = process.env.UPDATE_SNAPSHOTS === "1";
  if (update) mkdirSync(DIR, { recursive: true });
  const names = cases.map(([name]) => `${name}.txt`);
  assert.strictEqual(new Set(names).size, names.length, "snapshot names must be unique");

  for (const [name, handler, query] of cases) {
    const file = new URL(`${name}.txt`, DIR);
    const actual = await answer(handler, query);
    if (update) writeFileSync(file, actual);
    else {
      assert.ok(existsSync(file), `missing snapshot ${name}`);
      assert.ok(readFileSync(file, "utf8") === actual, `snapshot differs: ${name} (?${query})`);
    }
  }
  if (!update)
    assert.deepStrictEqual(
      readdirSync(DIR)
        .filter((f) => f.endsWith(".txt"))
        .sort(),
      names.sort(),
    );
});

test("vercel.json keeps its rewrites", () => {
  const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.deepStrictEqual(config.rewrites, [
    { source: "/api/code-stats", destination: "/api/card" },
    { source: "/api/code-stats/badge", destination: "/api/card" },
    { source: "/api/code-stats/activity", destination: "/api/activity" },
  ]);
  assert.strictEqual(config.cleanUrls, true);
});
