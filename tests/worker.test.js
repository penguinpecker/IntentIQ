import { test } from "node:test";
import assert from "node:assert/strict";
import { seed, signals } from "../src/engine.js";
import { summary } from "../src/review.js";
import worker from "../worker.js";
const base = "https://test.invalid";
const post = (body, origin = base) =>
  worker.fetch(
    new Request(base + "/api/review", {
      method: "POST",
      body,
      headers: {
        "Content-Type": "application/json",
        "Content-Length": String(body.length),
        origin,
      },
    }),
  );
const send = (data) => post(JSON.stringify(data));
const rows = seed();
const cart = summary(rows[0]);
const sample = { cart, action: "approve", channel: "Email", length: 124 };
test("Backend ranking matches the storefront without names, session IDs or full timelines", async () => {
  for (const s of rows.filter((x) => x.status === "Review")) {
    const cart = summary(s);
    assert(!("name" in cart || "id" in cart || "events" in cart));
    const result = await (await send({ cart, action: "check" })).json();
    assert.equal(result.reason, signals(s).reason);
    assert.deepEqual(result.channels, signals(s).channels);
    assert.equal(result.approved, false);
  }
});
test("Server requires eligible checkout, opt-in and a valid message length", async () => {
  const result = await (await send(sample)).json();
  assert.ok(result.approved && result.receipt);
  for (const patch of [
    { length: 0 },
    { length: 601 },
    { channel: "Social" },
    { channel: "SMS", length: 241 },
  ])
    assert.equal((await send({ ...sample, ...patch })).status, 409);
  for (const patch of [
    { ordered: true },
    { recent: true },
    { tracking: false },
    { hasCart: false },
    { opt: { SMS: true, Email: false } },
    { count: [0, 0, 0, 1, 0] },
    { status: "Held" },
  ])
    assert.equal(
      (await send({ ...sample, cart: { ...cart, ...patch } })).status,
      409,
    );
});
test("Server rejects malformed, oversized, and cross-origin requests", async () => {
  assert.equal((await post("{}", "https://elsewhere.invalid")).status, 403);
  assert.equal((await post("[")).status, 400);
  assert.equal((await post("a".repeat(2050))).status, 413);
  assert.equal((await send({ cart: {}, action: "check" })).status, 400);
});
