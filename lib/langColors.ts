/** Language colors, taken from GitHub Linguist, keyed by lowercase name */
const COLORS: Record<string, string> = {
  javascript: "#f1e05a",
  typescript: "#3178c6",
  python: "#3572a5",
  java: "#b07219",
  kotlin: "#a97bff",
  swift: "#f05138",
  go: "#00add8",
  rust: "#dea584",
  ruby: "#701516",
  php: "#4f5d95",
  c: "#555555",
  "c++": "#f34b7d",
  "c#": "#178600",
  "f#": "#b845fc",
  html: "#e34c26",
  css: "#663399",
  scss: "#c6538c",
  sass: "#a53b70",
  less: "#1d365d",
  json: "#292929",
  yaml: "#cb171e",
  markdown: "#083fa1",
  shell: "#89e051",
  bash: "#89e051",
  powershell: "#012456",
  sql: "#e38c00",
  lua: "#000080",
  perl: "#0298c3",
  r: "#198ce7",
  dart: "#00b4ab",
  scala: "#c22d40",
  haskell: "#5e5086",
  elixir: "#6e4a7e",
  erlang: "#b83998",
  clojure: "#db5855",
  coffeescript: "#244776",
  groovy: "#4298b8",
  julia: "#a270ba",
  ocaml: "#ef7a08",
  nim: "#ffc200",
  zig: "#ec915c",
  vue: "#41b883",
  svelte: "#ff3e00",
  "objective-c": "#438eff",
  objc: "#438eff",
  assembly: "#6e4c13",
  nasm: "#6e4c13",
  dockerfile: "#384d54",
  makefile: "#427819",
  tex: "#3d6117",
  vim: "#199f4b",
  "vim script": "#199f4b",
  cobol: "#8c8c8c",
  fortran: "#4d41b1",
  racket: "#3c5caa",
  "common lisp": "#3fb68b",
  commonlisp: "#3fb68b",
  purescript: "#1d222d",
  solidity: "#aa6746",
  tcl: "#e4cc98",
  d: "#ba595e",
  csharp: "#178600",
  cpp: "#f34b7d",
  fsharp: "#b845fc",
};

/** Used for languages without a known color; the same language always gets the same one */
const FALLBACK = ["#6e7681", "#8957e5", "#2da44e", "#bf8700", "#0969da", "#cf222e", "#bf3989", "#1a7f37"];

/**
 * Returns the color of a programming language.
 * @param name The language name in any letter case
 * @returns A hex color, a fixed gray-ish or accent color if the language is unknown
 */
export function langColor(name: string): string {
  const key = name.toLowerCase();
  if (Object.hasOwn(COLORS, key)) return COLORS[key]!;
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return FALLBACK[hash % FALLBACK.length]!;
}
