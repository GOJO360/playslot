import { BookingFrame } from "../../../components/booking/frame";
import AskForm from "../../../components/search/ask-form";
import { directory } from "../../../lib/availability/directory";
import { recentSearches } from "../../../lib/ai/history";
import { requireAccount } from "../../../lib/auth/access";

export const metadata = { title: "Ask PlaySlot | PlaySlot" };

export default async function AskPage() {
  const { user, supabase } = await requireAccount("account", "/ask");
  const [history, profile, venues] = await Promise.all([
    recentSearches(supabase),
    supabase.from("profiles").select("ask_language").eq("id", user.id).single(),
    directory(),
  ]);
  return (
    <BookingFrame title="Ask PlaySlot" subtitle="Tell us when your team is free in English, اردو or Roman Urdu. We’ll check open courts in Karachi time.">
      {profile.error && <p role="alert" className="mb-4 text-sm">Couldn’t load your preference. English is shown first.</p>}
      <AskForm venues={venues} initialHistory={history} romanFirst={profile.data?.ask_language === "ur-Latn"} />
    </BookingFrame>
  );
}
