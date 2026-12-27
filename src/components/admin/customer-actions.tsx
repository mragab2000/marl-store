"use client";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/ui/confirm";
import { deleteCustomer, setCustomerActive, setCustomerRole } from "@/server/actions/admin";

export function CustomerActions({ id, name, isAdmin, isActive }: { id: string; name: string; isAdmin: boolean; isActive: boolean }) {
  const router = useRouter();
  return (
    <>
      {isActive ? <ConfirmButton variant="secondary" label="Suspend" title={`Suspend ${name}?`} body="They’ll be signed out and won’t be able to sign in until you restore the account." confirm="Suspend account" action={() => setCustomerActive(id, false)} />
        : <ConfirmButton variant="secondary" label="Restore" title={`Restore ${name}?`} body="They’ll be able to sign in again." confirm="Restore account" action={() => setCustomerActive(id, true)} />}
      {isAdmin ? <ConfirmButton variant="secondary" label="Remove admin access" title={`Remove ${name}’s admin access?`} body="They’ll keep their customer account." confirm="Remove access" action={() => setCustomerRole(id, "CUSTOMER")} />
        : <ConfirmButton variant="secondary" label="Make administrator" title={`Make ${name} an administrator?`} body="They’ll be able to change products, refund orders and manage every account." confirm="Give access" action={() => setCustomerRole(id, "ADMIN")} />}
      <ConfirmButton label="Delete" title={`Delete ${name}’s account?`} body="This removes their login, addresses, wishlist and bag for good. Past orders stay for your records." confirm="Delete account" action={async () => { const r = await deleteCustomer(id); if (r.ok) router.replace("/admin/customers"); return r; }} />
    </>
  );
}
