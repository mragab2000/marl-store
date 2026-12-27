"use client";
import { useState } from "react";
import { Field } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/confirm";
import { deletePromo, savePromo } from "@/server/actions/admin";
import { Check, EditDialog } from "./edit-dialog";

export function PromoDialog({ id, initial }: { id?: string; initial?: Record<string, string> }) {
  return (
    <EditDialog label={id ? "Edit" : "Add a promo code"} title={id ? `Edit ${initial?.code}` : "Add a promo code"} variant={id ? "secondary" : "primary"} size={id ? "sm" : "md"} save={id ? "Save code" : "Add code"} action={savePromo.bind(null, id ?? null)} initial={initial ?? { type: "PERCENT", isActive: "on" }}>
      {(v, errors) => <Fields v={v} errors={errors} />}
    </EditDialog>
  );
}

function Fields({ v, errors }: { v: Record<string, string>; errors: Record<string, string> }) {
  const [type, setType] = useState(v.type ?? "PERCENT");
  return (
    <>
      <Field label="Code" name="code" required maxLength={30} autoCapitalize="characters" defaultValue={v.code} error={errors.code} className="[&_input]:uppercase" />
      <Field label="Description" name="description" maxLength={160} defaultValue={v.description} error={errors.description} placeholder="10% off your first order" hint="Shown in the banner, followed by “with code …”." />
      <div className="grid grid-cols-2 gap-4">
        <Field label="Discount" name="type"><select id="type" name="type" value={type} onChange={(e) => setType(e.target.value)} className="field"><option value="PERCENT">Percentage off</option><option value="FIXED">Amount off</option><option value="FREE_SHIPPING">Free shipping</option></select></Field>
        {type !== "FREE_SHIPPING" && <Field label={type === "PERCENT" ? "Percent (%)" : "Amount ($)"} name="value" type="number" required min={type === "PERCENT" ? 1 : 0.01} max={type === "PERCENT" ? 100 : undefined} step={type === "PERCENT" ? 1 : 0.01} defaultValue={v.value} error={errors.value} />}
        <Field label="Minimum spend ($)" name="minSubtotal" type="number" min={0} step={0.01} defaultValue={v.minSubtotal} error={errors.minSubtotalCents} />
        <Field label="Total uses allowed" name="maxRedemptions" type="number" min={1} step={1} defaultValue={v.maxRedemptions} error={errors.maxRedemptions} placeholder="No limit" />
        <Field label="Starts" name="startsAt" type="date" defaultValue={v.startsAt} error={errors.startsAt} /><Field label="Ends" name="endsAt" type="date" defaultValue={v.endsAt} error={errors.endsAt} />
      </div>
      <Check name="isActive" label="Active" on={v.isActive === "on"} />
      <Check name="showInBanner" label="Advertise at the top of the store" hint="If several codes are advertised, the newest one shows." on={v.showInBanner === "on"} />
    </>
  );
}

export const DeletePromo = ({ id, code }: { id: string; code: string }) => <ConfirmButton variant="quiet" label="Delete" title={`Delete ${code}?`} body="Orders that already used it keep their discount." confirm="Delete code" action={() => deletePromo(id)} />;
