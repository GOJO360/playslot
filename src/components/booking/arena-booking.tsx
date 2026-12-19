"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import type { Listing } from "../../lib/availability/browse";
import { price } from "../../lib/availability/time";
import { durations, requestUrl } from "../../lib/bookings/links";
import {
  buildDateStrip,
  buildTimelineAxis,
  formatClock12,
  groupSlotsByPeriod,
  intervalDetails,
  isSlotValidForDuration,
  isTickInSelectedInterval,
  totalPricePkr,
} from "../../lib/bookings/arena";

function ArenaHeaderGraphic({ sport }: { sport: string }) {
  const s = sport.toLowerCase();
  return (
    <svg
      viewBox="0 0 600 220"
      className="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-auto opacity-15"
      aria-hidden="true"
    >
      {s.includes("cricket") ? (
        <>
          <rect x="110" y="22" width="430" height="176" rx="10" fill="none" stroke="white" strokeWidth="2" />
          <rect x="210" y="68" width="230" height="84" fill="none" stroke="#BCEB52" strokeWidth="2" />
          <line x1="245" y1="68" x2="245" y2="152" stroke="#BCEB52" strokeWidth="2.5" />
          <line x1="405" y1="68" x2="405" y2="152" stroke="#BCEB52" strokeWidth="2.5" />
          <circle cx="325" cy="110" r="64" fill="none" stroke="white" strokeWidth="1.5" strokeDasharray="6 6" />
        </>
      ) : s.includes("futsal") ? (
        <>
          <rect x="65" y="18" width="490" height="184" fill="none" stroke="white" strokeWidth="2" />
          <line x1="310" y1="18" x2="310" y2="202" stroke="white" strokeWidth="2" />
          <circle cx="310" cy="110" r="42" fill="none" stroke="#BCEB52" strokeWidth="2.5" />
          <path d="M65 56h72v108H65M555 56h-72v108h72" fill="none" stroke="white" strokeWidth="2" />
          <circle cx="310" cy="110" r="4" fill="#BCEB52" />
        </>
      ) : s.includes("badminton") ? (
        <>
          <rect x="75" y="20" width="470" height="180" fill="none" stroke="white" strokeWidth="2" />
          <line x1="310" y1="20" x2="310" y2="200" stroke="#BCEB52" strokeWidth="3" strokeDasharray="6 4" />
          <line x1="75" y1="42" x2="545" y2="42" stroke="white" strokeWidth="1.2" />
          <line x1="75" y1="178" x2="545" y2="178" stroke="white" strokeWidth="1.2" />
          <line x1="230" y1="20" x2="230" y2="200" stroke="white" strokeWidth="1.5" />
          <line x1="390" y1="20" x2="390" y2="200" stroke="white" strokeWidth="1.5" />
          <line x1="75" y1="110" x2="230" y2="110" stroke="white" strokeWidth="1.2" />
          <line x1="390" y1="110" x2="545" y2="110" stroke="white" strokeWidth="1.2" />
        </>
      ) : s.includes("table") ? (
        <>
          <rect x="120" y="34" width="380" height="152" rx="6" fill="none" stroke="white" strokeWidth="2.2" />
          <line x1="310" y1="24" x2="310" y2="196" stroke="#BCEB52" strokeWidth="3" />
          <line x1="120" y1="110" x2="500" y2="110" stroke="white" strokeWidth="1.5" />
        </>
      ) : (
        <>
          <rect x="60" y="18" width="510" height="184" fill="none" stroke="white" strokeWidth="2" />
          <line x1="315" y1="18" x2="315" y2="202" stroke="#BCEB52" strokeWidth="3" />
          <line x1="180" y1="18" x2="180" y2="202" stroke="white" strokeWidth="1.5" />
          <line x1="450" y1="18" x2="450" y2="202" stroke="white" strokeWidth="1.5" />
          <line x1="180" y1="110" x2="450" y2="110" stroke="white" strokeWidth="1.5" />
          <circle cx="315" cy="110" r="34" fill="none" stroke="#BCEB52" strokeWidth="1.5" strokeDasharray="5 5" />
        </>
      )}
    </svg>
  );
}

