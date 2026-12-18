"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { distinctRecent, type RecentSearch, type SearchResponse } from "../../lib/ai/search";
import { Recent, Results, editable, link, panel } from "./summary";
import { NearbyDirectory } from "./nearby";
import type { DirectoryVenue } from "../../lib/availability/proximity";

const examples = {
  English: "Padel in Gulberg tomorrow for 60 minutes. Ali is free 6–8 pm and Sara 7–9 pm. Max PKR 3,000 total.",
  "Roman Urdu": "Kal Gulberg mein padel 60 minute ke liye. Ali shaam 6 se 8 aur Sara shaam 7 se 9 free hain. Kul budget 3000 rupay.",
};

type Command = { query: string; continuation?: string } | { searchId: string; area?: string };

export default function AskForm({ initialHistory, romanFirst, venues }: { initialHistory: RecentSearch[] | null; romanFirst: boolean; venues: DirectoryVenue[] | null }) {
  const options = Object.entries(examples);
  if (romanFirst) options.reverse();
  const [history, setHistory] = useState(initialHistory);
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<SearchResponse | null>(null);
  const [problem, setProblem] = useState<{ message: string; kind: string; request: Command } | null>(null);
  const top = useRef<HTMLFieldSetElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const question = reply?.kind === "clarify" ? reply : null;

  useEffect(() => {
    if (question) input.current?.focus();
    if (reply || problem) top.current?.scrollIntoView({ block: "start" });
  }, [reply, question, problem]);

  function edit(text: string) {
    setQuery(text);
    setAnswer("");
    setReply(null);
    setProblem(null);
    requestAnimationFrame(() => input.current?.focus());
  }

  async function run(request: Command) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch("/api/ai/search", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request), signal: AbortSignal.timeout(25000),
      });
      const result: SearchResponse = await response.json();
      if (result.kind === "results") {
        const item = result.saved;
        setHistory(old => distinctRecent([item, ...(old ?? [])]));
        if ("searchId" in request) setQuery(editable(item));
        else if (question) setQuery(query + " " + answer);
      } else if (result.kind !== "clarify" && result.kind !== "window") {
        setProblem({ message: result.message, kind: result.kind, request });
        return;
      } else if (question) {
        setQuery(query + " " + answer);
      }
      setAnswer("");
      setReply(result);
    } catch {
      setProblem({ kind: "error", message: "We couldn’t reach PlaySlot. Check your connection and retry.", request });
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (question) void run({ query: answer, continuation: question.continuation });
    else void run({ query });
  }

  return (
    <fieldset ref={top} disabled={busy} className="min-w-0 scroll-mt-4 space-y-5" aria-busy={busy}>
      <legend className="sr-only">Search for open courts</legend>
      {reply && (
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => edit(query)} className={link}>Edit request</button>
          <button type="button" onClick={() => edit("")} className={link}>Start again</button>
        </div>
      )}
      {(!reply || question) && (
        <form onSubmit={submit} className={panel}>
          {question && <p className="mb-4 break-words rounded-2xl bg-ice p-3 text-sm leading-relaxed">{query}</p>}
          <label className="text-lg font-bold tracking-tight" htmlFor="query">
            {question?.message ?? "When can your team play?"}
          </label>
          <p id="hint" className="my-2 text-sm leading-relaxed text-slate-600">
            {question ? (question.field === "duration" ? "30, 60 or 90 minutes · Try “aik ghanta” for one hour."
              : "Just answer this question. We’ll keep your other details.")
              : "Try “Any padel in Gulberg at 7 PM tomorrow?” A single start defaults to 30 minutes. For a team, add each person’s hours and the duration."}
          </p>
          <textarea id="query" ref={input} value={question ? answer : query} aria-describedby="hint privacy"
            required maxLength={1000} placeholder={question ? "Your answer…" : "Try an example below or write your own request…"}
            onChange={e => { setProblem(null); if (question) setAnswer(e.target.value); else setQuery(e.target.value); }}
            className="block w-full resize-y rounded-2xl border border-navy/25 bg-ice p-4 text-base" rows={question ? 2 : 4} />
          {!question && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="basis-full text-slate-600 sm:basis-auto">Synthetic examples</span>
              {options.map(([language, text]) => (
                <button type="button" key={language} onClick={() => edit(text)}
                  className="rounded-full border border-navy/15 px-3 py-2 font-bold hover:bg-ice">{language}</button>
              ))}
            </div>
          )}
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p id="privacy" className="text-xs leading-relaxed text-slate-600">
              Gemini or the optional OpenAI backup may process your message. Leave out private details.
            </p>
            <button disabled={!(question ? answer : query).trim()}
              className="shrink-0 rounded-full bg-lime px-6 py-3 font-bold hover:bg-[#a9d943] disabled:opacity-60">
              {question ? "Continue search" : "Find slots"}
            </button>
          </div>
        </form>
      )}
      <section aria-live="polite" className="space-y-4">
        {busy && <p role="status" className="text-center text-sm font-bold">Checking your team’s times and open courts…</p>}
        {problem && (
          <div role="alert" className={panel}>
            <p className="mb-3 font-bold">{problem.message}</p>
            {problem.kind === "error" &&
              <button className={link + " mr-4"} type="button" onClick={() => run(problem.request)}>Try again</button>}
            {problem.kind === "login" ? <Link href="/login?next=%2Fask" className={link}>Sign in</Link> :
              <Link href="/find" className={link}>Browse manually</Link>}
          </div>
        )}
        {reply?.kind === "window" && (
          <div className={panel}>
            <h2 className="text-lg font-bold">Your shared hours</h2>
            <p className="my-3">{reply.message}</p>
            <button type="button" className={link} onClick={() => edit(query)}>Revise team times</button>
          </div>
        )}
        {!busy && !problem && reply?.kind === "results" &&
          <Results reply={reply} changeArea={area => run({ searchId: reply.saved.id, area })} />}
      </section>
      <NearbyDirectory venues={venues} criteria={reply?.kind === "results" ? reply.saved : undefined} />
      <Recent items={history} open={item => run({ searchId: item.id })} edit={edit} />
    </fieldset>
  );
}
