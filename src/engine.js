export const products = [
  [
    "Studio Oversized Tee",
    1499,
    "9",
    "Black",
    "Tees",
    "A relaxed silhouette with dropped shoulders and a subtle chest graphic.",
  ],
  [
    "Essential Crew Tee",
    999,
    "1",
    "White",
    "Tees",
    "Clean lines, a classic crew neck and a regular fit for everyday layering.",
  ],
  [
    "Ridge Hoodie",
    2499,
    "2",
    "Heather grey",
    "Layers",
    "A relaxed hooded sweatshirt with a soft brushed finish.",
  ],
  [
    "Signal Sweatshirt",
    1899,
    "8",
    "Tangerine",
    "Layers",
    "A bright crewneck with a loose fit and ribbed cuffs.",
  ],
  [
    "Original Graphic Tee",
    1299,
    "3",
    "Sand",
    "Tees",
    "A boxy tee with a graphic print in deep cobalt.",
  ],
  [
    "City Graphic Tee",
    1299,
    "black",
    "Black",
    "Tees",
    "A longline streetwear staple with a bold white print.",
  ],
  [
    "Field Sweatshirt",
    1799,
    "10",
    "White",
    "Layers",
    "A minimal crewneck made for cooler evenings.",
  ],
  [
    "Poster Tee",
    1199,
    "4",
    "White",
    "Tees",
    "A relaxed graphic tee with a vivid orange print.",
  ],
].map(([name, price, img, color, category, description], id) => ({
  id,
  name,
  price,
  img: "/products/" + img + ".jpg",
  color,
  category,
  description,
}));
export const colors = {
  Black: "#222326",
  White: "#fff",
  "Heather grey": "#9ca3ac",
  Tangerine: "#ed8129",
  Sand: "#e5d6c6",
};
export const sizes = ["S", "M", "L", "XL", "XXL"];
export const reasons = [
  [
    "Size uncertainty",
    "#594cec",
    "Show garment measurements next to the size selector. Compare checkout completion before and after the change.",
    "Compare the garment measurements in the size guide before choosing your fit.",
  ],
  [
    "Shipping cost",
    "#28b69c",
    "Show the delivery fee on the product page. Check how many shoppers continue after seeing it.",
    "Standard delivery is ₹99. You can review the full total before ordering.",
  ],
  [
    "Return concerns",
    "#ffac51",
    "Place a short returns summary beside the bag button and track how often shoppers revisit the policy.",
    "Unworn pieces with tags can be returned within 14 days.",
  ],
  [
    "Comparing options",
    "#6dacf9",
    "Make it easier to compare saved items side by side. Check whether more shoppers finish checkout.",
    "Revisit your saved selection to compare the styles.",
  ],
  [
    "Unclear",
    "#c9cfde",
    "Ask shoppers for optional feedback. These sessions have too little evidence for a specific explanation.",
    "Your selection is saved if you would like to take another look.",
  ],
];
export const day = 86400000;
export const money = (n) => "₹" + n.toLocaleString("en-IN");
export const value = (s) =>
  s.cart.reduce((v, i) => v + products[i.id].price * i.qty, 0);
export const when = (t) =>
  new Date(t).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
export const duration = (sec) =>
  Math.floor(sec / 60) + "m " + Math.floor(sec % 60) + "s";
