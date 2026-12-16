import Link from "next/link";
import AuthFrame from "../../components/auth-frame";
import { requireAccount } from "../../lib/auth/access";

export const metadata = { title: "My venues | PlaySlot" };

export default async function ManagerPage({ searchParams }: {
  searchParams: Promise<{ denied?: string; invalid?: string }>;
}) {
  const { denied, invalid } = await searchParams;
  const { venues } = await requireAccount("manager");

  return (
    <AuthFrame title="My venues" subtitle="You’re assigned to manage these venues." signedIn>
      {denied && <p role="alert">You don't have access to that calendar.</p>}
      {invalid && <p role="alert">Choose a valid calendar date.</p>}
      <ul className="space-y-3">
        {venues.map((venue) => (
          <li key={venue.id} className="rounded-xl bg-ice p-4">
            <h2 className="break-words text-xl font-bold">{venue.name}</h2>
            <p className="break-words text-slate-600">{venue.area}</p>
            <Link href={"/manager/requests?venue=" + venue.id} prefetch={false}
              className="mr-2 mt-4 inline-block rounded-full bg-navy px-5 py-3 text-sm font-bold text-white">
              Requests
            </Link>
            <Link href={"/manager/calendar?venue=" + venue.id} prefetch={false}
              className="mt-4 inline-block rounded-full bg-lime px-5 py-3 text-sm font-bold">
              Open calendar
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/account" className="block text-center font-bold underline underline-offset-4">My account</Link>
    </AuthFrame>
  );
}
