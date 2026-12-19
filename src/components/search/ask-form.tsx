"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { distinctRecent, type RecentSearch, type SearchResponse } from "../../lib/ai/search";
import { Recent, Results, editable, link, panel } from "./summary";
import { NearbyDirectory } from "./nearby";
import type { DirectoryVenue } from "../../lib/availability/proximity";

import { detect, questionText, translator, type Language } from "../../lib/ai/language";

const examples = {
  English: "Padel in Gulberg tomorrow for 60 minutes. Ali is free 6–8 pm and Sara 7–9 pm. Max PKR 3,000 total.",
  "Roman Urdu": "Kal Gulberg mein padel 60 minute ke liye. Ali shaam 6 se 8 aur Sara shaam 7 se 9 free hain. Kul budget 3000 rupay.",
  اردو: "کل گلبرگ میں پیڈل ایک گھنٹے کے لیے۔ علی شام چھ سے آٹھ اور سارہ سات سے نو بجے تک فارغ ہیں۔ کل بجٹ ۳۰۰۰ روپے ہے۔",
  "Budget DHA": "Padel in DHA tomorrow for 60 minutes between 6 pm and 9 pm under PKR 3,500 total.",
  "Quick Badminton": "Badminton in Gulberg tomorrow evening for 60 minutes under PKR 1,500 total.",
};

type Command = { query: string; continuation?: string } | { searchId: string; area?: string };

export default function AskForm({ initialHistory, romanFirst, venues }: { initialHistory: RecentSearch[] | null; romanFirst: boolean; venues: DirectoryVenue[] | null }) {
  const options = Object.entries(examples);
  if (romanFirst) options.unshift(...options.splice(1,1));
  const [history, setHistory] = useState(initialHistory);
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<SearchResponse | null>(null);
  const [problem, setProblem] = useState<{ message: string; kind: string; request: Command } | null>(null);
  const top = useRef<HTMLFieldSetElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const question = reply?.kind === "clarify" ? reply : null;

  const [mode, setMode] = useState<Language | "auto">("auto");
  const language = mode === "auto" ? detect(query || answer) : mode;
  const t = translator(language);
  const dir = language === "ur" ? "rtl" : "ltr";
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
      <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Translate replies">
        <span className="font-bold">Translate replies</span>
        {(["auto","en","roman","ur"] as const).map(code => <button type="button" key={code} aria-pressed={mode===code}
          className={"rounded-full border border-navy/15 px-3 py-2 font-bold "+(mode===code ? "bg-navy text-white":"bg-white")}
          onClick={()=>setMode(code)}>{({auto:"Auto",en:"English",roman:"Roman Urdu",ur:"اردو"})[code]}</button>)}
        <span aria-live="polite">{mode==="auto" && query && t("English detected","Roman Urdu","اردو")}</span>
      </div>
      {reply && (
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => edit(query)} className={link}>{t("Edit request","Talash badlein","تلاش بدلیں")}</button>
          <button type="button" onClick={() => edit("")} className={link}>{t("Start again","Dobara shuru karein","دوبارہ شروع کریں")}</button>
        </div>
      )}
      {(!reply || question) && (
        <form dir={dir} lang={language==="roman"?"ur-Latn":language} onSubmit={submit} className={panel}>
          {question && <p className="mb-4 break-words rounded-2xl bg-ice p-3 text-sm leading-relaxed">{query}</p>}
          <label className="text-lg font-bold tracking-tight" htmlFor="query">
            {question ? questionText(language, question.field, question.message) : t("When can your team play?","Aap ki team kab free hai?","آپ کی ٹیم کب فارغ ہے؟")}
          </label>
          <p id="hint" className="my-2 text-sm leading-relaxed text-slate-600">
            {question ? t("Answer this question to keep your other details.","Sirf is sawal ka jawab dein. Baqi tafseel wahi rahe gi.","صرف اس سوال کا جواب دیں۔ باقی تفصیل وہی رہے گی۔") : t("Write in English, Roman Urdu or اردو. Include the sport, area and time.","Khel, ilaqa aur waqt likhein. Team ke har khilari ka waqt bhi bata sakte hain.","کھیل، علاقہ اور وقت لکھیں۔ ہر کھلاڑی کا وقت بھی بتا سکتے ہیں۔")}
          </p>
          <textarea dir="auto" id="query" ref={input} value={question ? answer : query} aria-describedby="hint privacy"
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
              {question ? t("Continue search","Aagay barhein","تلاش جاری رکھیں") : t("Find slots","Waqt dhoondhein","وقت تلاش کریں")}
            </button>
          </div>
        </form>
      )}
      <section dir={dir} aria-live="polite" className="space-y-4">
        {busy && (
          <div role="status" className="rounded-3xl border border-navy/15 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-3 w-3 animate-pulse rounded-full bg-lime ring-4 ring-lime/30 motion-reduce:animate-none" aria-hidden="true" />
              <p className="text-sm font-bold text-navy">Checking your team’s overlapping windows against live PostgreSQL courts…</p>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="h-16 animate-pulse rounded-2xl bg-ice motion-reduce:animate-none" />
              <div className="h-16 animate-pulse rounded-2xl bg-ice motion-reduce:animate-none" />
            </div>
          </div>
        )}
        {problem && (
          <div role="alert" className={panel}>
            <p className="mb-3 font-bold">{t(problem.message,problem.kind==="limit"?"Aaj ki talash ki had poori ho gayi.":"Talash mukammal nahi hui. Dobara koshish karein ya khud dhoondhein.",problem.kind==="limit"?"آج کی تلاش کی حد پوری ہو گئی۔":"تلاش مکمل نہیں ہوئی۔ دوبارہ کوشش کریں یا خود تلاش کریں۔")}</p>
            {problem.kind === "error" &&
              <button className={link + " mr-4"} type="button" onClick={() => run(problem.request)}>{t("Try again","Dobara koshish karein","دوبارہ کوشش کریں")}</button>}
            {problem.kind === "login" ? <Link href="/login?next=%2Fask" className={link}>Sign in</Link> :
              <Link href="/find" className={link}>{t("Browse manually","Khud dhoondhein","خود تلاش کریں")}</Link>}
          </div>
        )}
        {reply?.kind === "window" && (
          <div className={panel}>
            <h2 className="text-lg font-bold">{t("Your shared hours","Mushtarka waqt","مشترکہ وقت")}</h2>
            <p className="my-3">{t(reply.message, reply.message.includes("overlap") ? "Team ke auqaat nahi milte. Waqt badal kar dekhein." : "Mushtarka waqt kam hai. Waqt ya duration badlein.", reply.message.includes("overlap") ? "ٹیم کے اوقات نہیں ملتے۔ وقت تبدیل کر کے دیکھیں۔" : "مشترکہ وقت کم ہے۔ وقت یا دورانیہ بدلیں۔")}</p>
            <button type="button" className={link} onClick={() => edit(query)}>Revise team times</button>
          </div>
        )}
        {!busy && !problem && reply?.kind === "results" &&
          <Results language={language} reply={reply} changeArea={area => run({ searchId: reply.saved.id, area })} />}
      </section>
      <NearbyDirectory venues={venues} criteria={reply?.kind === "results" ? reply.saved : undefined} />
      <Recent items={history} open={item => run({ searchId: item.id })} edit={edit} />
    </fieldset>
  );
}
