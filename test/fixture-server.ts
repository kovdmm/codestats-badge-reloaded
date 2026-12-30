import { mock } from "node:test";
import { cannedFetch, NOW } from "./fixtures.js";

// Serves the site on canned data and a fixed date, for screenshots that can be compared run to run.
mock.timers.enable({ apis: ["Date"], now: NOW });
globalThis.fetch = cannedFetch();
await import("../dev.js");
