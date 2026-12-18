import React, { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  ArrowUpRight,
  ArrowDownRight,
  TrendUp,
  ShoppingCartSimple,
  ChartDonut,
  Tray,
  Info,
} from "@phosphor-icons/react";
import { day, money, value, signals, reasons } from "./engine";

const fmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});
const short = (n) =>
  n >= 1000 ? "₹" + (n / 1000).toFixed(1).replace(".0", "") + "k" : money(n);
function stats(rows) {
  const won = rows.filter((r) => r.status === "Recovered");
  return [
    won.reduce((a, s) => a + value(s), 0),
    rows.length,
    rows.length ? (100 * won.length) / rows.length : 0,
    rows.filter((s) => s.status === "Review").length,
  ];
}
function Tip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="tooltip">
      <b>{p.label}</b>
      <p>
        Recovered <strong>{money(p.current)}</strong>
      </p>
      <p>
        {p.prevLabel} <strong>{money(p.previous)}</strong>
      </p>
    </div>
  );
}
export function Charts({ rows, days, go }) {
  const [compare, setCompare] = useState(true);
  const start = new Date().setHours(0, 0, 0, 0) - (days - 1) * day;
  const carts = rows.filter((r) => r.left && r.left >= start - days * day);
  const current = carts.filter((r) => r.left >= start),
    prev = carts.filter((r) => r.left < start);
  const data = Array.from({ length: days }, (_, i) => {
    const t = start + i * day;
    const at = (set, a) =>
      stats(set.filter((r) => r.left >= a && r.left < a + day));
    const sums = at(current, t),
      prior = at(prev, t - days * day);
    return {
      label: fmt.format(t),
      prevLabel: fmt.format(t - days * day),
      current: sums[0],
      previous: prior[0],
      sums,
    };
  });
  const totals = stats(current),
    last = stats(prev);
  const parts = reasons.map(([label, color], i) => ({
    label,
    color,
    count: current.filter((s) => signals(s).reason === i).length,
  }));
  const metrics = [
    ["Recovered revenue", TrendUp, "#5148ec"],
    ["Abandoned carts", ShoppingCartSimple, "#da8133"],
    ["Recovery rate", ChartDonut, "#099e80"],
    ["Pending review", Tray, "#9055e1"],
  ];
  return (
    <>
      <div className="metrics">
        {metrics.map(([title, Icon, color], i) => {
          const delta = last[i] ? (totals[i] / last[i] - 1) * 100 : 0;
          const Up = delta < 0 ? ArrowDownRight : ArrowUpRight;
          const plot =
            i === 3
              ? data.map((p, n) => ({
                  y: data.slice(0, n + 1).reduce((v, d) => v + d.sums[3], 0),
                }))
              : data.map((p) => ({ y: p.sums[i] }));
          return (
            <article
              className="metric panel"
              key={title}
              style={{ "--tone": color }}
            >
              <div className="line">
                <span className="micon">
                  <Icon size={17} weight="bold" />
                </span>
                {title}
              </div>
              <div className="big">
                {i === 0
                  ? money(totals[i])
                  : i === 2
                    ? totals[i].toFixed(1) + "%"
                    : totals[i]}
              </div>
              {i === 3 ? (
                <button className="smallLink" onClick={() => go("queue")}>
                  Open queue <ArrowUpRight weight="bold" />
                </button>
              ) : (
                <div className="delta">
                  {last[i] !== 0 && (
                    <b
                      className={(i === 1 ? delta > 0 : delta < 0) ? "bad" : ""}
                    >
                      <Up size={13} weight="bold" />
                      {Math.abs(delta).toFixed(1)}%
                    </b>
                  )}{" "}
                  vs prev. {days}d
                </div>
              )}
              <div className="spark">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={plot}
                    margin={{ top: 4, left: 0, right: 1, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id={"s" + i} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity=".21" />
                        <stop offset="100%" stopColor={color} stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <YAxis hide domain={["dataMin", "auto"]} />
                    <Area
                      dataKey="y"
                      type="monotone"
                      fill={"url(#s" + i + ")"}
                      stroke={color}
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </article>
          );
        })}
      </div>
      <div className="charts">
        <section className="panel trend">
          <div className="split">
            <h2>Recovery performance</h2>
            <button
              className="tiny"
              title="Attributed cart value by abandonment date, excluding delivery"
              onClick={() => go("help")}
            >
              <Info size={17} />
            </button>
          </div>
          <div className="legend">
            <span>
              <i />
              Recovered revenue
            </span>
            <button
              onClick={() => setCompare(!compare)}
              aria-pressed={compare}
              className={compare ? "" : "off"}
            >
              <i />
              Previous {days} days
            </button>
          </div>
          <div className="plot">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data}
                margin={{ left: 1, right: 24, top: 13, bottom: 1 }}
              >
                <defs>
                  <linearGradient id="sum" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6154f5" stopOpacity=".24" />
                    <stop
                      offset="100%"
                      stopColor="#6154f5"
                      stopOpacity=".015"
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="#e7e9ef"
                  strokeDasharray="4 4"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  minTickGap={18}
                  dy={9}
                  tick={{ fontSize: 11, fill: "#788297" }}
                />
                <YAxis
                  tickFormatter={short}
                  width={50}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#788297" }}
                  tickCount={5}
                  tickMargin={10}
                />
                <Tooltip
                  content={<Tip />}
                  cursor={{ stroke: "#8983e9", strokeDasharray: "3 3" }}
                />
                {compare && (
                  <Area
                    dataKey="previous"
                    type="monotone"
                    stroke="#aeb6cb"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    fill="none"
                    isAnimationActive={false}
                  />
                )}
                <Area
                  dataKey="current"
                  type="monotone"
                  stroke="#594cec"
                  strokeWidth={3}
                  fill="url(#sum)"
                  activeDot={{ r: 5 }}
                  dot={
                    days === 7
                      ? { r: 3.7, strokeWidth: 2, fill: "white" }
                      : false
                  }
                  animationDuration={450}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="panel friction">
          <div className="split">
            <h2>Abandonment signals</h2>
            <button
              className="tiny"
              onClick={() => go("insights")}
              aria-label="See store insights"
            >
              <ArrowUpRight size={18} />
            </button>
          </div>
          <div className="breakdown">
            <div className="ring">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={parts}
                    innerRadius="73%"
                    outerRadius="98%"
                    dataKey="count"
                    nameKey="label"
                    startAngle={90}
                    endAngle={-270}
                    paddingAngle={2}
                    cornerRadius={4}
                    stroke="none"
                    animationDuration={460}
                  >
                    {parts.map((p) => (
                      <Cell key={p.label} fill={p.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div>
                <strong>{current.length}</strong>
                <small>Carts</small>
              </div>
            </div>
            <div className="keys">
              {parts.map((p) => (
                <div key={p.label} className="split">
                  <span>
                    <i style={{ background: p.color }} />
                    {p.label}
                  </span>
                  <b>{Math.round((p.count * 100) / (current.length || 1))}%</b>
                </div>
              ))}
            </div>
          </div>
          <button className="insightLink" onClick={() => go("insights")}>
            Explore store insights <ArrowUpRight weight="bold" />
          </button>
        </section>
      </div>
    </>
  );
}
