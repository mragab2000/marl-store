"use client";
import { Field } from "@/components/ui";
import { adjustStock } from "@/server/actions/admin";
import { EditDialog } from "./edit-dialog";

export function StockDialog({ id, title, stock }: { id: string; title: string; stock: number }) {
  return (
    <EditDialog label="Adjust" title="Adjust stock" save="Save stock" initial={{ direction: "add", amount: "", note: "" }} action={async (_, form) => {
      const amount = Number(form.get("amount"));
      const result = await adjustStock(id, form.get("direction") === "remove" ? -amount : amount, String(form.get("note") ?? ""));
      return result.ok ? { ok: true, data: undefined, message: result.message } : result;
    }}>
      {(v) => (
        <>
          <p className="text-[15px]"><strong className="font-semibold">{title}</strong><br />{stock} in stock now</p>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Change" name="direction"><select id="direction" name="direction" defaultValue={v.direction} className="field"><option value="add">Add stock</option><option value="remove">Remove stock</option></select></Field>
            <Field label="How many" name="amount" type="number" min={1} max={100000} step={1} required defaultValue={v.amount} />
          </div>
          <Field label="Reason (optional)" name="note" maxLength={200} defaultValue={v.note} placeholder="Delivery, breakage, stock count…" />
        </>
      )}
    </EditDialog>
  );
}
