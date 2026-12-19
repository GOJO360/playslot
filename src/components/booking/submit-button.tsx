"use client";

import { useFormStatus } from "react-dom";

export default function SubmitRequestButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="min-h-12 w-full rounded-full bg-lime px-6 py-3 text-sm font-bold text-navy hover:bg-[#a9d943] disabled:cursor-not-allowed disabled:opacity-65 motion-reduce:transition-none"
    >
      {pending ? "Sending request…" : "Send booking request →"}
    </button>
  );
}
