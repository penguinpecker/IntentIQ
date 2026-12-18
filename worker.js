import { evaluate } from "./src/review.js";
function answer(body, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health" && request.method === "GET")
      return answer({
        service: "intentiq-review",
        status: "ok",
        delivery: "preview-only",
      });
    if (url.pathname !== "/api/review")
      return answer({ error: "Not found" }, 404);
    if (request.method !== "POST") return answer({ error: "Use POST" }, 405);
    if (request.headers.get("origin") !== url.origin)
      return answer({ error: "Same origin required" }, 403);
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      return answer({ error: "Expected JSON" }, 415);
    const len = request.headers.get("content-length");
    if (!len || Number(len) > 2048)
      return answer({ error: "Invalid payload size" }, 413);
    try {
      const data = await request.json();
      const result = evaluate(data);
      if (result.status !== 200) return answer(result, result.status);
      return answer({ ...result, receipt: crypto.randomUUID() });
    } catch {
      return answer({ error: "Invalid JSON" }, 400);
    }
  },
};
