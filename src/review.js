import { products, shopper, signals, canApprove, sizes } from "./engine.js";
const counted = ["guide", "returns", "delivery", "checkout", "left"];
export function summary(row) {
  const count = (key) => row.events.filter((e) => e.k === key).length;
  return {
    tracking: row.tracking,
    opt: row.opt,
    profile:
      row.history.Email.sent === 0 ? 0 : row.history.SMS.clicks === 5 ? 2 : 1,
    count: counted.map(count),
    viewed: [
      ...new Set(row.events.filter((e) => e.k === "view").map((e) => e.id)),
    ],
    sizes: signals(row).selected,
    hasCart: row.cart.length > 0,
    ordered: !!row.ordered,
    recent: !!row.recent,
    status: row.status,
  };
}
const bool = (v) => typeof v === "boolean";
const list = (a, max, fn) => Array.isArray(a) && a.length <= max && a.every(fn);
export function evaluate(input) {
  const { cart: c, action, channel, length } = input ?? {};
  if (
    !["check", "approve"].includes(action) ||
    !c ||
    ![
      c.tracking,
      c.opt?.SMS,
      c.opt?.Email,
      c.ordered,
      c.recent,
      c.hasCart,
    ].every(bool) ||
    ![0, 1, 2].includes(c.profile) ||
    !list(
      c.viewed,
      products.length,
      (n) => Number.isInteger(n) && !!products[n],
    ) ||
    !list(c.sizes, sizes.length, (n) => sizes.includes(n)) ||
    !list(c.count, 5, (n) => Number.isInteger(n) && n >= 0 && n <= 500) ||
    c.count.length !== 5
  )
    return { status: 400, error: "Malformed review summary" };
  const s = shopper(
    "anonymous",
    ["New shopper", "Email regular", "SMS regular"][c.profile],
    c.tracking,
  );
  s.opt = c.opt;
  s.status = c.status;
  s.recent = c.recent;
  s.ordered = c.ordered;
  if (c.hasCart) s.cart = [{ id: 0, qty: 1 }];
  if (c.count[3] && c.count[4]) s.left = 1;
  s.events = [
    ...c.viewed.map((id) => ({ k: "view", id })),
    ...c.sizes.map((detail) => ({ k: "size", detail })),
    ...c.count.flatMap((n, i) =>
      Array.from({ length: n }, () => ({ k: counted[i] })),
    ),
  ];
  const { reason, channels, block } = signals(s);
  if (block || s.status !== "Review")
    return { status: 409, error: block || "Cart is not pending review" };
  if (action === "approve") {
    if (
      !Number.isSafeInteger(length) ||
      length < 1 ||
      length > 600 ||
      !canApprove(s, channel, "x".repeat(length))
    )
      return { status: 409, error: "Check consent and message length" };
  }
  return { status: 200, reason, channels, approved: action === "approve" };
}
export async function review(row, action = "check", channel, body = "") {
  const payload = {
    action,
    cart: summary(row),
    channel,
    length: body.trim() ? body.length : 0,
  };
  const res = await fetch("/api/review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(12000),
  });
  const result = await res.json();
  if (!res.ok || result.status !== 200 || !result.receipt)
    throw Error("Review unavailable");
  return result;
}
