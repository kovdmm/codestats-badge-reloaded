import { getUser } from "../lib/codestats.js";
import { activity } from "../lib/render.js";
import { svgResponse } from "../lib/svgResponse.js";

export const GET = (request: Request): Promise<Response> => {
  const q = new URL(request.url).searchParams;
  return svgResponse(async () => {
    const data = await getUser(q.get("user"));
    return activity(data, {
      theme: q.get("theme"),
      color: q.get("color"),
      weekStart: q.get("weekStart"),
      width: q.get("width"),
      borderless: q.get("borderless") === "true",
    });
  });
};
