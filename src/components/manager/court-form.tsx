import { saveCourt } from "../../lib/availability/actions";
import type { Court } from "../../lib/availability/manager";
import { sports } from "../../lib/availability/proximity";
import { field, primary } from "../calendar";

export function Scope({ venue, date, court }: { venue: string; date: string; court?: string }) {
  return <>
    <input type="hidden" name="venue" value={venue} />
    <input type="hidden" name="date" value={date} />
    {court && <input type="hidden" name="court" value={court} />}
  </>;
}

export function CourtForm({ venue, date, court }: { venue: string; date: string; court?: Court }) {
  const sportOptions = court?.sport && !sports.includes(court.sport as (typeof sports)[number])
    ? [court.sport, ...sports]
    : [...sports];
  return (
    <form action={saveCourt} className="mt-4 grid gap-4 text-sm font-semibold">
      <Scope venue={venue} date={date} court={court?.id} />
      <label>Court name
        <input className={field} name="name" defaultValue={court?.name} placeholder="Court 1" required maxLength={70} />
      </label>
      <label>Sport
        <select className={field} name="sport" defaultValue={court?.sport ?? sports[0]} required>
          {sportOptions.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </label>
      <label>Price per 30 minutes (PKR)
        <input className={field} name="price" defaultValue={court?.price_pkr} type="number"
          placeholder="1500" min="1" step="1" max="2147483647" inputMode="numeric" required />
      </label>
      <button className={primary}>{court ? "Save changes" : "Create court"}</button>
    </form>
  );
}
