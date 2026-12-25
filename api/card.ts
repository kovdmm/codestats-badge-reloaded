import { findLanguage, getUser, topLanguages } from "../lib/codestats.js";
import { clamp } from "../lib/math.js";
import { card } from "../lib/render.js";
import { svgResponse } from "../lib/svgResponse.js";

export const GET = (request: Request): Promise<Response> => {
  const q = new URL(request.url).searchParams;
  return svgResponse(async () => {
    const data = await getUser(q.get("user"));
    const lang = q.get("lang");
    const compactBar = q.get("layout") === "compact-bar";
    let languages = topLanguages(data);
    if (lang) {
      const found = findLanguage(data, lang);
      if (!found) throw new Error("Language not found");
      languages = [found];
    } else {
      languages = languages.slice(0, clamp(Number.parseInt(q.get("limit") ?? "", 10) || 6, 1, compactBar ? 10 : 30));
    }

    return card(data, languages, {
      theme: q.get("theme"),
      width: q.get("width"),
      layout: compactBar ? "compact-bar" : q.get("layout") === "grid" ? "grid" : "rows",
      borderless: q.get("borderless") === "true",
      compact: q.get("compact") === "true",
      progressBar: q.get("showProgressBar") !== "false",
    });
  });
};
