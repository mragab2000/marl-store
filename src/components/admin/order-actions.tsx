"use client";
import { useActionState, useState, useTransition } from "react";
import { Button, Field, Notice } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/confirm";
import { Submit } from "@/components/ui/submit";
import { toast } from "@/components/ui/toast";
import { cancelOrder, refund, updateOrderStatus } from "@/server/actions/admin";

const NAMES: Record<string, string> = { PROCESSING: "Preparing", SHIPPED: "Shipped", DELIVERED: "Delivered" };

export function StatusForm({ orderId, next }: { orderId: string; next: string[] }) {
  const [status, setStatus] = useState(next[0]!);
  const [state, run] = useActionState(updateOrderStatus.bind(null, orderId), null);
  return (
    <form action={run} className="grid gap-4">
      {state && !state.ok && <Notice>{state.error}</Notice>}
      <Field label="Move to" name="status"><select id="status" name="status" value={status} onChange={(e) => setStatus(e.target.value)} className="field">{next.map((s) => <option key={s} value={s}>{NAMES[s]}</option>)}</select></Field>
      {status === "SHIPPED" && <><Field label="Carrier (optional)" name="carrier" maxLength={60} placeholder="DHL, UPS…" /><Field label="Tracking number (optional)" name="trackingNumber" maxLength={100} hint="We’ll email this to the customer." /></>}
      <Submit pending="Updating…">Update order</Submit>
    </form>
  );
}

export function RefundButton({ orderId, amount, suggestRestock }: { orderId: string; amount: string; suggestRestock: boolean }) {
  const [open, setOpen] = useState(false);
  const [restock, setRestock] = useState(suggestRestock);
  const [pending, start] = useTransition();
  if (!open) return <Button variant="danger" size="sm" onClick={() => setOpen(true)}>Refund order</Button>;
  return (
    <div className="grid gap-4 rounded-md bg-mist p-4 text-[15px]">
      <p>Refund <strong>{amount}</strong> to the customer’s card? This can’t be undone.</p>
      <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} className="size-5 accent-wine" />Put the items back in stock</label>
      <div className="flex gap-2">
        <Button variant="danger" size="sm" disabled={pending} onClick={() => start(async () => { const r = await refund(orderId, restock); toast(r.ok ? (r.message ?? "Refunded.") : r.error, r.ok ? "good" : "bad"); if (r.ok) setOpen(false); })}>{pending ? "Refunding…" : `Refund ${amount}`}</Button>
        <Button variant="quiet" size="sm" onClick={() => setOpen(false)}>Keep it</Button>
      </div>
    </div>
  );
}

export const CancelOrder = ({ orderId }: { orderId: string }) => <ConfirmButton label="Cancel order" title="Cancel this unpaid order?" body="Its payment page closes and the items go back in stock." confirm="Cancel order" action={() => cancelOrder(orderId)} />;
