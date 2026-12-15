import Link from "next/link";
import AuthFrame from "../../components/auth-frame";
import { requireAccount } from "../../lib/auth/access";

export const metadata = { title: "My venues | PlaySlot" };

export default async function ManagerPage() {
  const { venues } = await requireAccount("manager");

  return (
    <AuthFrame title="My venues" subtitle="You’re assigned to manage these venues." signedIn>
      <ul className="space-y-3">
        {venues.map((venue) => (
          <li key={venue.id} className="rounded-xl bg-ice p-4">
            <h2 className="break-words text-xl font-bold">{venue.name}</h2>
            <p className="break-words text-slate-600">{venue.area}</p>
          </li>
        ))}
      </ul>
      <Link href="/account" className="block text-center font-bold underline underline-offset-4">My account</Link>
    </AuthFrame>
  );
}
