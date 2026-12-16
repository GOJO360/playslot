import Link from "next/link";
import { BookingFrame } from "../../../components/booking/frame";
import BookingList from "../../../components/booking/list";
import { assignedVenue, calendarUrl } from "../../../lib/availability/manager";
import { today } from "../../../lib/availability/time";
import { bookingList, type BookingParams } from "../../../lib/bookings/history";

export const metadata = { title: "Booking requests | PlaySlot" };

export default async function Requests({ searchParams }: {
  searchParams: Promise<BookingParams & { venue?: string }>;
}) {
  const params = await searchParams;
  const { venue, supabase } = await assignedVenue(params.venue ?? "");
  const list = await bookingList(supabase, params, venue.id);
  return (
    <BookingFrame manager title="Booking requests" subtitle={venue.name + " · " + venue.area}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-slate-600">Pending first · Approval reserves the whole interval.</p>
        <Link href={calendarUrl(venue.id, today())} className="font-bold underline underline-offset-4"
          prefetch={false}>Open calendar</Link>
      </div>
      <BookingList {...list} params={params} venue={venue.id} />
    </BookingFrame>
  );
}
