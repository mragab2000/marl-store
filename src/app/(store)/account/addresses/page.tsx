import { AddressBook } from "@/components/store/account-forms";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth";

export const metadata = { title: "Addresses" };

export default async function AddressesPage() {
  const user = await requireUser("/account/addresses");
  const rows = await db.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
  return <AddressBook name={user.name} addresses={rows.map(({ createdAt: _c, userId: _u, ...a }) => a)} />;
}
