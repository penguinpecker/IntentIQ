import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bag,
  X,
  Check,
  CaretDown,
  Storefront,
} from "@phosphor-icons/react";
import {
  products,
  colors,
  sizes,
  shopper,
  value,
  money,
  abandon,
  purchase,
} from "./engine";

export default function Store({ initial, update, exit }) {
  const [profile, setProfile] = useState("New shopper");
  const [s, show] = useState(initial || null),
    current = useRef(s);
  const [step, setStep] = useState(initial ? "checkout" : "browse"),
    [product, inspect] = useState(null),
    [size, select] = useState("");
  const [category, setCategory] = useState("All pieces"),
    [color, tint] = useState("All colors");
  const [guide, showGuide] = useState(false),
    [policy, showPolicy] = useState(false);
  const [fee, showFee] = useState(false);
  const started = useRef(Date.now()),
    lastAction = useRef(Date.now()),
    busy = useRef(false);
  function save(row) {
    current.current = row;
    show(row);
    if (row.tracking) update(row);
  }
  function event(k, detail = "", id, patch = {}) {
    const row = current.current;
    if (!row || row.ordered) return;
    if (id === undefined && step === "product") id = product?.id;
    save({
      ...row,
      ...patch,
      events: row.tracking
        ? [...row.events, { k, t: Date.now(), detail, id }]
        : [],
    });
  }
  function begin(track) {
    save(shopper("D" + Date.now(), profile, track));
  }
  function change(page) {
    setStep(page);
    window.scrollTo(0, 0);
  }
  function finish(to) {
    if (busy.current) return;
    busy.current = true;
    const row = current.current;
    if (row?.tracking && row.status === "Checkout")
      save(abandon(row, Date.now()));
    exit(to);
  }
  useEffect(() => {
    function touch() {
      lastAction.current = Date.now();
    }
    const events = [
      "pointermove",
      "pointerdown",
      "keydown",
      "touchstart",
      "scroll",
    ];
    events.forEach((k) => window.addEventListener(k, touch));
    function unload() {
      const r = current.current;
      if (!busy.current && r?.tracking && r.status === "Checkout")
        update(abandon(r, Date.now()));
    }
    window.addEventListener("pagehide", unload);
    const timer = setInterval(() => {
      if (
        current.current?.status === "Checkout" &&
        Date.now() - lastAction.current > 120000
      )
        finish("queue");
    }, 2000);
    return () => {
      clearInterval(timer);
      events.forEach((k) => window.removeEventListener(k, touch));
      window.removeEventListener("pagehide", unload);
      unload();
    };
  }, []);
  useEffect(() => {
    if (step !== "product" || !product || !s?.tracking) return;
    started.current = Date.now();
    const tick = () => {
      const t = Date.now(),
        row = current.current;
      const secs = Math.floor((t - started.current) / 1000);
      if (secs <= 0) return;
      started.current += secs * 1000;
      if (
        document.hidden ||
        t - lastAction.current > 30000 ||
        secs > 5 ||
        row.status !== "Browsing"
      )
        return;
      save({
        ...row,
        active: {
          ...row.active,
          [product.id]: (row.active[product.id] || 0) + secs,
        },
      });
    };
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [step, product, s?.tracking]);
  function view(p) {
    inspect(p);
    select("");
    showGuide(false);
    showPolicy(false);
    event("view", "", p.id);
    change("product");
  }
  function add() {
    const { id } = product;
    const cart = s.cart.map((i) => ({ ...i }));
    const item = cart.find((i) => i.id === id && i.size === size);
    if (item) item.qty++;
    else cart.push({ id, size, qty: 1 });
    event("add", size, id, { cart });
    change("bag");
  }
  function back() {
    if (step === "checkout") save({ ...current.current, status: "Browsing" });
    change("browse");
  }
  function complete() {
    const row = purchase(s, Date.now());
    save(row);
    change("done");
  }
  const allowed = s?.tracking;
  const items = products.filter(
    (p) =>
      (category === "All pieces" || category === p.category) &&
      (color === "All colors" || p.color === color),
  );
  const returns = (
    <div className="fold">
      <button
        disabled={step === "done"}
        onClick={() => {
          if (!policy) event("returns");
          showPolicy(!policy);
        }}
      >
        Returns & exchanges <CaretDown />
      </button>
      {policy && <p>Return unworn items with their tags within 14 days.</p>}
    </div>
  );
  return (
    <div className="store">
      <div className="testbar" inert={!s}>
        <button onClick={() => finish("home")}>
          <ArrowLeft /> IntentIQ
        </button>
        <span>
          Demo store ·{" "}
          {s ? (allowed ? "Analytics on" : "Private session") : "Test mode"}
        </span>
        <button onClick={() => finish("sessions")}>
          Sessions <ArrowRight />
        </button>
      </div>
      <div className="storewrap" inert={!s}>
        <div className="shopheader split">
          <button
            disabled={!!initial || step === "done"}
            onClick={back}
            className="wordmark"
          >
            FORMA<sup>®</sup>
          </button>
          <button
            disabled={!!initial || step === "done"}
            className="line"
            onClick={() => {
              if (step === "checkout") save({ ...s, status: "Browsing" });
              change("bag");
            }}
          >
            <Bag size={22} />
            Bag ({s?.cart.reduce((n, i) => n + i.qty, 0) || 0})
          </button>
        </div>
        {step === "browse" && (
          <>
            <div className="shopTitle">
              <h1>Everyday essentials</h1>
              <p>Relaxed silhouettes. Heavyweight cotton. Made to layer.</p>
            </div>
            <div className="split filters">
              <div>
                {["All pieces", "Tees", "Layers"].map((c) => (
                  <button
                    key={c}
                    className={c === category ? "on" : ""}
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <select
                aria-label="Filter colors"
                value={color}
                onChange={(e) => {
                  tint(e.target.value);
                  event("color", e.target.value, undefined);
                }}
              >
                {["All colors", ...Object.keys(colors)].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="catalog">
              {items.map((p) => (
                <button key={p.id} onClick={() => view(p)}>
                  <div>
                    <img src={p.img} alt={p.color + " " + p.name} />
                  </div>
                  <div className="split">
                    <b>{p.name}</b>
                    {money(p.price)}
                  </div>
                  <small>{p.color}</small>
                </button>
              ))}
            </div>
            {!items.length && (
              <div className="empty">
                No matching pieces.{" "}
                <button onClick={() => tint("All colors")}>
                  Clear color filter
                </button>
              </div>
            )}
          </>
        )}
        {step === "product" && (
          <>
            <button className="line back" onClick={back}>
              <ArrowLeft />
              Collection
            </button>
            <div className="product">
              <img src={product.img} alt={product.name} />
              <div>
                <h1>{product.name}</h1>
                <h2>{money(product.price)}</h2>
                <p>{product.description}</p>
                <div className="line">
                  <i style={{ background: colors[product.color] }} />
                  {product.color}
                </div>
                <div className="alternatives">
                  <small>Other {product.category.toLowerCase()}</small>
                  {products
                    .filter(
                      (p) =>
                        p.category === product.category && p.id !== product.id,
                    )
                    .map((p) => (
                      <button
                        key={p.id}
                        aria-label={"View " + p.name}
                        title={p.name}
                        onClick={() => view(p)}
                      >
                        <img src={p.img} alt="" />
                      </button>
                    ))}
                </div>
                <div className="split">
                  <h3>Select size</h3>
                  <button
                    className="under"
                    onClick={() => {
                      if (!guide) event("guide");
                      showGuide(!guide);
                    }}
                  >
                    Size guide
                  </button>
                </div>
                <div className="sizes">
                  {sizes.map((z) => (
                    <button
                      key={z}
                      className={z === size ? "on" : ""}
                      onClick={() => {
                        event("size", z);
                        select(z);
                      }}
                    >
                      {z}
                    </button>
                  ))}
                </div>
                {guide && (
                  <div className="guide">
                    Garment chest circumference (cm)
                    <div className="sizes">
                      {sizes.map((z, i) => (
                        <span key={z}>
                          {z} · {100 + i * 6}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <button className="buy" onClick={add} disabled={!size}>
                  {size ? "Add to bag" : "Choose a size"}
                </button>
                {returns}
              </div>
            </div>
          </>
        )}
        {["bag", "checkout"].includes(step) && (
          <section className="checkout">
            {!initial && (
              <button className="line back" onClick={back}>
                <ArrowLeft />
                Continue shopping
              </button>
            )}
            <h1>{step === "bag" ? "Shopping bag" : "Checkout"}</h1>
            {s?.cart.map((i, n) => (
              <div key={i.id + i.size} className="split order">
                <div className="line">
                  <img src={products[i.id].img} alt="" />
                  <div>
                    <b>{products[i.id].name}</b>
                    <small>
                      {products[i.id].color} · {i.size} · Qty {i.qty}
                    </small>
                  </div>
                </div>
                <div className="line">
                  {money(i.qty * products[i.id].price)}
                  {step === "bag" && (
                    <button
                      aria-label="Remove item"
                      onClick={() =>
                        event("remove", i.size, i.id, {
                          cart: s.cart.filter((_, j) => j !== n),
                        })
                      }
                    >
                      <X size={18} />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {!s?.cart.length ? (
              <p>Your bag is empty.</p>
            ) : step === "bag" ? (
              <>
                <h2 className="split">
                  Subtotal <span>{money(value(s))}</span>
                </h2>
                <button
                  className="buy"
                  onClick={() => {
                    event("checkout", "", undefined, { status: "Checkout" });
                    lastAction.current = Date.now();
                    showPolicy(false);
                    showFee(false);
                    change("checkout");
                  }}
                >
                  Checkout <ArrowRight />
                </button>
              </>
            ) : (
              <>
                <div className="fold">
                  <button
                    onClick={() => {
                      if (!fee) event("delivery");
                      showFee(!fee);
                    }}
                  >
                    Delivery details <CaretDown />
                  </button>
                  {fee && <p>Standard shipping costs ₹99 per order.</p>}
                </div>
                {returns}
                <h2 className="split">
                  Total including ₹99 delivery{" "}
                  <span>{money(value(s) + 99)}</span>
                </h2>
                {allowed && !initial && (
                  <div className="consents">
                    <b>Cart reminder preferences</b>
                    <p>
                      Optional marketing consent for {s.name}. No real messages
                      will be sent.
                    </p>
                    {["Email", "SMS"].map((c) => (
                      <label key={c}>
                        <input
                          type="checkbox"
                          checked={s.opt[c]}
                          onChange={(e) =>
                            save({
                              ...s,
                              opt: { ...s.opt, [c]: e.target.checked },
                            })
                          }
                        />{" "}
                        Allow {c} reminders
                      </label>
                    ))}
                  </div>
                )}
                <button className="buy" onClick={complete}>
                  Complete demo order <Check />
                </button>
                <button
                  className="buy leave"
                  onClick={() =>
                    finish(
                      initial
                        ? "outbox"
                        : allowed && (s.opt.Email || s.opt.SMS)
                          ? "queue"
                          : allowed
                            ? "sessions"
                            : "home",
                    )
                  }
                >
                  {initial ? "Return to outbox" : "Leave checkout"}{" "}
                  <ArrowRight />
                </button>
                <small>
                  {initial
                    ? "This order counts toward demo recovery."
                    : !allowed
                      ? "Private session. No activity will be saved."
                      : "Leaving simulates an abandoned checkout. The demo also times out after two idle minutes."}
                </small>
              </>
            )}
          </section>
        )}
        {step === "done" && (
          <section className="checkout">
            <h1>Order complete</h1>
            <p>
              {s.status === "Recovered"
                ? "This cart is now marked as recovered."
                : "No payment was collected."}
            </p>
            <button className="buy" onClick={() => finish("home")}>
              Return to dashboard <ArrowRight />
            </button>
          </section>
        )}
      </div>
      {!s && (
        <div className="overlay consent">
          <section role="dialog" aria-modal="true">
            <Storefront size={30} />
            <h2>Try a shopper session</h2>
            <p>
              Choose a fictional shopper to test how past engagement affects the
              recommended channel.
            </p>
            <label>
              Shopper profile
              <select
                aria-label="Shopper profile"
                value={profile}
                onChange={(e) => setProfile(e.target.value)}
              >
                {["New shopper", "Email regular", "SMS regular"].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <p>
              Allow this demo to save product views, size choices, active time
              and checkout events in this browser for analysis? Choose email and
              SMS permissions separately at checkout.
            </p>
            <button className="buy" onClick={() => begin(true)}>
              Allow session analytics
            </button>
            <button className="buy leave" onClick={() => begin(false)}>
              Browse privately
            </button>
            <button className="under" onClick={() => finish("home")}>
              Back to dashboard
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
