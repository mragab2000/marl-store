"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { Badge, Button, EmptyState, Field, Notice } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/confirm";
import { Submit } from "@/components/ui/submit";
import { toast } from "@/components/ui/toast";
import { countryName } from "@/lib/shipping";
import { changePassword, deleteAddress, logout, saveAddress, updateProfile } from "@/server/actions/account";
import { AddressFields, type AddressValues } from "./address-fields";

export function AccountNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const links = [["Orders", "/account"], ["Addresses", "/account/addresses"], ["Settings", "/account/settings"], ["Wishlist", "/wishlist"], ...(isAdmin ? [["Admin dashboard", "/admin"]] : [])] as [string, string][];
  return (
    <nav aria-label="Account" className="-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 pb-3 lg:mx-0 lg:flex-col lg:border-0 lg:p-0">
      {links.map(([name, href]) => <Link key={href} href={href} aria-current={(href === "/account" ? pathname === href || pathname.startsWith("/account/orders") : pathname === href) ? "page" : undefined} className="rounded-full px-4 py-2 font-medium whitespace-nowrap hover:bg-mist aria-[current=page]:bg-wine aria-[current=page]:text-white">{name}</Link>)}
      <form action={logout}><button type="submit" className="w-full rounded-full px-4 py-2 text-left font-medium whitespace-nowrap hover:bg-mist">Sign out</button></form>
    </nav>
  );
}

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const [state, run] = useActionState(updateProfile, null);
  const [mail, setMail] = useState(email);
  const errors = state && !state.ok ? (state.fields ?? {}) : {};
  return (
    <form action={run} className="grid gap-5">
      <h2 className="text-2xl">Your details</h2>
      {state && <Notice tone={state.ok ? "good" : "bad"}>{state.ok ? state.message : state.error}</Notice>}
      <Field label="Name" name="name" autoComplete="name" required maxLength={100} defaultValue={name} error={errors.name} />
      <Field label="Email" name="email" type="email" autoComplete="email" required value={mail} onChange={(e) => setMail(e.target.value)} error={errors.email} />
      {mail.trim().toLowerCase() !== email && <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" required error={errors.currentPassword} hint="We ask for this when your email changes." />}
      <Submit className="justify-self-start">Save details</Submit>
    </form>
  );
}

export function PasswordForm() {
  const [state, run] = useActionState(changePassword, null);
  const errors = state && !state.ok ? (state.fields ?? {}) : {};
  return (
    <form action={run} className="grid gap-5">
      <h2 className="text-2xl">Change password</h2>
      {state && <Notice tone={state.ok ? "good" : "bad"}>{state.ok ? state.message : state.error}</Notice>}
      <Field label="Current password" name="current" type="password" autoComplete="current-password" required error={errors.current} />
      <Field label="New password" name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} error={errors.password} hint="At least 10 characters." />
      <Submit className="justify-self-start">Change password</Submit>
    </form>
  );
}

type Saved = AddressValues & { id: string; isDefault: boolean };

export function AddressBook({ addresses, name }: { addresses: Saved[]; name: string }) {
  const [editing, setEditing] = useState<Saved | "new" | null>(null);
  if (editing) return <AddressEditor key={editing === "new" ? "new" : editing.id} address={editing === "new" ? null : editing} name={name} onDone={() => setEditing(null)} />;
  return (
    <>
      <div className="mb-5 flex items-center justify-between"><h2 className="text-2xl">Addresses</h2>{addresses.length > 0 && <Button size="sm" onClick={() => setEditing("new")}>Add an address</Button>}</div>
      {addresses.length === 0 ? <EmptyState title="No saved addresses" action={<Button onClick={() => setEditing("new")}>Add an address</Button>}>Save one to check out faster.</EmptyState> : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {addresses.map((a) => (
            <li key={a.id} className="flex flex-col border border-line p-5">
              <address className="mb-5 leading-relaxed not-italic"><strong className="font-semibold">{a.fullName}</strong> {a.isDefault && <Badge className="ml-1 bg-mist">Default</Badge>}{[a.line1, a.line2, [a.city, a.region, a.postalCode].filter(Boolean).join(" "), countryName(a.country), a.phone].filter(Boolean).map((l, i) => <span key={i} className="block">{l}</span>)}</address>
              <div className="mt-auto flex gap-2"><Button size="sm" variant="secondary" onClick={() => setEditing(a)}>Edit</Button><ConfirmButton variant="quiet" label="Delete" title="Delete this address?" body="Past orders keep their own copy." confirm="Delete address" action={() => deleteAddress(a.id)} /></div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function AddressEditor({ address, name, onDone }: { address: Saved | null; name: string; onDone: () => void }) {
  const [typed, setTyped] = useState<Partial<AddressValues>>(address ?? { fullName: name });
  const [state, run] = useActionState(async (_: Awaited<ReturnType<typeof saveAddress>>, form: FormData) => {
    setTyped(Object.fromEntries(form) as Partial<AddressValues>);
    return saveAddress(address?.id ?? null, null, form);
  }, null);
  useEffect(() => { if (state?.ok) { toast(state.message ?? "Address saved."); onDone(); } }, [state, onDone]);
  return (
    <form action={run} className="max-w-lg">
      <h2 className="mb-5 text-2xl">{address ? "Edit address" : "Add an address"}</h2>
      {state && !state.ok && <Notice className="mb-5">{state.error}</Notice>}
      <AddressFields key={JSON.stringify(typed)} defaults={typed} errors={state && !state.ok ? state.fields : undefined} />
      <label className="my-6 flex cursor-pointer items-center gap-3"><input type="checkbox" name="isDefault" defaultChecked={address?.isDefault} className="size-5 accent-wine" />Use as my default address</label>
      <div className="flex gap-2"><Submit>Save address</Submit><Button variant="quiet" onClick={onDone}>Cancel</Button></div>
    </form>
  );
}
