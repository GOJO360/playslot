import Link from "next/link";
import { useState } from "react";
import { localTime, type RecentSearch, type SearchResponse } from "../../lib/ai/search";
import { price, today } from "../../lib/availability/time";
import { BookingTime } from "../booking/frame";

export const panel = "rounded-3xl border border-navy/10 bg-white p-5 sm:p-6";
export const link = "text-sm font-bold underline underline-offset-4";
export const choice = "rounded-full border border-navy/20 px-4 py-2.5 text-sm font-bold hover:bg-ice";

function windowText(item: RecentSearch) {
  return localTime(item.start_minute) + "–" + localTime(item.end_minute) + " PKT";
}

export function editable(item: RecentSearch) {
  return item.sport + " in " + item.area + " on " + item.play_date + ", " + windowText(item) +
    " for " + item.duration_minutes + " minutes." +
    (item.max_total_pkr ? " Max " + price(item.max_total_pkr) + " total." : "");
}

const date = new Intl.DateTimeFormat("en-GB", {
  weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

function Criteria({ item }: { item: RecentSearch }) {
  return (
    <div className="min-w-0 space-y-1 break-words">
      <h3 className="font-bold"><span className="capitalize">{item.sport}</span> · {item.area}</h3>
      <p className="text-sm">{date.format(new Date(item.play_date))} · {windowText(item)}</p>
      <p className="text-sm text-slate-600">{item.duration_minutes} min · {item.max_total_pkr
        ? "Up to " + price(item.max_total_pkr) + " total" : "No price limit"}</p>
    </div>
  );
}

export function Recent({ items, open, edit }: {
  items: RecentSearch[] | null; open: (item: RecentSearch) => void; edit: (text: string) => void;
}) {
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const filtered = (items ?? []).filter(item => (item.sport + " " + item.area + " " + item.play_date).toLowerCase().includes(filter.trim().toLowerCase()));
  const last = Math.max(0, Math.ceil(filtered.length / 5) - 1);
  const activePage = Math.min(page, last);
  if (!items) return <p className={panel}>Recent searches are unavailable.</p>;
  if (!items.length) return null;
  return (
    <section className={panel} aria-label="Recent searches">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold tracking-tight">Recent searches</h2>
        <span className="rounded-full bg-ice px-3 py-1 text-xs font-bold">Only you</span>
      </div>
      <p className="mt-1 text-sm text-slate-600">Reopen to check current times and prices.</p>
      <label className="mt-3 block text-sm font-bold">Filter searches<input value={filter} onChange={e => {setFilter(e.target.value);setPage(0);}} placeholder="Sport, area or date" className="mt-1 block min-h-11 w-full rounded-xl border border-navy/20 bg-ice px-3 font-normal" /></label>
      {!filtered.length && <p className="mt-3 text-sm">No saved searches match this filter.</p>}
      <ul className="mt-3 divide-y divide-navy/10">
        {filtered.slice(activePage * 5, activePage * 5 + 5).map(item => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4 last:pb-0">
            <div className="min-w-0">
              <Criteria item={item} />
              <p className="mt-1 text-xs text-slate-600">{item.previous_area && "Alternative · "}
                {item.result_count} {item.result_count === 1 ? "match" : "matches"} last time
              </p>
            </div>
            {item.play_date < today()
              ? <button type="button" className={choice} onClick={() => edit(editable(item))}>Edit date</button>
              : <button type="button" className={choice} onClick={() => open(item)}>Reopen</button>}
          </li>
        ))}
      </ul>
      {last > 0 && <nav aria-label="Search history pages" className="mt-4 flex items-center justify-between gap-2 text-sm"><button className={choice} type="button" disabled={activePage === 0} onClick={() => setPage(activePage-1)}>Previous</button><span>Page {activePage+1} of {last+1}</span><button className={choice} type="button" disabled={activePage === last} onClick={() => setPage(activePage+1)}>Next</button></nav>}
    </section>
  );
}

export function Results({ reply, changeArea }: {
  reply: Extract<SearchResponse, { kind: "results" }>; changeArea: (area: string) => void;
}) {
  const { saved, cards, areas } = reply;
  return (
    <>
      <div className={panel}>
        {saved.previous_area && (
          <p className="mb-3 break-words rounded-xl bg-lime/30 px-3 py-2 text-sm font-bold">
            Only the area changed · {saved.previous_area} → {saved.area}
          </p>
        )}
        <h2 className="mb-3 text-xl font-bold tracking-tight">{cards.length
          ? (saved.previous_area ? "Alternative matches" : "Exact matches") + " (" + cards.length + ")"
          : "No exact matches"}</h2>
        <Criteria item={saved} />
        {!cards.length && (
          <div className="mt-4 space-y-3 border-t pt-4">
            {areas.length > 0 ? (
              <>
                <p className="text-sm">Choose another area. We’ll keep the same sport, date, shared hours, duration and budget.</p>
                <div className="flex flex-wrap gap-2">
                  {areas.map(area => <button key={area} type="button" onClick={() => changeArea(area)}
                    className={choice + " max-w-full break-words bg-lime"}>Try {area}</button>)}
                </div>
              </>
            ) : <p className="text-sm">No open court fits all your requirements.</p>}
            <Link className={link + " inline-block"} href={"/find?date=" + reply.day}>Browse manually</Link>
          </div>
        )}
      </div>
      {reply.cards.map(card => (
        <article key={card.href} className={panel}>
          <h3 className="break-words text-lg font-bold">{card.venue} · {card.area}</h3>
          <p className="mb-1 text-xs font-bold text-slate-600">Demo booking · distance unavailable</p>
          <p className="mb-4 break-words text-sm text-slate-600">{card.court} · {card.sport}</p>
          <BookingTime start={card.start} minutes={card.minutes} />
          <div className="mt-4 rounded-xl bg-ice p-4 text-sm leading-relaxed">
            <h4 className="font-bold">Why this fits</h4>
            <p>The court is open for all {card.minutes} minutes within your {windowText(saved)} window.
              {" "}{card.minutes / 30} × {price(card.total / (card.minutes / 30))} = {price(card.total)}
              {saved.max_total_pkr ? " within your " + price(saved.max_total_pkr) + " budget." : " total."}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="text-sm">Total <strong className="text-lg">{price(card.total)}</strong></p>
            <Link href={card.href} prefetch={false} className="rounded-full bg-lime px-5 py-3 text-sm font-bold hover:bg-[#a9d943]">
              Review request
            </Link>
          </div>
        </article>
      ))}
    </>
  );
}