export const activity = {
  view: "Viewed product",
  size: "Selected size",
  guide: "Opened size guide",
  returns: "Read return policy",
  add: "Added to bag",
  delivery: "Viewed ₹99 delivery fee",
  checkout: "Started checkout",
  left: "Left checkout",
  order: "Completed order",
  remove: "Removed item",
  back: "Returned to checkout",
  color: "Filtered by color",
};
export function signals(s) {
  const count = (k) => s.events.filter((e) => e.k === k).length;
  const viewed = new Set(
    s.events.filter((e) => e.k === "view").map((e) => e.id),
  );
  const selected = [
    ...new Set(s.events.filter((e) => e.k === "size").map((e) => e.detail)),
  ];
  const focus = Object.entries(s.active).sort((a, b) => b[1] - a[1])[0];
  // Rank cart items by active seconds, never by time in a hidden tab.
  const lead = [...s.cart].sort(
    (a, b) => (s.active[b.id] || 0) - (s.active[a.id] || 0),
  )[0];
  const byColor = {},
    byType = {};
  for (const [id, sec] of Object.entries(s.active)) {
    const p = products[id];
    byColor[p.color] = (byColor[p.color] || 0) + sec;
    byType[p.category] = (byType[p.category] || 0) + sec;
  }
  const top = (map) => Object.entries(map).sort((a, b) => b[1] - a[1])[0];
  const evidence = [];
  if (count("guide"))
    evidence.push([
      0,
      count("guide") * 2 + (selected.length > 1 ? 2 : 0),
      count("guide") +
        " size guide visit" +
        (count("guide") === 1 ? "" : "s") +
        (selected.length > 1 ? " across sizes " + selected.join(", ") : ""),
    ]);
  if (count("delivery"))
    evidence.push([1, 2, "Viewed the ₹99 delivery charge before leaving"]);
  if (count("returns"))
    evidence.push([
      2,
      3 * count("returns"),
      "Opened the return policy " + count("returns") + "×",
    ]);
  if (viewed.size >= 3)
    evidence.push([
      3,
      Math.min(viewed.size, 5),
      "Compared " + viewed.size + " different products",
    ]);
  evidence.sort((a, b) => b[1] - a[1]);
  const history = s.history;
  const eligible = ["Email", "SMS"].filter((c) => s.opt[c]);
  const score = (c) => {
    const h = history[c];
    return (
      (h.clicks + 2 * h.orders) / (h.sent + 4) +
      (0.02 * h.opens) / Math.max(h.sent, 1)
    );
  };
  const channels = eligible.sort((a, b) => score(b) - score(a));
  const block = !s.tracking
    ? "Tracking declined"
    : s.ordered
      ? "Order complete"
      : !eligible.length
        ? "No marketing consent"
        : s.recent
          ? "Contacted within 24 hours"
          : !s.cart.length
            ? "Empty bag"
            : !s.left
              ? "Checkout still active"
              : "";
  return {
    lead,
    topColor: top(byColor),
    topType: top(byType),
    reason: evidence[0]?.[0] ?? 4,
    evidence,
    channels,
    block,
    focus,
    selected,
    viewed: viewed.size,
    seconds: Object.values(s.active).reduce((a, b) => a + b, 0),
  };
}
export function draft(s, r = signals(s).reason) {
  const p = products[signals(s).lead?.id];
  return "Still considering the " + p.name + "? " + reasons[r][3];
}
export function canApprove(s, channel, body) {
  const { block, channels } = signals(s);
  return (
    s.status === "Review" &&
    !block &&
    channels.includes(channel) &&
    body.trim().length > 0 &&
    body.length <= (channel === "SMS" ? 240 : 600)
  );
}
export function approve(s, channel, body, time = Date.now()) {
  if (!canApprove(s, channel, body)) return s;
  return {
    ...s,
    status: "Previewed",
    message: { channel, body: body.trim(), time },
    recent: true,
  };
}
export function abandon(s, t) {
  const next = {
    ...s,
    left: t,
    status: "Review",
    events: [...s.events, { k: "left", t }],
  };
  if (signals(next).block) next.status = "Held";
  return next;
}
export function purchase(s, t) {
  return {
    ...s,
    status: s.message ? "Recovered" : "Purchased",
    ordered: t,
    events: [...s.events, { k: "order", t }],
  };
}
export function shopper(id, profile = "New shopper", tracking = true) {
  const sms = profile === "SMS regular",
    fresh = profile === "New shopper";
  const h = (sent, clicks, orders, opens = 0) => ({
    sent,
    clicks,
    orders,
    opens,
  });
  return {
    id,
    name: profile,
    tracking,
    opt: { Email: false, SMS: false },
    status: "Browsing",
    cart: [],
    active: {},
    events: [],
    started: Date.now(),
    history: fresh
      ? { Email: h(0, 0, 0), SMS: h(0, 0, 0) }
      : sms
        ? { Email: h(12, 1, 0, 10), SMS: h(7, 5, 2) }
        : { Email: h(10, 6, 2, 8), SMS: h(5, 1, 0) },
  };
}
export function seed(now = Date.now()) {
  const names = [
    "Aarav Mehta",
    "Nisha Kapoor",
    "Rohan Shah",
    "Ananya Rao",
    "Kabir Singh",
    "Tara Bose",
    "Aditya Nair",
    "Mira Das",
    "Aryan Sethi",
    "Neha Iyer",
    "Dev Patel",
    "Sara Roy",
    "Ishan Jain",
    "Diya Anand",
    "Vivaan Ali",
    "Leena Sen",
  ];
  const rows = [];
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const totals = [18, 22, 14, 25, 17, 23, 19, 14, 19, 19, 23, 18, 21, 18];
  const wins = [6, 8, 3, 10, 5, 7, 4, 3, 6, 4, 7, 3, 6, 5];
  for (let d = 0; d < 60; d++) {
    const n = totals[d % 14],
      w = wins[d % 14];
    for (let j = 0; j < n; j++) {
      const i = rows.length,
        t = d
          ? midnight - d * day + (21 - j * 0.6) * 3600000
          : now - (j * 11 + 3) * 60000;
      const s = shopper(
        "S" + (8437 - i),
        i % 3 === 1 ? "SMS regular" : "Email regular",
      );
      const id = i < 8 ? i : (i * 7 + d) % 8,
        size = sizes[(i + 3) % 5],
        reason = [
          0, 1, 2, 0, 3, 1, 0, 4, 2, 0, 1, 3, 0, 1, 4, 0, 2, 1, 0, 3, 0,
        ][i % 21];
      s.name = names[(i + d) % names.length];
      s.started = t - 340000;
      s.opt = { Email: true, SMS: i % 3 !== 2 };
      s.cart = [{ id, size, qty: i % 7 === 1 ? 2 : 1 }];
      s.active[id] = 60 + ((i * 43) % 160);
      function add(k, detail, p = id) {
        s.events.push({
          k,
          detail,
          id: p,
          t: s.started + s.events.length * 27000,
        });
      }
      if (reason === 3) {
        add("view", "", (id + 1) % 8);
        add("view", "", (id + 2) % 8);
      }
      add("view");
      if (!reason) {
        add("size", size === "L" ? "XL" : "L");
        add("guide");
        add("guide");
      }
      add("size", size);
      add("add", size);
      add("checkout");
      if (reason === 2) add("returns");
      if (reason === 1) add("delivery");
      if (j === n - w - 1) s.opt = { Email: false, SMS: false };
      let row = abandon(s, t);
      if (
        row.status === "Review" &&
        !(i < 6 || (d >= 1 && d <= 6 && j === 0))
      ) {
        row = approve(row, signals(row).channels[0], draft(row), t + 60000);
        if (j >= n - w) row = purchase(row, t + 120000);
      }
      rows.push(row);
    }
  }
  return rows;
}
