import { BookingFrame } from "../../../components/booking/frame";
import BookingList from "../../../components/booking/list";
import { requireAccount } from "../../../lib/auth/access";
import { bookingList, type BookingParams } from "../../../lib/bookings/history";

export const metadata = { title: "My bookings | PlaySlot" };

export default async function Bookings({ searchParams }: { searchParams: Promise<BookingParams> }) {
  const { supabase } = await requireAccount("account", "/bookings");
  const params = await searchParams;
  const list = await bookingList(supabase, params);
  return (
    <BookingFrame title="My bookings" subtitle="Pending requests need venue approval. You can cancel before the start time.">
      <BookingList {...list} params={params} />
    </BookingFrame>
  );
}
