"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="mx-auto max-w-lg px-5 py-16 text-navy">
    <h1 className="text-3xl font-bold">We couldn't load this page</h1>
    <p className="my-4">Please retry. You can still browse PlaySlot if the account or availability service is temporarily unavailable.</p>
    <button type="button" onClick={reset} className="rounded-full bg-lime px-5 py-3 font-bold">Try again</button>
    <a href="/find" className="ml-4 font-bold underline">Find a slot</a>
  </main>;
}
