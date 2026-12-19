import { translator, type Language } from "../../lib/ai/language";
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

export function Results({ reply, changeArea, language }: {
  language: Language;
  reply: Extract<SearchResponse, { kind: "results" }>; changeArea: (area: string) => void;
}) {
  const { saved, cards, areas } = reply;
  const t = translator(language);
  return (
    <>
      <div className={panel}>
        {saved.previous_area && (
          <p className="mb-3 break-words rounded-xl bg-lime/30 px-3 py-2 text-sm font-bold">
            Only the area changed · {saved.previous_area} → {saved.area}
          </p>
        )}
        <h2 className="mb-3 text-xl font-bold tracking-tight">{cards.length
          ? (saved.previous_area ? t("Alternative matches","Doosray ilaqay mein","دوسرے علاقے میں") : t("Exact matches","Munasib auqaat","موزوں اوقات")) + " (" + cards.length + ")"
          : t("No exact matches","Koi waqt nahi mila","کوئی موزوں وقت نہیں ملا")}</h2>
        <Criteria item={saved} />
        {!cards.length && (
          <div className="mt-4 space-y-3 border-t pt-4">
            {areas.length > 0 ? (
              <>
                <p className="text-sm">{t("Choose another area. All other filters stay the same.","Doosra ilaqa chunein. Baqi sharaait wahi rahengi.","دوسرا علاقہ منتخب کریں۔ باقی شرائط وہی رہیں گی۔")}</p>
                <div className="flex flex-wrap gap-2">
                  {areas.map(area => <button key={area} type="button" onClick={() => changeArea(area)}
                    className={choice + " max-w-full break-words bg-lime"}>Try {area}</button>)}
                </div>
              </>
            ) : <p className="text-sm">{t("No open court fits all your requirements.","In sharaait mein koi court nahi mila.","ان شرائط کے مطابق کوئی کورٹ دستیاب نہیں ہے۔")}</p>}
            <Link className={link + " inline-block"} href={"/find?date=" + reply.day}>{t("Browse manually","Khud dhoondhein","خود تلاش کریں")}</Link>
          </div>
        )}
      </div>
      {reply.cards.map(card => (
        <article key={card.href} className={panel + " shadow-sm"}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-lime/45 px-3 py-1 text-xs font-bold text-navy">{card.sport}</span>
            <span className="text-xs font-semibold text-slate-600">Instant Booking · Pay at venue (Demo)</span>
          </div>
          <h3 className="mt-2.5 break-words font-display text-xl font-bold text-navy">{card.venue} · {card.area}</h3>
          <p className="mb-4 break-words text-sm font-semibold text-slate-600">{card.court}</p>
          <BookingTime start={card.start} minutes={card.minutes} />
          <div className="mt-4 rounded-2xl border border-navy/10 bg-ice/80 p-4 text-sm leading-relaxed">
            <h4 className="font-bold text-navy">{t("Why this fits","Yeh waqt kyun theek hai?","یہ وقت کیوں مناسب ہے؟")}</h4>
            <p className="mt-1 text-slate-700">{t("This court is open for "+card.minutes+" minutes within "+windowText(saved)+".","Court "+windowText(saved)+" ke andar "+card.minutes+" minute ke liye khula hai.","کورٹ "+windowText(saved)+" کے دوران "+card.minutes+" منٹ کے لیے دستیاب ہے۔")} <bdi className="font-semibold tabular-nums">{card.minutes / 30} × {price(card.total / (card.minutes / 30))} = {price(card.total)}</bdi>
            {saved.max_total_pkr && t(" within your budget of "," aap ke budget mein "," آپ کے بجٹ کے اندر ")}{saved.max_total_pkr && price(saved.max_total_pkr)}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-navy/10 pt-4">
            <p className="text-sm text-slate-600">Estimated total <strong className="ml-1 font-display text-xl tabular-nums text-navy">{price(card.total)}</strong></p>
            <Link href={card.href} prefetch={false} className="inline-flex min-h-11 items-center rounded-lg bg-volt px-5 py-2.5 text-sm font-extrabold text-obsidian hover:bg-volt/90">
              {t("Review & confirm →","Tasdeeq karein →","تصدیق کریں ←")}
            </Link>
          </div>
        </article>
      ))}
    </>
  );
}
