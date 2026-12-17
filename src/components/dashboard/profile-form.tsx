"use client";

import { useActionState, useState } from "react";
import { updateProfile } from "../../lib/auth/profile";

export default function ProfileForm({ name, language }: { name: string; language: string }) {
  const [state, action, pending] = useActionState(updateProfile, {});
  const [dirty, setDirty] = useState(false);
  const [value, setValue] = useState(name);
  const [choice, setChoice] = useState(language);

  return (
    <form action={action} onSubmit={() => setDirty(false)} onChange={() => setDirty(true)}>
      <fieldset disabled={pending} className="min-w-0">
        <legend className="mb-5 text-xl font-bold tracking-tight">Profile settings</legend>
        <label htmlFor="display-name" className="text-sm font-bold">Display name</label>
        <input id="display-name" name="display_name" autoComplete="nickname" value={value}
          onChange={e => setValue(e.target.value)} maxLength={50} placeholder="Your name"
          className="mt-2 block min-h-12 w-full rounded-xl border border-navy/20 px-3" />
        <p className="mt-2 text-xs text-slate-600">Leave blank to clear your name.</p>
        <fieldset className="mt-6">
          <legend className="text-sm font-bold">Ask PlaySlot language</legend>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
            {[[ "en", "English" ], [ "ur-Latn", "Roman Urdu" ]].map(([code, label]) => (
              <label key={code} className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-navy/20 font-semibold has-[:checked]:border-navy has-[:checked]:bg-lime/20">
                <input type="radio" name="ask_language" checked={choice === code}
                  onChange={() => setChoice(code)} value={code} className="accent-navy" />
                {label}
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-600">Your preferred example appears first.</p>
        </fieldset>
        <button className="mt-6 min-h-12 w-full rounded-full bg-navy px-4 text-sm font-bold text-white hover:bg-slate-700 disabled:opacity-60">
          {pending ? "Saving…" : "Save changes"}
        </button>
      </fieldset>
      {!dirty && !pending && state.error && <p role="alert" className="mt-3 text-sm text-red-800">{state.error}</p>}
      {!dirty && !pending && state.saved && <p role="status" className="mt-3 text-sm font-bold text-emerald-800">Profile saved.</p>}
    </form>
  );
}