type Props = {
  venueName: string;
  area: string;
  courts: Listing[];
  date: string;
  todayStr: string;
  backHref: string;
  dateBaseHref: string;
};

export default function ArenaBooking({
  venueName,
  area,
  courts,
  date,
  todayStr,
  backHref,
  dateBaseHref,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const stripRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  const [duration, setDuration] = useState<number>(() => {
    const firstCourt = courts[0];
    if (!firstCourt?.starts.length) return 60;
    return firstCourt.starts.some((s) => s.max_minutes >= 60) ? 60 : 30;
  });
  const [selectedCourtName, setSelectedCourtName] = useState<string>(courts[0]?.court_name ?? "");
  const [selectedSlotRef, setSelectedSlotRef] = useState<string | null>(() => {
    const firstCourt = courts[0];
    const match = firstCourt?.starts.find((s) => s.max_minutes >= 60) ?? firstCourt?.starts[0];
    return match?.slot_ref ?? null;
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const dateStrip = useMemo(() => buildDateStrip(todayStr, date, 14), [todayStr, date]);
  const isMultiCourt = courts.length > 1;
  const activeCourt = courts.find((c) => c.court_name === selectedCourtName) ?? courts[0];

  const selectedSlot = useMemo(() => {
    for (const c of courts) {
      const s = c.starts.find((x) => x.slot_ref === selectedSlotRef);
      if (s) return { court: c, slot: s };
    }
    return null;
  }, [courts, selectedSlotRef]);

  const validSelection =
    selectedSlot && isSlotValidForDuration(selectedSlot.slot, duration) ? selectedSlot : null;

  const sportsList = useMemo(() => Array.from(new Set(courts.map((c) => c.sport))), [courts]);
  const minRate = useMemo(
    () => (courts.length ? Math.min(...courts.map((c) => c.price_pkr)) : 0),
    [courts],
  );
  const timelineTicks = useMemo(() => buildTimelineAxis(courts), [courts]);

  const durationCounts = useMemo(() => {
    const map: Record<number, number> = {};
    for (const d of durations) {
      map[d] = courts.reduce(
        (sum, c) => sum + c.starts.filter((s) => s.max_minutes >= d).length,
        0,
      );
    }
    return map;
  }, [courts]);

  function navigateDate(nextDate: string) {
    if (!nextDate || nextDate === date) return;
    setStatusMessage(null);
    const sep = dateBaseHref.includes("?") ? "&" : "?";
    startTransition(() => {
      router.push(`${dateBaseHref}${sep}date=${encodeURIComponent(nextDate)}`, { scroll: false });
    });
  }

  function handleDurationChange(nextDuration: number) {
    setDuration(nextDuration);
    if (selectedSlot && !isSlotValidForDuration(selectedSlot.slot, nextDuration)) {
      const replacement = selectedSlot.court.starts.find((s) => s.max_minutes >= nextDuration);
      if (replacement) {
        setSelectedSlotRef(replacement.slot_ref);
        setStatusMessage(
          `Updated to ${formatClock12(replacement.starts_at)} PKT — the previous slot didn't have ${nextDuration} consecutive open minutes.`,
        );
      } else {
        setSelectedSlotRef(null);
        setStatusMessage(`No ${nextDuration}-minute consecutive interval is open on ${selectedSlot.court.court_name}.`);
      }
    } else {
      setStatusMessage(null);
    }
  }

  function selectSlot(courtName: string, slotRef: string) {
    setSelectedCourtName(courtName);
    setSelectedSlotRef(slotRef);
    setStatusMessage(null);
  }

  function scrollStrip(dir: -1 | 1) {
    stripRef.current?.scrollBy({ left: dir * 260, behavior: "smooth" });
  }

  function scrollTimeline(dir: -1 | 1) {
    timelineRef.current?.scrollBy({ left: dir * 280, behavior: "smooth" });
  }

  const activeGroups = useMemo(
    () => (activeCourt ? groupSlotsByPeriod(activeCourt.starts) : []),
    [activeCourt],
  );

  const summaryInterval = validSelection
    ? intervalDetails(validSelection.slot.starts_at, duration)
    : null;
  const summaryTotal = validSelection
    ? totalPricePkr(validSelection.court.price_pkr, duration)
    : null;
  const checkoutHref = validSelection
    ? requestUrl(date, validSelection.slot.slot_ref, duration)
    : null;

  return (
    <div className="space-y-4 pb-24 sm:space-y-6 md:pb-8">
      {/* 1. PREMIUM ARENA VENUE HEADER (compact on mobile, editorial on desktop) */}
      <section className="relative isolate overflow-hidden rounded-[24px] bg-navy p-4 text-white sm:rounded-[28px] sm:p-7">
        <ArenaHeaderGraphic sport={courts[0]?.sport ?? "Padel"} />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={backHref}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-white hover:bg-white/20"
          >
            ← All venues
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lime/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-lime sm:px-3 sm:text-[11px]">
            <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
            Demo live slots · Approval required
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-3 sm:mt-5 sm:gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-lime sm:text-xs">
              {area} · {sportsList.join(" · ")}
            </p>
            <h1 className="mt-1 break-words font-display text-2xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
              {venueName}
            </h1>
            <p className="mt-2 hidden text-sm leading-relaxed text-slate-200 sm:block">
              Select your date, session length, and court interval below. Prices update live in PKR and are confirmed by the venue manager.
            </p>
          </div>
          {courts.length > 0 && (
            <div className="flex w-full items-center justify-between rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2 text-left backdrop-blur-sm sm:block sm:w-auto sm:px-4 sm:py-3 sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                From <span className="sm:hidden">· {courts.length} {courts.length === 1 ? "court" : "courts"}</span>
              </p>
              <p className="font-display text-lg font-bold tabular-nums text-lime sm:mt-0.5 sm:text-xl">
                {price(minRate)} <span className="text-xs font-semibold text-white">/ 30 min</span>
              </p>
              <p className="hidden text-[11px] text-slate-300 sm:block">
                {courts.length} {courts.length === 1 ? "court" : "courts"} open · Asia/Karachi (PKT)
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 2. INTERACTIVE HORIZONTAL DATE STRIP + DURATION BAR */}
      <section className="rounded-3xl border border-navy/10 bg-white p-4 sm:p-6" aria-label="Date and duration selection">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Step 1 · Select date</p>
            <h2 className="font-display text-lg font-bold text-navy sm:text-xl">
              {dateStrip.find((d) => d.isSelected)
                ? `${dateStrip.find((d) => d.isSelected)!.weekday}, ${dateStrip.find((d) => d.isSelected)!.dayNum} ${dateStrip.find((d) => d.isSelected)!.month}`
                : date}{" "}
              <span className="text-sm font-normal text-slate-500">· PKT</span>
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollStrip(-1)}
              aria-label="Scroll earlier dates"
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-navy/15 bg-ice text-sm font-bold text-navy hover:border-navy sm:inline-flex"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => scrollStrip(1)}
              aria-label="Scroll later dates"
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-navy/15 bg-ice text-sm font-bold text-navy hover:border-navy sm:inline-flex"
            >
              ›
            </button>
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-navy/15 bg-ice px-3 py-1.5 text-xs font-bold text-navy hover:border-navy">
              <span>Calendar</span>
              <input
                type="date"
                aria-label="Choose custom booking date"
                min={todayStr}
                value={date}
                onChange={(e) => navigateDate(e.target.value)}
                className="w-[106px] cursor-pointer bg-transparent text-xs font-bold text-navy tabular-nums focus:outline-none"
              />
            </label>
          </div>
        </div>

        <div
          ref={stripRef}
          role="tablist"
          aria-label="Available booking dates"
          className="mt-4 flex gap-2 overflow-x-auto pb-1.5"
        >
          {dateStrip.map((item) => (
            <button
              key={item.day}
              type="button"
              role="tab"
              aria-selected={item.isSelected}
              disabled={isPending}
              onClick={() => navigateDate(item.day)}
              className={
                "flex min-w-[68px] shrink-0 flex-col items-center rounded-2xl border px-3 py-2.5 text-center transition-colors duration-150 motion-reduce:transition-none " +
                (item.isSelected
                  ? "border-navy bg-navy text-white shadow-sm"
                  : "border-navy/10 bg-ice/70 text-navy hover:border-navy/40 hover:bg-white")
              }
            >
              <span className={"text-[11px] font-bold uppercase " + (item.isSelected ? "text-lime" : "text-slate-500")}>
                {item.isToday ? "Today" : item.weekday}
              </span>
              <span className="mt-0.5 font-display text-lg font-bold tabular-nums">{item.dayNum}</span>
              <span className={"text-[11px] font-semibold " + (item.isSelected ? "text-slate-200" : "text-slate-500")}>
                {item.month}
              </span>
            </button>
          ))}
        </div>

        {/* Duration selector */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-navy/10 pt-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Step 2 · Session duration</p>
            <p className="text-xs text-slate-600">Only consecutive open court blocks matching your duration can be selected.</p>
          </div>
          <div className="inline-flex rounded-full border border-navy/15 bg-ice p-1" role="radiogroup" aria-label="Booking duration">
            {durations.map((d) => {
              const active = duration === d;
              const count = durationCounts[d] ?? 0;
              return (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleDurationChange(d)}
                  className={
                    "inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors duration-150 motion-reduce:transition-none " +
                    (active ? "bg-navy text-lime shadow-sm" : "text-navy hover:bg-white")
                  }
                >
                  <span>{d} min</span>
                  <span
                    className={
                      "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums " +
                      (active ? "bg-white/15 text-white" : "bg-navy/10 text-slate-600")
                    }
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {isPending && (
          <div role="status" className="mt-4 flex items-center gap-2.5 rounded-2xl bg-ice px-4 py-3 text-xs font-bold text-navy">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-lime ring-4 ring-lime/30 motion-reduce:animate-none" />
            Refreshing live court availability for {date}…
          </div>
        )}
        {statusMessage && (
          <p role="status" className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-950">
            {statusMessage}
          </p>
        )}
      </section>

      {/* 3. MAIN WORKSPACE: TIMELINE / SLOT PICKER + STICKY SUMMARY */}
      {!courts.length ? (
        <section className="rounded-3xl border border-navy/10 bg-white p-6 text-center sm:p-10">
          <h2 className="font-display text-xl font-bold text-navy">No open slots on this date</h2>
          <p className="mt-2 text-sm text-slate-600">
            All published demo slots for {venueName} on {date} are reserved, blocked, or in the past. Try another date in the strip above.
          </p>
        </section>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-12">
          {/* LEFT 8/9 COLS: DESKTOP TIMELINE OR SINGLE-COURT GRID + MOBILE SMART PICKER */}
          <div className="min-w-0 space-y-5 lg:col-span-8 xl:col-span-9">
            {/* DESKTOP INTERACTIVE COURT TIMELINE (MULTI-COURT) */}
            {isMultiCourt && (
              <section className="hidden rounded-3xl border border-navy/10 bg-white p-5 sm:p-6 md:block" aria-label="Interactive court availability timeline">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                      Step 3 · Court timeline ({duration} min interval)
                    </p>
                    <h2 className="font-display text-xl font-bold text-navy">Choose a court &amp; start time</h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-3 w-3 rounded border border-navy/25 bg-white" /> Open
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-3 w-3 rounded bg-lime ring-1 ring-navy/30" /> Selected ({duration}m)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-3 w-3 rounded bg-slate-200" /> Unavailable
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => scrollTimeline(-1)}
                        aria-label="Scroll timeline to earlier times"
                        className="inline-flex h-8 items-center rounded-full border border-navy/15 bg-ice px-2.5 text-xs font-bold text-navy hover:border-navy"
                      >
                        ‹ Earlier
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollTimeline(1)}
                        aria-label="Scroll timeline to later times"
                        className="inline-flex h-8 items-center rounded-full border border-navy/15 bg-ice px-2.5 text-xs font-bold text-navy hover:border-navy"
                      >
                        Later ›
                      </button>
                    </div>
                  </div>
                </div>

                <div className="relative mt-4">
                  <div ref={timelineRef} className="overflow-x-auto pb-2">
                    <div className="inline-block min-w-full align-middle">
                      <table className="w-full border-separate border-spacing-1">
                        <thead>
                          <tr>
                            <th className="sticky left-0 z-10 min-w-[144px] bg-white py-2 pr-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500">
                              Court
                            </th>
                            {timelineTicks.map((tick) => (
                              <th
                                key={tick.ms}
                                className="min-w-[82px] py-2 text-center text-[11px] font-bold tabular-nums text-slate-600"
                              >
                                {tick.label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                      <tbody>
                        {courts.map((court) => {
                          const byMs = new Map(
                            court.starts.map((s) => [new Date(s.starts_at).getTime(), s]),
                          );
                          const isSelectedCourt = validSelection?.court.court_name === court.court_name;
                          return (
                            <tr key={court.court_name}>
                              <th className="sticky left-0 z-10 rounded-xl bg-ice px-3 py-2.5 text-left align-middle">
                                <span className="block text-sm font-bold text-navy">{court.court_name}</span>
                                <span className="block text-[11px] font-semibold text-slate-600 tabular-nums">
                                  {court.sport} · {price(court.price_pkr)}/30m
                                </span>
                              </th>
                              {timelineTicks.map((tick) => {
                                const slot = byMs.get(tick.ms);
                                const canPick = isSlotValidForDuration(slot, duration);
                                const inInterval =
                                  isSelectedCourt &&
                                  isTickInSelectedInterval(
                                    tick.ms,
                                    validSelection?.slot.starts_at ?? null,
                                    duration,
                                  );
                                const isStart = validSelection?.slot.slot_ref === slot?.slot_ref;

                                if (!slot) {
                                  return (
                                    <td key={tick.ms} className="p-0">
                                      <div
                                        aria-label={`${court.court_name} at ${tick.label}, unavailable`}
                                        className="flex h-12 items-center justify-center rounded-xl bg-slate-100 text-[11px] font-semibold text-slate-400"
                                      >
                                        —
                                      </div>
                                    </td>
                                  );
                                }

                                return (
                                  <td key={tick.ms} className="p-0">
                                    <button
                                      type="button"
                                      disabled={!canPick}
                                      onClick={() => selectSlot(court.court_name, slot.slot_ref)}
                                      aria-pressed={isStart}
                                      aria-label={
                                        canPick
                                          ? `${court.court_name} at ${tick.label}, ${duration} min, ${price(totalPricePkr(court.price_pkr, duration))}`
                                          : `${court.court_name} at ${tick.label}, not enough consecutive time for ${duration} min`
                                      }
                                      className={
                                        "flex h-12 w-full flex-col items-center justify-center rounded-xl border text-xs font-bold tabular-nums transition-colors duration-150 motion-reduce:transition-none " +
                                        (inInterval
                                          ? "border-navy bg-lime text-navy shadow-sm"
                                          : canPick
                                            ? "border-navy/15 bg-white text-navy hover:border-navy hover:bg-lime/30"
                                            : "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400")
                                      }
                                    >
                                      <span>{isStart ? tick.label : inInterval ? "Included" : tick.label}</span>
                                      <span className="text-[10px] font-semibold opacity-80">
                                        {inInterval
                                          ? isStart
                                            ? `${duration}m`
                                            : "✓"
                                          : canPick
                                            ? price(totalPricePkr(court.price_pkr, duration))
                                            : `Max ${slot.max_minutes}m`}
                                      </span>
                                    </button>
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                      </table>
                    </div>
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white to-transparent"
                  />
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  Scroll horizontally or use Earlier / Later to see all operating hours. Pending player requests do not lock a court until approved.
                </p>
              </section>
            )}

            {/* SINGLE-COURT DESKTOP & ALL MOBILE SMART SLOT PICKER */}
            <section
              className={"rounded-3xl border border-navy/10 bg-white p-5 sm:p-6 " + (isMultiCourt ? "md:hidden" : "")}
              aria-label="Smart time slot picker"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                    Step 3 · Choose start time ({duration} min)
                  </p>
                  <h2 className="font-display text-xl font-bold text-navy">
                    {activeCourt?.court_name}
                  </h2>
                </div>
                {activeCourt && (
                  <span className="rounded-full bg-ice px-3 py-1 text-xs font-bold text-navy tabular-nums">
                    {price(totalPricePkr(activeCourt.price_pkr, duration))} / {duration} min
                  </span>
                )}
              </div>

              {isMultiCourt && (
                <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Select court">
                  {courts.map((c) => {
                    const active = c.court_name === activeCourt?.court_name;
                    return (
                      <button
                        key={c.court_name}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setSelectedCourtName(c.court_name);
                          const firstValid = c.starts.find((s) => s.max_minutes >= duration);
                          setSelectedSlotRef(firstValid?.slot_ref ?? null);
                        }}
                        className={
                          "min-h-10 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors " +
                          (active
                            ? "border-navy bg-navy text-lime"
                            : "border-navy/15 bg-ice text-navy hover:border-navy")
                        }
                      >
                        {c.court_name} · {c.sport}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="mt-5 space-y-5">
                {activeGroups.map(({ period, slots }) => (
                  <div key={period}>
                    <div className="mb-2.5 flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">{period}</h3>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {slots.filter((s) => s.max_minutes >= duration).length} open for {duration} min
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                      {slots.map((s) => {
                        const canPick = isSlotValidForDuration(s, duration);
                        const isSelected = validSelection?.slot.slot_ref === s.slot_ref;
                        const slotTotal = activeCourt ? totalPricePkr(activeCourt.price_pkr, duration) : 0;
                        return (
                          <button
                            key={s.slot_ref}
                            type="button"
                            disabled={!canPick}
                            aria-pressed={isSelected}
                            aria-label={`${activeCourt?.court_name} at ${formatClock12(s.starts_at)}, ${duration} min, ${price(slotTotal)}`}
                            onClick={() => activeCourt && selectSlot(activeCourt.court_name, s.slot_ref)}
                            className={
                              "flex min-h-14 flex-col items-center justify-center rounded-2xl border px-3 py-2 text-center transition-colors duration-150 motion-reduce:transition-none " +
                              (isSelected
                                ? "border-navy bg-lime text-navy shadow-sm ring-2 ring-navy/20"
                                : canPick
                                  ? "border-navy/15 bg-ice/60 text-navy hover:border-navy hover:bg-lime/25"
                                  : "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400")
                            }
                          >
                            <span className="font-display text-sm font-bold tabular-nums sm:text-base">{formatClock12(s.starts_at)}</span>
                            <span className="text-[11px] font-semibold tabular-nums opacity-85">
                              {canPick ? price(slotTotal) : `Max ${s.max_minutes}m`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-5 border-t border-navy/10 pt-3 text-xs text-slate-500">
                Pending requests stay open to other players until approved by the venue manager.
              </p>
            </section>
          </div>

          {/* RIGHT 3/4 COLS: DESKTOP STICKY INTELLIGENT BOOKING SUMMARY */}
          <aside className="hidden lg:sticky lg:top-6 lg:col-span-4 lg:block xl:col-span-3" aria-label="Booking summary">
            <div className="overflow-hidden rounded-3xl border border-navy/15 bg-white shadow-sm">
              <div className="bg-navy px-6 py-5 text-white">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-lime">Booking summary</p>
                <h2 className="mt-1 font-display text-xl font-bold">{venueName}</h2>
                <p className="text-xs text-slate-300">{area} · Demo booking</p>
              </div>

              {validSelection && summaryInterval && summaryTotal !== null && checkoutHref ? (
                <div className="space-y-4 p-6">
                  <dl className="space-y-2.5 text-sm">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Court &amp; sport</dt>
                      <dd className="text-right font-bold text-navy">
                        {validSelection.court.court_name} · {validSelection.court.sport}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Date</dt>
                      <dd className="text-right font-bold text-navy">{summaryInterval.dateLabel}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Time (PKT)</dt>
                      <dd className="text-right font-bold tabular-nums text-navy">
                        {summaryInterval.startLabel} – {summaryInterval.endLabel}
                        {summaryInterval.crossesMidnight && " (+1d)"}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Duration</dt>
                      <dd className="text-right font-bold text-navy">{duration} minutes</dd>
                    </div>
                  </dl>

                  <div className="space-y-1.5 border-t border-navy/10 pt-4 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <span>
                        {duration / 30} × {price(validSelection.court.price_pkr)} / 30 min
                      </span>
                      <span className="font-semibold tabular-nums">{price(summaryTotal)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Platform booking fee</span>
                      <span className="font-semibold">PKR 0</span>
                    </div>
                    <div className="flex items-baseline justify-between border-t border-navy/10 pt-3">
                      <span className="font-bold text-navy">Estimated total</span>
                      <strong className="font-display text-2xl font-bold tabular-nums text-navy">
                        {price(summaryTotal)}
                      </strong>
                    </div>
                  </div>

                  <p className="rounded-2xl bg-ice px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                    <strong className="text-navy">Manager approval required:</strong> Submitting sends a booking request. Your slot is confirmed only after the venue approves it.
                  </p>

                  <Link
                    href={checkoutHref}
                    prefetch={false}
                    className="flex min-h-12 w-full items-center justify-center rounded-full bg-lime px-5 py-3 text-sm font-bold text-navy hover:bg-[#a9d943] motion-reduce:transition-none"
                  >
                    Continue to booking →
                  </Link>
                </div>
              ) : (
                <div className="p-6 text-sm text-slate-600">
                  <p className="font-bold text-navy">Select a time slot</p>
                  <p className="mt-1">
                    Pick any open {duration}-minute interval on the left to review your itemized PKR total and continue.
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* 4. MOBILE COMPACT STICKY BOOKING BAR (positioned cleanly ABOVE fixed MobileNav) */}
      {validSelection && summaryInterval && summaryTotal !== null && checkoutHref && (
        <div
          role="region"
          aria-label="Selected booking summary"
          className="fixed inset-x-3 bottom-[72px] z-30 rounded-2xl border border-navy/20 bg-navy p-3.5 text-white shadow-xl lg:hidden"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-lime">
                {validSelection.court.court_name} · {duration} min
              </p>
              <p className="text-sm font-bold tabular-nums">
                {summaryInterval.startLabel}–{summaryInterval.endLabel} PKT · {price(summaryTotal)}
              </p>
            </div>
            <Link
              href={checkoutHref}
              prefetch={false}
              className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-lime px-4 py-2 text-xs font-bold text-navy hover:bg-[#a9d943]"
            >
              Continue →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
