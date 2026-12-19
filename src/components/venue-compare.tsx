"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export type CompareVenue = {
  id: string;
  name: string;
  area: string;
  sports: string;
  priceLabel: string;
  kind: "Demo" | "Directory" | "Partner";
  href: string;
};

const COMPARE_KEY = "playslot_compare_v1";
const RECENT_KEY = "playslot_recent_v1";

function readList(key: string): CompareVenue[] {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(item: CompareVenue) {
  try {
    const list = readList(RECENT_KEY).filter((v) => v.id !== item.id);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify([item, ...list].slice(0, 6)));
  } catch {
    // Ignore storage quota / privacy mode errors cleanly.
  }
}

export function VenueCompareBar({ items }: { items: CompareVenue[] }) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = readList(COMPARE_KEY).map((v) => v.id);
      setSelectedIds(saved.filter((id) => items.some((x) => x.id === id)).slice(0, 3));
    } catch {
      // ignore
    }
  }, [items]);

  const selected = items.filter((v) => selectedIds.includes(v.id)).slice(0, 3);

  function toggle(v: CompareVenue) {
    setSelectedIds((prev) => {
      const next = prev.includes(v.id)
        ? prev.filter((id) => id !== v.id)
        : prev.length >= 3
          ? prev
          : [...prev, v.id];
      try {
        window.localStorage.setItem(
          COMPARE_KEY,
          JSON.stringify(items.filter((x) => next.includes(x.id))),
        );
      } catch {
        // ignore
      }
      return next;
    });
  }

  if (!items.length) return null;

  return (
    <section className="rounded-2xl border border-navy/12 bg-white p-4" aria-label="Compare venues">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold uppercase tracking-tight text-navy">
            Compare venues ({selected.length}/3)
          </h2>
          <p className="text-xs text-slate-600">Select up to 3 venues to compare area, sports, type, and pricing side by side.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className="rounded-lg bg-volt px-4 py-2 text-xs font-extrabold text-obsidian hover:bg-volt/90"
            >
              {open ? "Hide comparison" : "Compare selected"}
            </button>
          )}
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedIds([]);
                setOpen(false);
                try { window.localStorage.removeItem(COMPARE_KEY); } catch { /* ignore */ }
              }}
              className="rounded-lg border border-navy/20 px-3 py-2 text-xs font-bold text-navy"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {items.slice(0, 12).map((v) => {
          const active = selectedIds.includes(v.id);
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => toggle(v)}
              aria-pressed={active}
              className={
                "rounded-full border px-3 py-1.5 text-xs font-bold transition-colors " +
                (active
                  ? "border-obsidian bg-obsidian text-volt"
                  : "border-navy/15 bg-ice text-navy hover:border-navy")
              }
            >
              {active ? "✓ " : "+ "}
              {v.name}
            </button>
          );
        })}
      </div>

      {open && selected.length > 0 && (
        <div className="mt-4 overflow-x-auto border-t border-navy/10 pt-4">
          <table className="w-full min-w-[480px] text-left text-xs">
            <thead>
              <tr className="border-b border-navy/10 text-slate-600">
                <th className="py-2 pr-3 font-bold">Venue</th>
                {selected.map((v) => (
                  <th key={v.id} className="py-2 pr-3 font-display text-sm font-bold text-navy">
                    <Link href={v.href} className="hover:underline">{v.name}</Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-navy/10">
              <tr>
                <td className="py-2 pr-3 font-bold text-slate-600">Type</td>
                {selected.map((v) => (
                  <td key={v.id} className="py-2 pr-3 font-bold">{v.kind}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-3 font-bold text-slate-600">Area</td>
                {selected.map((v) => (
                  <td key={v.id} className="py-2 pr-3">{v.area}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-3 font-bold text-slate-600">Sports</td>
                {selected.map((v) => (
                  <td key={v.id} className="py-2 pr-3">{v.sports}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-3 font-bold text-slate-600">Starting price</td>
                {selected.map((v) => (
                  <td key={v.id} className="py-2 pr-3 font-bold tabular-nums">{v.priceLabel}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
