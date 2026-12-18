import worker from "./worker.js";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execFile } from "node:child_process";
import { existsSync, globSync } from "node:fs";
import { homedir } from "node:os";
import { promisify } from "node:util";
import { products, reasons } from "./src/engine.js";

const model =
  process.env.INTENTIQ_MODEL ||
  globSync(
    homedir() +
      "/.cache/huggingface/hub/models--Qwen--Qwen3-4B-GGUF/snapshots/*/Qwen3-4B-Q4_K_M.gguf",
  )[0];
let busy = false;
const schema = JSON.stringify({
  type: "object",
  properties: { analysis: { type: "string" }, message: { type: "string" } },
  required: ["analysis", "message"],
  additionalProperties: false,
});
function setup(server) {
  server.middlewares.use("/api", async (req, res, next) => {
    const url = new URL(req.url, "http://" + req.headers.host);
    if (!["/health", "/review"].includes(url.pathname)) return next();
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 2048) {
        res.statusCode = 413;
        res.end();
        return;
      }
    }
    const response = await worker.fetch(
      new Request(url.origin + "/api" + url.pathname, {
        method: req.method,
        headers: req.headers,
        body: body || undefined,
      }),
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  });
  server.middlewares.use("/api/draft", async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    const reply = (status, obj) => {
      res.statusCode = status;
      res.end(JSON.stringify(obj));
    };
    if (
      req.method !== "POST" ||
      req.headers["content-type"] !== "application/json" ||
      !["127.0.0.1:4186", "localhost:4186"].includes(req.headers.host) ||
      req.headers.origin !== "http://" + req.headers.host
    )
      return reply(403, {});
    if (busy) return reply(429, { error: "Another draft is running." });
    if (!model || !existsSync(model))
      return reply(503, { error: "Local model unavailable." });
    let input = "";
    for await (const part of req) {
      input += part;
      if (input.length > 1024) return reply(413, {});
    }
    let data;
    try {
      data = JSON.parse(input);
    } catch {
      return reply(400, {});
    }
    const { id, reason, channel, counts } = data || {};
    if (
      !Number.isInteger(id) ||
      !products[id] ||
      !Number.isInteger(reason) ||
      !reasons[reason] ||
      !["Email", "SMS"].includes(channel) ||
      !Array.isArray(counts) ||
      counts.length !== 5 ||
      !counts.every((n) => Number.isSafeInteger(n) && n >= 0)
    )
      return reply(400, {});
    busy = true;
    const prompt = `<|im_start|>system
You assist an Indian clothing store. Return JSON analysis and message. Analysis is one sentence starting with "The shopper" about why a shopper left checkout, with one alternative explanation. Use may or might. Message is a friendly shopper-facing ${channel} body under 150 characters, offering a helpful next step. The product name is already in the heading, so do not repeat the name. Never mention observation, behavior, identity or inferred traits. Never invent policies, discounts, urgency, product details, URLs, stock or free shipping. No subject, signature, placeholders or greeting. A saved cart link will be attached. /no_think<|im_end|>
<|im_start|>user
Item: ${products[id].name}. Checkout left. Event counts [guide, size selections, shipping fee views, returns, products viewed]: ${JSON.stringify(counts)}. Selected message focus: ${reasons[reason][0]}. Use this fact in the message: ${reasons[reason][3]}<|im_end|>
<|im_start|>assistant
<think>

</think>

`;
    try {
      const { stdout } = await promisify(execFile)(
        "llama-completion",
        [
          "-m",
          model,
          "-c",
          "2048",
          "-n",
          "200",
          "--temp",
          "0.25",
          "--seed",
          "17",
          "--no-conversation",
          "--no-warmup",
          "--no-display-prompt",
          "--simple-io",
          "--no-perf",
          "-j",
          schema,
          "-p",
          prompt,
        ],
        { timeout: 45000 },
      );
      const out = JSON.parse(
        stdout.slice(stdout.indexOf("{"), stdout.lastIndexOf("}") + 1),
      );
      if (
        !out.analysis ||
        /merchant|founder|retailer/i.test(out.analysis) ||
        !out.message ||
        out.message.length > 220 ||
        /https?:|www\.|discount|%|coupon|free shipping|free delivery|we (saw|noticed)|\[|\{/.test(
          out.message.toLowerCase(),
        )
      )
        throw Error("Invalid copy");
      const product = products[id].name;
      const clean = out.message
        .trim()
        .replace(new RegExp(product + "[.!]?$", "i"), "")
        .trim();
      if (clean.length < 12) throw Error("Incomplete message");
      const message = clean.toLowerCase().includes(product.toLowerCase())
        ? clean
        : product + " — " + clean;
      if (message.length > 240) throw Error("Too long");
      reply(200, { analysis: out.analysis, message });
    } catch (err) {
      console.warn("Draft unavailable", err.code || "invalid model response");
      reply(503, { error: "Could not generate a verified draft." });
    } finally {
      busy = false;
    }
  });
}
export default defineConfig({
  plugins: [
    react(),
    {
      name: "local-drafter",
      configureServer: setup,
      configurePreviewServer: setup,
    },
  ],
});
