import { BookingFrame } from "../../../components/booking/frame";
import AskForm from "../../../components/search/ask-form";
import { requireAccount } from "../../../lib/auth/access";

export const metadata = { title: "Ask PlaySlot | PlaySlot" };

export default async function AskPage() {
  await requireAccount("account", "/ask");
  return (
    <BookingFrame title="Ask PlaySlot" subtitle="Tell us when your team is free in English or Roman Urdu. We’ll check open courts in Karachi time.">
      <AskForm />
    </BookingFrame>
  );
}
