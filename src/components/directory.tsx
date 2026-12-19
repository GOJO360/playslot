"use client";

import { useState } from "react";
import { directions, rankDirectory, type DirectoryVenue, type Point } from "../lib/availability/proximity";

const sportTheme: Record<string, { bg: string; stroke: string; badge: string }> = {
  Padel: { bg: "bg-[#154580]", stroke: "#BCEB52", badge: "PADEL COURT" },
  Futsal: { bg: "bg-[#13564a]", stroke: "#BCEB52", badge: "FUTSAL ARENA" },
  "Indoor Cricket": { bg: "bg-[#0e5a54]", stroke: "#BCEB52", badge: "INDOOR TURF" },
  Badminton: { bg: "bg-[#4d3582]", stroke: "#BCEB52", badge: "BADMINTON" },
  "Table tennis": { bg: "bg-[#8d3822]", stroke: "#BCEB52", badge: "TABLE TENNIS" },
  Squash: { bg: "bg-[#92400e]", stroke: "#BCEB52", badge: "SQUASH COURT" },
  Basketball: { bg: "bg-[#1e3a8a]", stroke: "#BCEB52", badge: "INDOOR COURT" },
};

function SportCourtGraphic({ sport }: { sport: string }) {
  const theme = sportTheme[sport] ?? { bg: "bg-navy", stroke: "#BCEB52", badge: sport.toUpperCase() };
  return (
    <div className={`relative flex h-16 items-end justify-between overflow-hidden px-4 py-2.5 text-white ${theme.bg}`}>
      <svg
        viewBox="0 0 320 72"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {sport === "Indoor Cricket" ? (
          <>
            <rect x="70" y="10" width="180" height="52" fill="none" stroke="white" strokeWidth="1.5" />
            <line x1="100" y1="10" x2="100" y2="62" stroke={theme.stroke} strokeWidth="2" />
            <line x1="220" y1="10" x2="220" y2="62" stroke={theme.stroke} strokeWidth="2" />
            <circle cx="160" cy="36" r="24" fill="none" stroke="white" strokeWidth="1" strokeDasharray="4 4" />
          </>
        ) : sport === "Futsal" ? (
          <>
            <rect x="14" y="8" width="292" height="56" fill="none" stroke="white" strokeWidth="1.5" />
            <line x1="160" y1="8" x2="160" y2="64" stroke="white" strokeWidth="1.5" />
            <circle cx="160" cy="36" r="16" fill="none" stroke={theme.stroke} strokeWidth="2" />
            <path d="M14 20h28v32H14M306 20h-28v32h28" fill="none" stroke="white" strokeWidth="1.5" />
          </>
        ) : sport === "Badminton" ? (
          <>
            <rect x="24" y="10" width="272" height="52" fill="none" stroke="white" strokeWidth="1.5" />
            <line x1="160" y1="10" x2="160" y2="62" stroke={theme.stroke} strokeWidth="2.2" strokeDasharray="3 3" />
            <line x1="24" y1="36" x2="296" y2="36" stroke="white" strokeWidth="1" />
            <line x1="68" y1="10" x2="68" y2="62" stroke="white" strokeWidth="1" />
            <line x1="252" y1="10" x2="252" y2="62" stroke="white" strokeWidth="1" />
          </>
        ) : (
          <>
            <rect x="18" y="8" width="284" height="56" fill="none" stroke="white" strokeWidth="1.5" />
            <line x1="160" y1="8" x2="160" y2="64" stroke={theme.stroke} strokeWidth="2.2" />
            <line x1="88" y1="8" x2="88" y2="64" stroke="white" strokeWidth="1.2" />
            <line x1="232" y1="8" x2="232" y2="64" stroke="white" strokeWidth="1.2" />
            <line x1="88" y1="36" x2="232" y2="36" stroke="white" strokeWidth="1.2" />
          </>
        )}
      </svg>
      <span className="relative z-10 rounded-full bg-navy/55 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-lime backdrop-blur-sm">
        {theme.badge}
      </span>
      <span className="relative z-10 text-[10px] font-bold uppercase tracking-[0.14em] text-white/80">
        Directory
      </span>
    </div>
  );
}

