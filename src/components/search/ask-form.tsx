"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { SearchResponse } from "../../lib/ai/search";
import { price } from "../../lib/availability/time";
import { BookingTime } from "../booking/frame";

const examples = {
  English: "Padel in Gulberg tomorrow for 60 minutes. Ali is free 6–8 pm and Sara 7–9 pm. Max PKR 3,000 total.",
  "Roman Urdu": "Kal Gulberg mein padel 60 minute ke liye. Ali shaam 6 se 8 aur Sara shaam 7 se 9 free hain. Kul budget 3000 rupay.",
};
const panel = "rounded-3xl border border-navy/10 bg-white p-5 sm:p-6";
const link = "text-sm font-bold underline underline-offset-4";

export default function AskForm() {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<SearchResponse | null>(null);

  const results = useRef<HTMLElement>(null);
  useEffect(() => {
    if (reply) results.current?.scrollIntoView({ block: "nearest" });
  }, [reply]);

  function edit(text: string) {
    setQuery(text);
    setReply(null);
  }

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !query.trim()) return;
    setBusy(true);
    setReply(null);
    try {
      const response = await fetch("/api/ai/search", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }), signal: AbortSignal.timeout(25000),
      });
      setReply(await response.json());
    } catch {
      setReply({ kind: "error", message: "We couldn’t reach PlaySlot. Check your connection and retry." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form onSubmit={search} className={panel}>
        <label className="text-lg font-bold tracking-tight" htmlFor="query">When can your team play?</label>
        <p id="hint" className="my-2 text-sm leading-relaxed text-slate-600">
          Include sport, area, date, everyone’s hours and duration (30, 60 or 90 min). Total budget is optional.
        </p>
        <textarea id="query" value={query} aria-describedby="hint privacy" required maxLength={1000}
          placeholder="Try an example below or write your own request…"
          disabled={busy} onChange={event => edit(event.target.value)}
          className="block w-full resize-y rounded-2xl border border-navy/25 bg-ice p-4 text-base" rows={4} />
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="basis-full text-slate-600 sm:basis-auto">Synthetic examples</span>
          {Object.entries(examples).map(([language, text]) => (
            <button type="button" key={language} onClick={() => edit(text)} disabled={busy}
              className="rounded-full border border-navy/15 px-3 py-2 font-bold hover:bg-ice">{language}</button>
          ))}
        </div>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p id="privacy" className="text-xs leading-relaxed text-slate-600">
            Gemini reads your message. Leave out private details.
          </p>
          <button disabled={busy || !query.trim()}
            className="shrink-0 rounded-full bg-lime px-6 py-3 font-bold hover:bg-[#a9d943] disabled:opacity-60">
            {busy ? "Searching…" : reply?.kind === "error" ? "Try again" : "Find slots"}
          </button>
        </div>
      </form>
      <section ref={results} aria-live="polite" aria-busy={busy} className="mt-5 space-y-3">
        {busy && <p className="text-center text-sm font-bold">Checking your team’s times and open courts…</p>}
        {reply && reply.kind !== "results" && (
          <div className={panel}>
            <p className="mb-2 font-bold">{reply.message}</p>
            {reply.kind === "clarify" && <p className="mb-3 text-sm">Edit your message above and search again.</p>}
            {reply.kind === "login" ? <Link href="/login?next=%2Fask" className={link}>Sign in</Link> :
              <Link href="/find" className={link}>Browse manually</Link>}
          </div>
        )}
        {reply?.kind === "results" && (!reply.cards.length ? (
          <div className={panel}>
            <h2 className="font-bold">No exact matches</h2>
            <p className="my-2 text-sm">No open court fits all your requirements on {reply.day}.</p>
            <Link className={link} href={"/find?date=" + reply.day}>Browse manually</Link>
          </div>
        ) : (
          <>
            <h2 className="text-xl font-bold tracking-tight">Exact matches ({reply.cards.length})</h2>
            {reply.cards.map(card => (
              <article key={card.href} className={panel}>
                <h3 className="break-words text-lg font-bold">{card.venue} · {card.area}</h3>
                <p className="mb-4 break-words text-sm text-slate-600">{card.court} · {card.sport}</p>
                <BookingTime start={card.start} minutes={card.minutes} />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  <p className="text-sm">Total <strong className="text-lg">{price(card.total)}</strong></p>
                  <Link href={card.href} prefetch={false} className="rounded-full bg-lime px-5 py-3 text-sm font-bold hover:bg-[#a9d943]">
                    Review request
                  </Link>
                </div>
              </article>
            ))}
          </>
        ))}
      </section>
    </>
  );
}
