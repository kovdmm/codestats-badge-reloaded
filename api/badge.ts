import { findLanguage, formatNumber, getUser, stat } from "../lib/codestats.js";
import { badge, bar } from "../lib/render.js";
import { svgResponse } from "../lib/svgResponse.js";

export const GET = (request: Request): Promise<Response> => {
  const q = new URL(request.url).searchParams;
  return svgResponse(async () => {
    const data = await getUser(q.get("user"));
    const lang = q.get("lang");
    let name = "Code::Stats";
    let xp = data.total_xp;
    if (lang) {
      const found = findLanguage(data, lang);
      if (!found) throw new Error("Language not found");
      [name, xp] = found;
    }
    const s = stat(xp);

    if (q.get("style") === "bar") {
      return bar(
        lang ? name : "Total",
        s,
        {
          theme: q.get("theme"),
          width: q.get("width"),
          borderless: q.get("borderless") === "true",
        },
        Boolean(lang),
      );
    }

    return badge(name, `Level ${s.level} · ${formatNumber(s.xp)} XP`, "blue", {
      width: q.get("width"),
      height: q.get("height"),
    });
  });
};