export function DirectoryCards({
  venues,
  sport = "",
  area = "",
  query = "",
}: {
  venues: DirectoryVenue[] | null;
  sport?: string;
  area?: string;
  query?: string;
}) {
  const [point, setPoint] = useState<Point | null>(null);
  const [geo, setGeo] = useState<"idle" | "pending" | "granted" | "denied">("idle");

  function locate() {
    if (!navigator.geolocation) {
      setGeo("denied");
      return;
    }
    setGeo("pending");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPoint({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setGeo("granted");
      },
      () => {
        setPoint(null);
        setGeo("denied");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 },
    );
  }

  const normalizedQ = query.trim().toLowerCase();
  const filteredBase = venues
    ? venues.filter(
        (v) =>
          !normalizedQ ||
          v.name.toLowerCase().includes(normalizedQ) ||
          v.area.toLowerCase().includes(normalizedQ) ||
          v.address.toLowerCase().includes(normalizedQ) ||
          v.sports.some((s) => s.toLowerCase().includes(normalizedQ)),
      )
    : null;
  const rows = filteredBase && rankDirectory(filteredBase, sport, area, point);

  return (
    <section className="mt-12" aria-labelledby="directory-title">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-navy/10 pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Informational guide · Lahore</p>
          <h2 id="directory-title" className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Lahore venue directory {rows && <span className="text-slate-500">({rows.length})</span>}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Real indoor sports venues checked across Lahore. Contact venues directly to confirm live rates and schedules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={locate}
            disabled={geo === "pending"}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-navy/20 bg-white px-4 py-2 text-xs font-bold text-navy hover:border-navy disabled:opacity-60"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
            </svg>
            {geo === "pending" ? "Finding location…" : point ? "Refresh distance" : "Sort by nearest"}
          </button>
          {point && (
            <button
              type="button"
              onClick={() => {
                setPoint(null);
                setGeo("idle");
              }}
              className="text-xs font-bold underline underline-offset-4"
            >
              Clear location
            </button>
          )}
        </div>
      </div>

      {geo === "granted" && (
        <p role="status" className="mt-3 text-xs font-semibold text-slate-600">
          Sorted by approximate straight-line distance in your browser. Location is never sent to AI or saved.
        </p>
      )}
      {geo === "denied" && (
        <p role="status" className="mt-3 text-xs font-semibold text-amber-900">
          Location permission unavailable. Use the Lahore Area filter above to narrow results.
        </p>
      )}

      {!rows ? (
        <p role="alert" className="mt-5 rounded-2xl border border-navy/10 bg-white p-5 text-sm">
          Directory temporarily unavailable.
        </p>
      ) : !rows.length ? (
        <p className="mt-5 rounded-2xl border border-navy/10 bg-white p-5 text-sm text-slate-600">
          No directory locations match the current sport, area, or search keyword.
        </p>
      ) : (
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((v) => {
            const leadSport = v.sports[0] ?? "Padel";
            return (
              <li
                key={v.slug}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-navy/10 bg-white transition-colors hover:border-navy/40 motion-reduce:transition-none"
              >
                <div>
                  <SportCourtGraphic sport={leadSport} />
                  <div className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-ice px-2.5 py-1 text-[11px] font-bold text-slate-700">
                        {v.area}
                      </span>
                      {v.distance !== null && (
                        <span className="rounded-full bg-lime/50 px-2.5 py-1 text-[11px] font-bold text-navy tabular-nums">
                          ~{v.distance.toFixed(1)} km
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 break-words font-display text-lg font-bold leading-snug">{v.name}</h3>
                    <p className="mt-1.5 text-sm text-slate-600">{v.address}, Lahore</p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {v.sports.map((s) => (
                        <span key={s} className="rounded-lg border border-navy/10 bg-ice/70 px-2 py-0.5 text-xs font-semibold text-navy">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-navy/10 bg-ice/40 px-5 py-3 text-xs font-bold">
                  <span className="text-slate-500">Contact venue for rates</span>
                  <a
                    href={directions(v)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-navy underline underline-offset-4 hover:text-navy/70"
                  >
                    Directions ↗
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
