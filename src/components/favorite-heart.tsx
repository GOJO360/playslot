"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export default function FavoriteHeart({
  venueId,
  venueName,
  initialSaved = false,
  onToggle,
}: {
  venueId: string;
  venueName: string;
  initialSaved?: boolean;
  onToggle: (venueId: string) => Promise<{ ok: boolean; saved?: boolean; auth?: boolean }>;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleClick() {
    startTransition(async () => {
      const next = !saved;
      setSaved(next);
      const res = await onToggle(venueId);
      if (res.auth) {
        setSaved(initialSaved);
        router.push("/login?next=" + encodeURIComponent(window.location.pathname + window.location.search));
        return;
      }
      if (!res.ok) {
        setSaved(!next);
        return;
      }
      if (typeof res.saved === "boolean") setSaved(res.saved);
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${venueName} from favourites` : `Save ${venueName} to favourites`}
      className={
        "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors " +
        (saved
          ? "border-volt bg-volt text-obsidian"
          : "border-navy/20 bg-white/95 text-navy hover:border-navy")
      }
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill={saved ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 21s-7-4.5-9.5-8.5C.6 9.5 2.4 5.5 6.5 5.5c2.1 0 3.6 1.1 4.5 2.5.9-1.4 2.4-2.5 4.5-2.5 4.1 0 5.9 4 4 7-2.5 4-9.5 8.5-9.5 8.5z" />
      </svg>
    </button>
  );
}
