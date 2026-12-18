import { review as checkReview } from "./review.js";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/dm-sans";
import {
  SquaresFour,
  Tray,
  UsersThree,
  PaperPlaneTilt,
  Lightbulb,
  Storefront,
  ArrowUpRight,
  ArrowRight,
  ArrowsClockwise,
  Question,
  CalendarBlank,
  CaretDown,
  CaretRight,
  ArrowDown,
  EnvelopeSimple,
  ChatCircleText,
  MagnifyingGlass,
  List,
  X,
  DownloadSimple,
  Check,
  Sparkle,
  SidebarSimple,
} from "@phosphor-icons/react";
import {
  signals,
  seed,
  products,
  day,
  when,
  money,
  value,
  reasons,
  draft,
  approve,
  canApprove,
  activity,
  duration,
} from "./engine";
const Charts = React.lazy(() =>
  import("./Charts").then(({ Charts }) => ({ default: Charts })),
);
import Store from "./Store";
import "./app.css";
import "./store.css";

const onDevice =
  !["localhost", "127.0.0.1"].includes(location.hostname) ||
  location.port !== "4186";
const key = "intent-iq-demo-v1";
const links = [
  ["home", "Overview", SquaresFour],
  ["queue", "Recovery queue", Tray],
  ["sessions", "Shopper sessions", UsersThree],
  ["outbox", "Outbox", PaperPlaneTilt],
  ["insights", "Store insights", Lightbulb],
];
function go(page) {
  location.hash = page;
}
function ago(t) {
  const mins = Math.max(0, Math.floor((Date.now() - t) / 60000));
  return mins < 1
    ? "Just now"
    : mins < 60
      ? mins + "m ago"
      : mins < 1440
        ? Math.floor(mins / 60) + "h ago"
        : new Date(t).toLocaleDateString("en-US", {
            day: "numeric",
            month: "short",
          });
}
function Avatar({ s }) {
  return (
    <span className={"avatar v" + (parseInt(s.id.slice(-2)) % 5)}>
      {s.name
        .split(" ")
        .map((w) => w[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()}
    </span>
  );
}
function Channel({ name }) {
  const Icon = name === "Email" ? EnvelopeSimple : ChatCircleText;
  return name ? (
    <span className="line">
      <Icon size={17} />
      {name}
    </span>
  ) : (
    <span>—</span>
  );
}
function Table({ rows, open, home = false, page }) {
  const [query, search] = useState(""),
    [filter, setFilter] = useState("All"),
    [limit, more] = useState(12);
  const matched = rows.filter(
    (s) =>
      (filter === "All" || s.status === filter) &&
      [
        s.name,
        s.id,
        ...s.cart.map((i) => products[i.id].name),
        reasons[signals(s).reason][0],
        s.message?.channel || signals(s).channels[0],
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const queue = home || page === "queue";
  return (
    <section className="panel tablepanel">
      {home ? (
        <div className="split tablehead">
          <h2>
            Recovery queue <span className="count">{rows.length}</span>
          </h2>
          <button className="smallLink" onClick={() => go("queue")}>
            View all <ArrowRight weight="bold" />
          </button>
        </div>
      ) : (
        <div className="tablehead split">
          <label className="search">
            <MagnifyingGlass size={18} />
            <input
              placeholder="Search shoppers, products or signals"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <div className="line">
            {page === "sessions" && (
              <select
                aria-label="Filter by status"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                {["All", ...new Set(rows.map((s) => s.status))].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            )}
            <small>{matched.length} results</small>
          </div>
        </div>
      )}
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              {[
                "Shopper",
                "Product",
                "Cart value",
                "Likely friction",
                page === "sessions" ? "Status" : "Channel",
                page === "outbox"
                  ? "Approved"
                  : queue
                    ? "Abandoned"
                    : "Activity",
                "",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matched.slice(0, home ? 5 : limit).map((s) => {
              const { reason, channels, block, lead } = signals(s),
                p =
                  products[
                    lead?.id ?? s.events.findLast((e) => e.k === "view")?.id
                  ];
              return (
                <tr key={s.id} onClick={() => open(s.id)}>
                  <td>
                    <div className="line">
                      <Avatar s={s} />
                      <strong>{s.name}</strong>
                    </div>
                  </td>
                  <td>
                    {p ? (
                      <div className="line">
                        <img src={p.img} alt="" />
                        {p.name}
                        {s.cart.length > 1 ? " +" + (s.cart.length - 1) : ""}
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    <strong>{money(value(s))}</strong>
                  </td>
                  <td>
                    {s.left ? (
                      <span className={"tag r" + reason}>
                        {reasons[reason][0]}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {page === "sessions" ? (
                      s.status
                    ) : (
                      <Channel
                        name={s.message?.channel || (!block && channels[0])}
                      />
                    )}
                  </td>
                  <td className="muted">
                    {ago(
                      page === "outbox"
                        ? s.message.time
                        : queue
                          ? s.left
                          : s.events.at(-1)?.t || s.started,
                    )}
                  </td>
                  <td>
                    <button
                      className={queue ? "review" : "btn minimal"}
                      onClick={(e) => {
                        e.stopPropagation();
                        open(s.id);
                      }}
                    >
                      {queue ? "Review" : "View"} <CaretRight weight="bold" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!matched.length && (
        <div className="empty">
          {query
            ? "No matches. Try another search."
            : queue
              ? "All caught up. Leave a checkout in the demo store to add a cart."
              : "No sessions to show."}
        </div>
      )}
      {!home && matched.length > limit && (
        <button className="more" onClick={() => more(limit + 12)}>
          Show more <ArrowDown />
        </button>
      )}
    </section>
  );
}
function Detail({ s, close, update, resume }) {
  const {
    reason,
    evidence,
    channels,
    block,
    focus,
    selected,
    seconds,
    lead,
    topColor,
    topType,
  } = signals(s);
  const [hypothesis, setHypothesis] = useState(s.message?.hypothesis ?? reason);
  const [openedAt] = useState(() => Date.now());
  const [channel, setChannel] = useState(s.message?.channel || channels[0]);
  const [body, setBody] = useState(
    s.message?.body || (s.cart.length ? draft(s) : ""),
  );
  const [busy, setBusy] = useState(false),
    [ai, setAI] = useState(null),
    [error, setError] = useState("");
  const [tab, choose] = useState(
    s.status === "Browsing" ? "Journey" : "Review",
  );
  const [checking, setChecking] = useState(false),
    [checkError, setCheckError] = useState("");
  async function confirmPreview() {
    const next = approve(s, channel, body);
    if (next === s || checking) return;
    setChecking(true);
    setCheckError("");
    try {
      const checked = await checkReview(s, "approve", channel, body);
      if (!checked.approved || !checked.channels.includes(channel))
        throw Error();
      update({
        ...next,
        message: {
          ...next.message,
          receipt: checked.receipt,
          hypothesis,
          reviewSeconds: Math.max(
            1,
            Math.round((Date.now() - openedAt) / 1000),
          ),
        },
        ai: ai?.analysis,
      });
    } catch {
      setCheckError(
        "Approval check failed. Your draft is still here. Check your connection and try again.",
      );
    } finally {
      setChecking(false);
    }
  }
  async function generate() {
    setBusy(true);
    setError("");
    try {
      const checked = await checkReview(s);
      if (checked.reason !== reason || !checked.channels.includes(channel))
        throw Error("Session changed");
      if (onDevice) {
        const { browserDraft } = await import("./browserDraft");
        const proposal = await browserDraft(s, channel, hypothesis);
        if (!Number.isFinite(proposal.match)) throw Error("Invalid score");
        setAI(proposal);
        setBody(proposal.message);
        return;
      }
      const counts = ["guide", "size", "delivery", "returns"].map(
        (k) => s.events.filter((e) => e.k === k).length,
      );
      const res = await fetch("/api/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: lead.id,
          channel,
          reason: hypothesis,
          counts: [...counts, signals(s).viewed],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      setAI(data);
      setBody(data.message);
    } catch {
      setError(
        onDevice
          ? "The review service or model is unavailable. Check your connection and try again."
          : "Local AI unavailable or copy failed validation. You can edit the existing draft.",
      );
    } finally {
      setBusy(false);
    }
  }
  const review = s.status === "Review" && !block;
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Shopper details"
      >
        <div className="drawerTop split">
          <div className="line">
            <Avatar s={s} />
            <div>
              <h2>{s.name}</h2>
              <small>
                {s.id} · {s.status} · {ago(s.left || s.started)}
              </small>
            </div>
          </div>
          <button
            autoFocus
            className="icon"
            aria-label="Close details"
            onClick={close}
          >
            <X size={21} />
          </button>
        </div>
        <div className="tabs">
          {["Review", "Journey"].map((t) => (
            <button
              key={t}
              onClick={() => choose(t)}
              className={tab === t ? "active" : ""}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="scrollbody" inert={checking}>
          {s.cart.map((i) => (
            <div className="split order" key={i.id + i.size}>
              <div className="line">
                <img src={products[i.id].img} alt="" />
                <div>
                  <b>{products[i.id].name}</b>
                  <small>
                    {products[i.id].color} · {i.size} · Qty {i.qty}
                  </small>
                </div>
              </div>
              <b>{money(i.qty * products[i.id].price)}</b>
            </div>
          ))}
          {tab === "Journey" ? (
            <>
              <h3>Active product time · {duration(seconds)}</h3>
              {Object.entries(s.active).map(([id, n]) => (
                <div key={id} className="progress">
                  <div className="split">
                    {products[id].name}
                    <b>{duration(n)}</b>
                  </div>
                  <progress max={seconds || 1} value={n} />
                </div>
              ))}
              {topColor && (
                <p>
                  Most active color · {topColor[0]} ({duration(topColor[1])})
                  <br />
                  Most active category · {topType[0]} ({duration(topType[1])})
                </p>
              )}
              <p>Selected sizes · {selected.join(", ") || "None"}</p>
              <h3>Session timeline</h3>
              {s.events.map((e, i) => (
                <div className="event" key={i}>
                  <small>{when(e.t)}</small>
                  <div>
                    <b>{activity[e.k]}</b>
                    <small>
                      {products[e.id]?.name} {e.detail}
                    </small>
                  </div>
                </div>
              ))}
            </>
          ) : (
            <>
              <div className="finding">
                <div className="line">
                  <Lightbulb weight="duotone" size={20} />
                  <b>
                    {s.left ? "Possible friction" : "Early signal"} ·{" "}
                    {reasons[reason][0]}
                  </b>
                </div>
                <p>
                  {evidence.map((x) => x[2]).join(" · ") ||
                    "Too little evidence to infer a reason. Use a neutral reminder."}
                </p>
                {focus && (
                  <p>
                    Most active on {products[focus[0]].name} (
                    {products[focus[0]].color}, {duration(focus[1])}).
                  </p>
                )}
                <button onClick={() => choose("Journey")} className="smallLink">
                  Inspect journey <ArrowRight />
                </button>
              </div>
              {s.message ? (
                <>
                  <h3>
                    {s.message.channel} preview · {when(s.message.time)}
                  </h3>
                  <p className="preview">{s.message.body}</p>
                  {s.message.receipt && (
                    <small>
                      Consent checked · Preview {s.message.receipt.slice(0, 8)}
                    </small>
                  )}
                  {s.ai && <p>AI assessment · {s.ai}</p>}
                  <p>
                    Saved locally. No message was sent.{" "}
                    {s.message.reviewSeconds &&
                      "Review took " + duration(s.message.reviewSeconds) + "."}
                  </p>
                  {!s.ordered && (
                    <button className="btn primary" onClick={() => resume(s)}>
                      Open saved checkout <ArrowUpRight />
                    </button>
                  )}
                </>
              ) : review ? (
                <>
                  <label className="angle">
                    Message focus
                    <select
                      value={hypothesis}
                      disabled={busy}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setHypothesis(v);
                        setAI(null);
                        setError("");
                        setBody(draft(s, v));
                      }}
                    >
                      {reasons.map(([r], i) => (
                        <option key={i} value={i}>
                          {i === 4 ? "Neutral reminder" : r}
                          {i === reason ? " (suggested)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  {s.cart.length > 1 && (
                    <small>
                      Featuring {products[lead.id].name} based on active time in
                      this cart.
                    </small>
                  )}
                  <div className="split">
                    <h3>Channel</h3>
                    <div className="line">
                      {channels.map((c) => (
                        <button
                          disabled={busy}
                          key={c}
                          aria-pressed={channel === c}
                          className={"btn " + (channel === c ? "selected" : "")}
                          onClick={() => {
                            if (c === channel) return;
                            setChannel(c);
                            setAI(null);
                            setBody(draft(s, hypothesis));
                            setError("");
                          }}
                        >
                          <Channel name={c} />
                        </button>
                      ))}
                    </div>
                  </div>
                  <p>
                    {channels.length === 1
                      ? "Only " + channel + " has permission."
                      : s.history.Email.sent
                        ? channels[0] +
                          " leads on past engagement, weighted toward clicks and orders."
                        : "No history yet. Email is the default when both channels are allowed."}
                  </p>
                  <details>
                    <summary>Consent & engagement history</summary>
                    {["Email", "SMS"].map((c) => {
                      const h = s.history[c];
                      return (
                        <p key={c}>
                          {c} · {s.opt[c] ? "Opted in" : "No consent"} ·{" "}
                          {h.sent} sent
                          {c === "Email"
                            ? " · " + h.opens + " opens"
                            : ""} · {h.clicks} clicks · {h.orders} orders
                        </p>
                      );
                    })}
                    <small>
                      Email opens add at most 0.02 to the score because opens
                      can be automated.
                    </small>
                  </details>
                  <div className="split">
                    <h3>Message draft</h3>
                    <button
                      disabled={busy}
                      className="btn selected"
                      onClick={generate}
                    >
                      <Sparkle weight="fill" />
                      {busy ? "Analyzing locally…" : "Draft with AI"}
                    </button>
                  </div>
                  {busy && onDevice && (
                    <p role="status">
                      Matching your session on this device. The first draft
                      downloads about 34 MB.
                    </p>
                  )}
                  {error && <p role="alert">{error}</p>}
                  {ai && (
                    <p className="ai">
                      {ai.model || "Qwen 3"} · {ai.analysis}
                    </p>
                  )}
                  <textarea
                    aria-label="Message draft"
                    disabled={busy}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows="4"
                  />
                  <small>
                    {body.length} / {channel === "SMS" ? 240 : 600} characters ·
                    Saved checkout included in preview
                  </small>
                  <p>
                    Approval places a preview in the demo outbox. No real
                    messages are sent.
                  </p>
                </>
              ) : (
                <p>
                  {s.status === "Dismissed"
                    ? "You dismissed this reminder."
                    : block || s.status}
                  . No outreach scheduled.
                </p>
              )}
            </>
          )}
        </div>
        {review && tab === "Review" && (
          <footer className="split" style={{ flexWrap: "wrap" }}>
            {checkError && (
              <small role="alert" style={{ width: "100%" }}>
                {checkError}
              </small>
            )}
            <button
              className="btn"
              disabled={checking}
              onClick={() => {
                update({ ...s, status: "Dismissed" });
                close();
              }}
            >
              Dismiss
            </button>
            <button
              className="btn primary"
              disabled={busy || checking || !canApprove(s, channel, body)}
              onClick={confirmPreview}
            >
              <Check weight="bold" />
              {checking ? "Checking…" : "Approve preview"}
            </button>
          </footer>
        )}
      </section>
    </div>
  );
}
function App() {
  const [, setMinute] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setMinute((m) => m + 1), 60000);
    return () => clearInterval(timer);
  }, []);
  const [page, setPage] = useState(location.hash.slice(1) || "home"),
    [mobile, toggle] = useState(false);
  const [manual, setManual] = useState("");
  const [base] = useState(() =>
    seed(Number(localStorage.getItem(key + "-date")) || Date.now()),
  );
  const [changes, save] = useState(() =>
    JSON.parse(localStorage.getItem(key) || "{}"),
  );
  const [selected, open] = useState(null),
    [days, period] = useState(7),
    [returnId, restore] = useState(null);
  const rows = [
    ...Object.values(changes),
    ...base.filter((s) => !changes[s.id]),
  ].sort((a, b) => (b.left || b.started) - (a.left || a.started));
  const queue = rows.filter((s) => s.status === "Review"),
    active = rows.find((s) => s.id === selected);
  const outbox = rows
    .filter((s) => s.message)
    .sort((a, b) => b.message.time - a.message.time);
  const timed = outbox.filter((s) => s.message.reviewSeconds);
  const reviewTime = timed.reduce((sum, s) => sum + s.message.reviewSeconds, 0);
  function update(s) {
    const latest = JSON.parse(localStorage.getItem(key) || "{}");
    const previous = latest[s.id];
    if (
      previous?.ordered ||
      (previous?.message && !s.ordered) ||
      previous?.status === "Dismissed"
    )
      return;
    latest[s.id] = s;
    localStorage.setItem(key, JSON.stringify(latest));
    save(latest);
  }
  useEffect(() => {
    if (!localStorage.getItem(key + "-date"))
      localStorage.setItem(key + "-date", String(base[0].left + 180000));
    function hash() {
      setPage(location.hash.slice(1) || "home");
      toggle(false);
      window.scrollTo(0, 0);
      open(null);
    }
    function sync(e) {
      if (e.key === key) save(JSON.parse(e.newValue || "{}"));
    }
    function esc(e) {
      if (e.key === "Escape") {
        open(null);
        toggle(false);
      }
    }
    window.addEventListener("hashchange", hash);
    window.addEventListener("storage", sync);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("hashchange", hash);
      window.removeEventListener("storage", sync);
      window.removeEventListener("keydown", esc);
    };
  }, []);
  function exportCSV() {
    const data = [
      "Session,Abandoned at,Value INR,Signal,Channel,Status",
      ...rows
        .filter(
          (s) => s.left >= new Date().setHours(0, 0, 0, 0) - (days - 1) * day,
        )
        .map((s) =>
          [
            s.id,
            new Date(s.left).toISOString(),
            value(s),
            reasons[signals(s).reason][0],
            s.message?.channel || "",
            s.status,
          ].join(","),
        ),
    ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([data.join("\n")], { type: "text/csv" }),
    );
    a.download = "recovery-" + days + "d.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
  }
  if (page === "store")
    return (
      <Store
        initial={rows.find((s) => s.id === returnId)}
        update={update}
        exit={(p) => {
          restore(null);
          go(p);
        }}
      />
    );
  const home = page === "home",
    title = links.find((l) => l[0] === page)?.[1] || "Demo guide";
  return (
    <div className={"shell " + (mobile ? "show" : "")}>
      {mobile && <div className="scrim" onClick={() => toggle(false)} />}
      <aside inert={!!active}>
        <button
          className="brand"
          onClick={() => {
            toggle(false);
            go("home");
          }}
        >
          <img src="/mark.svg" alt="" />
          IntentIQ
        </button>
        <button
          className="workspace"
          onClick={() => {
            restore(null);
            go("store");
          }}
        >
          <span className="storeicon">
            <Storefront size={19} weight="fill" />
          </span>
          <span>
            Forma Studio<small>Demo store</small>
          </span>
          <ArrowUpRight />
        </button>
        <div className="label">Workspace</div>
        <nav>
          {links.map(([id, label, Icon]) => (
            <button
              key={id}
              className={page === id ? "active" : ""}
              onClick={() => {
                go(id);
                toggle(false);
              }}
            >
              <Icon size={20} weight={id === page ? "fill" : "regular"} />
              {label}
              {id === "queue" && <b>{queue.length}</b>}
            </button>
          ))}
        </nav>
        <div className="bottom">
          <button
            onClick={() => {
              go("help");
              toggle(false);
            }}
          >
            <Question size={20} />
            Demo guide
          </button>
          <button
            onClick={() => {
              if (
                confirm(
                  "Clear your local demo sessions and restore all example carts?",
                )
              ) {
                save({});
                localStorage.removeItem(key);
                localStorage.removeItem(key + "-date");
                location.replace("#home");
                location.reload();
              }
            }}
          >
            <ArrowsClockwise size={20} />
            Reset demo
          </button>
          <div className="person">
            <span className="avatar v2">AK</span>
            <span>
              Alex Kumar<small>Store owner</small>
            </span>
          </div>
        </div>
      </aside>
      <main inert={!!active || mobile}>
        <header>
          <div className="line">
            <button
              className="icon hamburger"
              aria-label="Open navigation"
              onClick={() => toggle(true)}
            >
              <List size={24} />
            </button>
            <span className="crumb">
              <SidebarSimple size={20} /> Workspace <CaretRight />
            </span>
            <strong>{title}</strong>
          </div>
          <div className="line">
            <span className="demo">
              <i />
              Demo mode
            </span>
            <button
              className="btn primary"
              onClick={() => {
                restore(null);
                go("store");
              }}
            >
              <Storefront size={17} />
              Open store <ArrowUpRight />
            </button>
          </div>
        </header>
        <div className="content">
          <div className="split heading">
            <h1>{home ? "Recovery overview" : title}</h1>
            {(home || page === "insights") && (
              <div className="line">
                <label className="btn period">
                  <CalendarBlank size={17} />
                  <select
                    aria-label="Time range"
                    value={days}
                    onChange={(e) => period(+e.target.value)}
                  >
                    {[7, 14, 30].map((n) => (
                      <option value={n} key={n}>
                        Last {n} days
                      </option>
                    ))}
                  </select>
                  <CaretDown />
                </label>
                <button
                  aria-label="Export carts as CSV"
                  className="btn export"
                  onClick={exportCSV}
                >
                  <DownloadSimple size={17} />
                  <span>Export</span>
                </button>
              </div>
            )}
          </div>
          {home && (
            <React.Suspense fallback={<p>Loading performance…</p>}>
              <Charts rows={rows} days={days} go={go} />
            </React.Suspense>
          )}
          {page === "outbox" && (
            <p>
              Approved email and SMS previews. Open a saved checkout to simulate
              a recovery.
            </p>
          )}
          {["home", "queue", "sessions", "outbox"].includes(page) && (
            <Table
              key={page}
              home={home}
              page={page}
              rows={
                page === "sessions"
                  ? [...rows].sort(
                      (a, b) =>
                        (b.events.at(-1)?.t || b.started) -
                        (a.events.at(-1)?.t || a.started),
                    )
                  : page === "outbox"
                    ? outbox
                    : queue
              }
              open={open}
            />
          )}
          {page === "insights" && (
            <section className="panel reading">
              <h2>Where shoppers hesitate</h2>
              <p>
                Each cart is counted under its strongest signal. Treat these as
                hypotheses to test.
              </p>
              {reasons.map(([reason, color, action], i) => {
                const group = rows.filter(
                  (s) =>
                    s.left >=
                      new Date().setHours(0, 0, 0, 0) - (days - 1) * day &&
                    signals(s).reason === i,
                );
                return (
                  <div key={i} className="insight">
                    <h3>
                      <i style={{ background: color }} />
                      {reason} · {group.length} carts
                    </h3>
                    <p>{action}</p>
                    {group.length > 0 && (
                      <button
                        className="smallLink"
                        onClick={() => open(group[0].id)}
                      >
                        Inspect latest example <ArrowRight />
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
          )}
          {!links.some((l) => l[0] === page) && (
            <section className="panel reading">
              <h2>Try a recovery</h2>
              <ol>
                <li>
                  Open the store, choose a synthetic shopper profile and allow
                  session analytics.
                </li>
                <li>
                  Compare sizes, visit the fit guide and add a piece to the bag.
                  Choose allowed marketing channels at checkout.
                </li>
                <li>
                  Use “Leave checkout” to simulate a timeout. Review the new
                  entry in the queue and check the journey.
                </li>
                <li>
                  Choose “Draft with AI” for a suggestion. Review or edit it
                  before approving the preview.
                </li>
                <li>
                  Open the saved checkout and complete the simulated order to
                  record recovered revenue.
                </li>
              </ol>
              <button className="btn primary" onClick={() => go("store")}>
                Try the store <ArrowUpRight />
              </button>
              <h3>Measure review time</h3>
              <p>
                {timed.length} local approvals · {duration(reviewTime)} total.
                Timing runs from opening a review to approving the preview,
                including model wait time. Reopened reviews count only the last
                visit.
              </p>
              <label className="angle">
                Manual time per cart in seconds
                <input
                  type="number"
                  min="1"
                  placeholder="Your measured baseline"
                  value={manual}
                  onChange={(e) => setManual(e.target.value)}
                />
              </label>
              {timed.length > 0 && Number(manual) > 0 && (
                <p role="status">
                  Average review time {Math.round(reviewTime / timed.length)}{" "}
                  seconds. Relative to your baseline, this is{" "}
                  {Math.abs(
                    100 - (reviewTime * 100) / (timed.length * Number(manual)),
                  ).toFixed(1)}
                  %{" "}
                  {reviewTime <= timed.length * Number(manual)
                    ? "faster"
                    : "slower"}
                  .
                </p>
              )}
              <h3>How the numbers work</h3>
              <p>
                The dashboard combines synthetic history and local test
                sessions. Revenue is the product value of carts purchased after
                a preview, grouped by abandonment date. This measures
                attribution, not incremental lift. Recovery rate is recovered
                carts divided by all abandoned carts, including held carts. The
                queue includes all dates.
              </p>
              <h3>Privacy and controls</h3>
              <p>
                The review API checks an anonymous summary of consent and
                behavior. Raw history and message text stay in this browser.{" "}
                {onDevice
                  ? "MiniLM runs on your device and ranks prewritten messages against session evidence. Only model files are downloaded."
                  : "Qwen receives the featured product, message focus, channel and event counts on this computer."}{" "}
                No contacts, payments or delivery services are connected. Reset
                demo clears local activity. Explicit actions determine likely
                friction. Active time selects the featured item in multi-item
                carts. When data is limited, use a neutral reminder or dismiss
                the cart.
              </p>
            </section>
          )}
        </div>
      </main>
      {active && (
        <Detail
          key={active.id}
          s={active}
          close={() => open(null)}
          update={update}
          resume={(s) => {
            restore(s.id);
            go("store");
          }}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
