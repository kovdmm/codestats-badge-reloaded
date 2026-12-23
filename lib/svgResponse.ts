import { badge } from "./render.js";

export const svgResponse = async (render: () => Promise<string>): Promise<Response> => {
  let body: string;
  let cache = "public, max-age=1800, s-maxage=1800";

  try {
    body = await render();
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    body = badge("Code::Stats", message, "red");
    cache = "no-store";
  }

  return new Response(body, {
    headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": cache },
  });
};
