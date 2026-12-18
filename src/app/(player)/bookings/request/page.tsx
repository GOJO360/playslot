import { randomUUID } from "node:crypto";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookingFrame, BookingTime } from "../../../../components/booking/frame";
import Notice from "../../../../components/booking/notice";
import { browseUrl } from "../../../../lib/availability/proximity";
import { findUrl, panel, primary } from "../../../../components/calendar";
import { requireAccount } from "../../../../lib/auth/access";
import { openSlots } from "../../../../lib/availability/browse";
import { price, validDay } from "../../../../lib/availability/time";
import { submitRequest } from "../../../../lib/bookings/actions";
import { durations, requestUrl, uuid } from "../../../../lib/bookings/links";

export const metadata = { title: "Review request | PlaySlot" };

type Params = { date?: string; slot?: string; minutes?: string; notice?: string; key?: string };

export default async function Review({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const { date, slot, notice } = params;
  const minutes = Number(params.minutes);
  if (!validDay(date) || !uuid(slot) || !durations.includes(minutes)) redirect("/find?notice=invalid");
  await requireAccount("account", requestUrl(date, slot, minutes));
  const options = await openSlots(date);
  const choice = options?.find(o => o.slot_ref === slot && o.max_minutes >= minutes);
  const back = choice ? browseUrl("/find", { date, sport: choice.sport, area: choice.area }) : findUrl(date);
  const key = uuid(params.key) && notice === "failed" ? params.key : randomUUID();

  return (
    <BookingFrame findHref={back} title="Review request" subtitle="The venue must approve your request. Until then, this time stays open to other players.">
      <Notice code={notice} />
      {choice ? (
        <section className={panel}>
          <h2 className="break-words text-xl font-bold">{choice.venue_name} · {choice.area}</h2>
          <p className="mb-5 break-words text-sm text-slate-600">{choice.court_name} · {choice.sport}</p>
          <BookingTime start={choice.starts_at} minutes={minutes} />
          <div className="my-5 flex flex-wrap items-end justify-between gap-2 border-t pt-5">
            <div>
              <h3 className="font-bold">Total price</h3>
              <p className="text-sm text-slate-600">{minutes / 30} × {price(choice.price_pkr)} per 30 min</p>
            </div>
            <strong className="text-2xl tracking-tight">{price(choice.price_pkr * minutes / 30)}</strong>
          </div>
          <form action={submitRequest}>
            <input type="hidden" name="slot" value={slot} />
            <input type="hidden" name="date" value={date} />
            <input type="hidden" name="minutes" value={minutes} />
            <input type="hidden" name="total" value={choice.price_pkr * minutes / 30} />
            <input type="hidden" name="key" value={key} />
            <button className={primary + " w-full"}>Send request</button>
          </form>
        </section>
      ) : (
        <p role="alert" className={panel}>
          {options ? "This interval is no longer open. Choose another time." : "Availability is temporarily unavailable."}
        </p>
      )}
      <div className="mt-6 flex justify-center gap-5 text-sm font-bold underline underline-offset-4">
        <Link href={back} prefetch={false}>Change time</Link>
        <Link href="/bookings" prefetch={false}>My bookings</Link>
      </div>
    </BookingFrame>
  );
}
