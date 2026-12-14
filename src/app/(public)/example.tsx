"use client";

import { useRef } from "react";

export default function Example() {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        className="example-button inline-flex items-center gap-5 rounded-full bg-lime font-bold text-navy hover:bg-white"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        See an example
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden="true">
          <path d="M4 12h16m-7-7 7 7-7 7" />
        </svg>
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="example-title"
        className="m-auto w-[min(26rem,90%)] rounded-3xl bg-white p-6 text-left text-navy backdrop:bg-navy/75 sm:p-8"
      >
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-widest">Padel example</p>
          <form method="dialog">
            <button className="grid size-11 place-items-center rounded-full bg-ice hover:bg-lime" aria-label="Close example">
              <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="m4 4 12 12M4 16 16 4" />
              </svg>
            </button>
          </form>
        </div>
        <h2 id="example-title" className="mt-4 text-3xl font-bold tracking-tight">Friday doubles</h2>
        <p className="mt-3 leading-relaxed text-slate-600">
          Two players can make it from 6 to 8 pm. The other two are free from 7 to 9 pm.
        </p>
        <div className="my-5 rounded-2xl bg-navy p-5 text-white">
          <p className="text-sm">Everyone can play</p>
          <p className="mt-1 text-3xl font-bold text-lime">7:00 – 8:00 pm</p>
        </div>
        <p className="leading-relaxed text-slate-600">
          If a court is open for that hour, the captain can request it. The venue confirms the slot.
        </p>
      </dialog>
    </>
  );
}
