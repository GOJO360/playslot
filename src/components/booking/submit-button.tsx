"use client";

import { useFormStatus } from "react-dom";

export default function SubmitRequestButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="min-h-12 w-full rounded-lg bg-volt px-6 py-3 text-sm font-extrabold text-obsidian hover:bg-volt/90 disabled:cursor-not-allowed disabled:opacity-65 motion-reduce:transition-none"
    >
      {pending ? "Confirming booking…" : "Confirm booking →"}
    </button>
  );
}
