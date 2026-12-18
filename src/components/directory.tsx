import Image from "next/image";
import { directions, rankDirectory, type DirectoryVenue } from "../lib/availability/proximity";

export function DirectoryCards({ venues, sport = "", area = "" }: { venues: DirectoryVenue[] | null; sport?: string; area?: string }) {
  const rows = venues && rankDirectory(venues, sport, area, null);
  return <section className="mt-8" aria-labelledby="directory-title">
    <h2 id="directory-title" className="text-2xl font-bold">Lahore venue directory {rows && "(" + rows.length + ")"}</h2>
    <p className="mb-4 mt-2 text-sm text-slate-600">Real locations from published venue and booking sites. These listings are not affiliated with PlaySlot; availability and rates are unverified. Contact the venue directly.</p>
    {!rows ? <p role="alert">Directory temporarily unavailable.</p> : !rows.length ? <p>No directory locations match the selected sport and area.</p> :
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(v => <li key={v.slug} className="overflow-hidden rounded-3xl border border-navy/10 bg-white">
          <div className="relative h-32">
            <Image src={v.sports.includes("Padel") ? "/padel.webp" : "/directory-hall.webp"} alt="Representative indoor sports facility, not this venue" fill sizes="(max-width: 640px) 100vw, 330px" className="object-cover" />
            <span className="absolute bottom-2 left-2 rounded-lg bg-navy/90 px-2 py-1 text-xs text-white">Representative image</span>
          </div>
          <div className="space-y-2 p-4">
            <p className="text-xs font-bold uppercase text-slate-600">Directory listing</p>
            <h3 className="break-words text-lg font-bold">{v.name}</h3>
            <p className="text-sm font-bold">{v.area} · {v.sports.join(", ")}</p>
            <p className="text-sm text-slate-600">{v.address}, Lahore</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-bold">
              <a href={directions(v)} target="_blank" rel="noopener noreferrer" className="underline">Directions</a>
              <a href={v.source_url} target="_blank" rel="noopener noreferrer" className="underline">Venue source</a>
            </div>
            <p className="text-xs text-slate-600">Checked {v.verified_on} · {v.latitude === null ? "Pin not verified" : "Published coordinates"}</p>
          </div>
        </li>)}
      </ul>}
  </section>;
}
