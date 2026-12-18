"use client";

import { useState } from "react";
import { anyArea, directions, distinct, rankDirectory, sports, type DirectoryVenue, type Point } from "../../lib/availability/proximity";
import type { RecentSearch } from "../../lib/ai/search";
import { panel } from "./summary";

export function NearbyDirectory({ venues, criteria }: { venues: DirectoryVenue[] | null; criteria?: RecentSearch }) {
  const [point, setPoint] = useState<Point | null>(null);
  const [geo, setGeo] = useState<"idle" | "pending" | "granted" | "denied">("idle");
  const [area, setArea] = useState("");
  const [sport, setSport] = useState("");
  function locate() {
    if (!navigator.geolocation) { setGeo("denied"); return; }
    setGeo("pending");
    navigator.geolocation.getCurrentPosition(
      position => { setPoint({ latitude: position.coords.latitude, longitude: position.coords.longitude }); setGeo("granted"); },
      () => { setPoint(null); setGeo("denied"); },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 },
    );
  }
  const chosenArea = criteria && !anyArea(criteria.area) ? criteria.area : area;
  const chosenSport = criteria?.sport || sport;
  const rows = rankDirectory(venues ?? [], chosenSport, chosenArea, point);
  const field = "mt-1 block min-h-11 w-full rounded-xl border border-navy/20 bg-ice px-3 text-base";
  return <section className={panel} aria-labelledby="nearby-title">
    <h2 id="nearby-title" className="text-xl font-bold">Closest to me</h2>
    <p className="my-2 text-sm text-slate-600">Find nearby real sports venues. Your location stays in this browser; it is not sent to AI or saved.</p>
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={locate} disabled={geo === "pending"} className="rounded-full bg-lime px-4 py-3 text-sm font-bold">{geo === "pending" ? "Finding location…" : "Use my location"}</button>
      {point && <button type="button" onClick={() => { setPoint(null); setGeo("idle"); }} className="text-sm font-bold underline">Clear location</button>}
    </div>
    <p aria-live="polite" className="mt-2 text-sm">{geo === "denied" ? "Location unavailable or denied. Choose an area instead." : geo === "granted" ? "Sorted by approximate straight-line distance, not driving distance." : "Or choose an area below."}</p>
    <div className="my-4 grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-bold">Sport<select disabled={!!criteria} className={field} value={chosenSport} onChange={e => setSport(e.target.value)}>
        <option value="">All sports</option>{distinct([...sports, ...(chosenSport ? [chosenSport] : [])]).map(s => <option key={s}>{s}</option>)}
      </select></label>
      <label className="text-sm font-bold">Area<select disabled={!!criteria && !anyArea(criteria.area)} className={field} value={chosenArea} onChange={e => setArea(e.target.value)}>
        <option value="">All Lahore areas</option>{distinct([...(venues ?? []).map(v => v.area), ...(chosenArea ? [chosenArea] : [])]).map(a => <option key={a}>{a}</option>)}
      </select></label>
    </div>
    <p className="text-xs text-slate-600">Directory only. Live times, team-window fit and prices are not confirmed at these real venues. The demo booking results above still honor all requested constraints.</p>
    {!venues ? <p role="alert" className="mt-3">Directory temporarily unavailable.</p> : (!point && !chosenArea && !chosenSport) ?
      <p className="mt-3 text-sm">Choose a sport, area or location to see nearby venues.</p> :
      !rows.length ? <p className="mt-3 text-sm">No directory venues for this sport and area.</p> :
        <ul className="mt-3 divide-y">{rows.slice(0, 8).map(v =>
          <li key={v.slug} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div className="min-w-0"><h3 className="break-words font-bold">{v.name}</h3><p className="text-sm text-slate-600">{v.area} · {v.sports.join(", ")}</p>
              <p className="mt-1 text-xs">{v.distance !== null ? "Approx. " + v.distance.toFixed(1) + " km" : point ? "Distance unavailable (no verified coordinates)" : "Area match"}</p></div>
            <a href={directions(v)} target="_blank" rel="noopener noreferrer" className="text-sm font-bold underline">Directions</a>
          </li>)}</ul>}
  </section>;
}
