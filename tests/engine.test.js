import { test } from "node:test";
import assert from "node:assert/strict";
import {
  shopper,
  approve,
  abandon,
  canApprove,
  purchase,
  signals,
  seed,
  draft,
  value,
} from "../src/engine.js";
function session(profile = "SMS regular") {
  const r = shopper("D1", profile);
  r.opt = { SMS: true, Email: true };
  r.cart = [{ id: 1, qty: 2, size: "L" }];
  return r;
}
test("Time alone is not a cause. Active seconds determine the featured cart item", () => {
  const s = session();
  s.active = { 1: 75, 0: 98, 2: 190 };
  s.cart.push({ id: 0, qty: 1, size: "XL" });
  assert.equal(signals(s).reason, 4);
  assert.equal(signals(s).focus[0], "2");
  assert.equal(signals(s).lead.id, 0);
  assert.equal(value(s), 3497);
  assert.match(draft(s), /Studio Oversized Tee/);
});
test("Aggregates colors and categories across items", () => {
  const s = session();
  s.active = { 0: 45, 1: 60, 5: 23 };
  assert.deepEqual(signals(s).topColor, ["Black", 68]);
  assert.deepEqual(signals(s).topType, ["Tees", 128]);
});
test("Guide and size changes outweigh an isolated delivery view", () => {
  const s = session();
  s.events = [
    { k: "guide" },
    { k: "size", detail: "XL" },
    { k: "size", detail: "XXL" },
    { k: "delivery" },
  ];
  assert.equal(signals(s).reason, 0);
  assert.equal(signals(s).evidence.length, 2);
  assert.doesNotMatch(draft(s, 4), /guide/);
});
test("History and channel consent are independent", () => {
  const s = session();
  assert.equal(signals(s).channels[0], "SMS");
  s.opt.SMS = false;
  const row = abandon(s, 20);
  assert.deepEqual(signals(row).channels, ["Email"]);
  assert.equal(canApprove(row, "SMS", "hello"), false);
  assert.equal(canApprove(row, "Email", "hello"), true);
  assert.equal(signals(session("New shopper")).channels[0], "Email");
  assert.equal(signals(session("Email regular")).channels[0], "Email");
});
test("Permission, purchase, recency, checkout state and cart gates", () => {
  for (const change of [
    { opt: {} },
    { tracking: false },
    { recent: true },
    { ordered: 1 },
    { cart: [] },
  ]) {
    const row = abandon({ ...session(), ...change }, 100);
    assert.equal(row.status, "Held");
    assert.equal(approve(row, "Email", "Hi"), row);
  }
  assert.equal(
    canApprove({ ...session(), status: "Review" }, "Email", "Hi"),
    false,
  );
});
test("A preview needs explicit approval and cannot be repeated", () => {
  const row = abandon(session(), 1);
  assert.ok(!row.message);
  assert.equal(canApprove(row, "SMS", " "), false);
  assert.equal(canApprove(row, "SMS", "x".repeat(241)), false);
  const next = approve(row, "SMS", "Approved", 200);
  assert.equal(next.status, "Previewed");
  assert.equal(approve(next, "Email", "Duplicate"), next);
  assert.equal(purchase(next, 300).status, "Recovered");
  assert.equal(purchase(row, 300).status, "Purchased");
  assert.equal(
    approve({ ...row, status: "Dismissed" }, "Email", "Retry").status,
    "Dismissed",
  );
});
test("Demo fixtures are deterministic, unique and permissioned", () => {
  const rows = seed(1797589200000);
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  assert.equal(rows.filter((r) => r.status === "Review").length, 12);
  for (const r of rows) {
    if (r.message) assert.ok(r.opt[r.message.channel]);
    if (r.status === "Recovered") assert.ok(r.ordered > r.message.time);
  }
});
