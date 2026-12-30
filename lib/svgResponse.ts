import { svgResponse as respond } from "badges-core";

/** Answers with the image, or with an error badge named after the data source */
export const svgResponse = (render: () => Promise<string>): Promise<Response> => respond(render, "Code::Stats");
