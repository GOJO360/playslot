import Link from "next/link";
import AuthFrame from "../../../components/auth-frame";
import { requireAccount } from "../../../lib/auth/access";

export const metadata = { title: "My account | PlaySlot" };

export default async function AccountPage({ searchParams }: {
  searchParams: Promise<{ access?: string; error?: string }>;
}) {
  const { user, supabase, venues } = await requireAccount("account");
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("created_at")
    .eq("id", user.id)
    .single();
  if (error) throw new Error("Could not load your profile.");
  const params = await searchParams;
  const manager = venues.length > 0;

  return (
    <AuthFrame title="My account" subtitle="You’re signed in to PlaySlot." signedIn>
      {params.access === "denied" && !manager && (
        <p role="alert" className="rounded-xl bg-ice p-4">Manager access requires a venue assignment.</p>
      )}
      {params.error === "logout" && <p role="alert">Sign-out failed. Please try again.</p>}
      <dl className="grid gap-4">
        <div>
          <dt className="text-sm text-slate-600">Email</dt>
          <dd className="break-all font-semibold">{user.email}</dd>
        </div>
        <div>
          <dt className="text-sm text-slate-600">Access</dt>
          <dd className="font-semibold">{manager ? "Player and venue manager" : "Player"}</dd>
        </div>
        <div>
          <dt className="text-sm text-slate-600">Member since</dt>
          <dd className="font-semibold">
            {new Date(profile.created_at).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" })}
          </dd>
        </div>
      </dl>
      <Link href="/bookings" prefetch={false} className="block rounded-full bg-navy p-3 text-center font-bold text-white">
        My bookings
      </Link>
      <Link href="/find" prefetch={false} className="block text-center font-bold underline underline-offset-4">
        Browse open slots
      </Link>
      {manager && (
        <Link className="block rounded-full bg-lime p-3 text-center font-bold" href="/manager" prefetch={false}>
          View my venues
        </Link>
      )}
    </AuthFrame>
  );
}
