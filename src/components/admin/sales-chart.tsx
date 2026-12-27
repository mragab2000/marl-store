"use client";
import { useState } from "react";
import { formatMoney, formatNumber, pluralize } from "@/lib/format";

type Point = { day: string; revenue: number; orders: number };
const H = 220;

function niceMax(cents: number) {
  if (cents <= 0) return 10_000;
  const step = 10 ** Math.floor(Math.log10(cents));
  return [1, 2, 2.5, 5, 10].map((m) => m * step).find((m) => m >= cents) ?? cents;
}
const label = (day: string, long = false) => new Intl.DateTimeFormat("en-US", day.length === 7 ? { month: long ? "long" : "short", year: long ? "numeric" : undefined, timeZone: "UTC" } : { month: "short", day: "numeric", weekday: long ? "short" : undefined, timeZone: "UTC" }).format(new Date(day.length === 7 ? `${day}-01T00:00:00Z` : `${day}T00:00:00Z`));

export function SalesChart({ data }: { data: Point[] }) {
  const [at, setAt] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const max = niceMax(Math.max(...data.map((d) => d.revenue)));
  const every = Math.ceil(data.length / 7);
  const point = at === null ? null : data[at];
  return (
    <div>
      <button type="button" className="mb-3 text-sm underline underline-offset-4" onClick={() => setTable(!table)}>{table ? "Show chart" : "Show as table"}</button>
      {table ? (
        <div className="max-h-64 overflow-y-auto"><table className="w-full text-sm"><thead className="text-left text-soft"><tr><th className="py-1.5 font-semibold">Date</th><th className="text-right font-semibold">Orders</th><th className="text-right font-semibold">Sales</th></tr></thead><tbody className="divide-y divide-line">{data.map((d) => <tr key={d.day}><td className="py-1.5">{label(d.day, true)}</td><td className="text-right tabular-nums">{formatNumber(d.orders)}</td><td className="text-right tabular-nums">{formatMoney(d.revenue)}</td></tr>)}</tbody></table></div>
      ) : (
        <div className="grid grid-cols-[3.5rem_1fr]">
          <div className="relative text-right text-xs text-soft tabular-nums" style={{ height: H }} aria-hidden>{[1, 0.5, 0].map((f) => <span key={f} className="absolute right-3 -translate-y-1/2" style={{ top: H * (1 - f) }}>{formatMoney(max * f)}</span>)}</div>
          <div>
            <div className="relative flex items-stretch" style={{ height: H }} onMouseLeave={() => setAt(null)}>
              {[0, 0.5, 1].map((f) => <span key={f} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ top: H * f }} />)}
              {data.map((d, i) => (
                <button key={d.day} type="button" aria-label={`${label(d.day, true)}: ${formatMoney(d.revenue)}, ${pluralize(d.orders, "order")}`} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} className="relative flex min-w-0 flex-1 cursor-default items-end justify-center px-px -outline-offset-2">
                  <span className={`block w-full max-w-6 rounded-t-[4px] ${at === null || at === i ? "bg-wine" : "bg-wine/45"}`} style={{ height: d.revenue ? Math.max(3, (d.revenue / max) * H) : 0 }} />
                </button>
              ))}
              {point && at !== null && (
                <div role="status" className="pointer-events-none absolute -top-2 z-10 rounded-md bg-ink px-3 py-2 text-sm whitespace-nowrap text-white" style={at > data.length / 2 ? { right: `${(1 - at / data.length) * 100}%` } : { left: `${((at + 1) / data.length) * 100}%` }}>
                  <strong className="block">{formatMoney(point.revenue)}</strong>{pluralize(point.orders, "order")}, {label(point.day, true)}
                </div>
              )}
            </div>
            <div className="mt-2 flex text-xs text-soft" aria-hidden>{data.map((d, i) => <span key={d.day} className="relative h-4 flex-1">{i % every === 0 && <span className={`absolute whitespace-nowrap ${i === 0 ? "left-0" : "left-1/2 -translate-x-1/2"}`}>{label(d.day)}</span>}</span>)}</div>
          </div>
        </div>
      )}
    </div>
  );
}
