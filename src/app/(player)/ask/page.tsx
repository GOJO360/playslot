import { BookingFrame } from "../../../components/booking/frame";
import AskForm from "../../../components/search/ask-form";
import { recentSearches } from "../../../lib/ai/history";
import { requireAccount } from "../../../lib/auth/access";

export const metadata = { title: "Ask PlaySlot | PlaySlot" };

export default async function AskPage() {
  const { supabase } = await requireAccount("account", "/ask");
  return (
    <BookingFrame title="Ask PlaySlot" subtitle="Tell us when your team is free in English or Roman Urdu. We’ll check open courts in Karachi time.">
      <AskForm initialHistory={await recentSearches(supabase)} />
    </BookingFrame>
  );
}
