"use client";
import { X } from "lucide-react";
import { useActionState, useRef, useState, type ReactNode } from "react";
import { Button, buttonClass, Notice } from "@/components/ui";
import { Submit } from "@/components/ui/submit";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/validation";

type Values = Record<string, string>;

type DialogState = { values: Values; state: ActionResult | null; n: number };

/** A form in a dialog. Keeps what was typed when the server finds a problem, closes when it saves. */
export function EditDialog({ label, title, variant = "secondary", size = "sm", save, action, initial, children }: {
  label: ReactNode; title: string; variant?: "primary" | "secondary"; size?: "sm" | "md"; save: string; initial: Values;
  action: (state: ActionResult | null, form: FormData) => Promise<ActionResult>; children: (values: Values, errors: Record<string, string>) => ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(0);
  return (
    <>
      <button type="button" className={buttonClass({ variant, size })} onClick={() => { setOpened((n) => n + 1); ref.current?.showModal(); }}>{label}</button>
      <dialog ref={ref} aria-label={title} className="max-h-[92dvh] w-[min(34rem,94vw)] overflow-y-auto rounded-lg p-6 text-left whitespace-normal text-ink backdrop:bg-ink/45 open:animate-fade">
        <div className="mb-5 flex items-center justify-between"><h2 className="text-2xl">{title}</h2><button type="button" aria-label="Close" className="-mr-2 grid size-10 place-items-center rounded-full hover:bg-mist" onClick={() => ref.current?.close()}><X size={20} /></button></div>
        {opened > 0 && <Inner key={opened} {...{ action, initial, children, save }} close={() => ref.current?.close()} />}
      </dialog>
    </>
  );
}

function Inner({ action, initial, children, save, close }: { action: (s: ActionResult | null, f: FormData) => Promise<ActionResult>; initial: Values; children: (v: Values, e: Record<string, string>) => ReactNode; save: string; close: () => void }) {
  const [{ values, state, n }, run] = useActionState<DialogState, FormData>(async (prev, form) => {
    const state: ActionResult | null = await action(null, form);
    if (state.ok) { toast(state.message ?? "Saved."); close(); }
    return { state, n: prev.n + 1, values: Object.fromEntries([...form].filter(([, v]) => typeof v === "string")) as Values };
  }, { values: initial, state: null, n: 0 });
  return (
    <form action={run} key={n} className="grid gap-4">
      {state && !state.ok && <Notice>{state.error}</Notice>}
      {children(values, state && !state.ok ? (state.fields ?? {}) : {})}
      <div className="mt-2 flex justify-end gap-2"><Button variant="quiet" onClick={close}>Cancel</Button><Submit>{save}</Submit></div>
    </form>
  );
}

export const Check = ({ name, label, hint, on }: { name: string; label: string; hint?: string; on: boolean }) => (
  <label className="flex cursor-pointer gap-3 text-[15px]"><input type="checkbox" name={name} defaultChecked={on} className="mt-0.5 size-5 shrink-0 accent-wine" /><span>{label}{hint && <span className="block text-sm text-soft">{hint}</span>}</span></label>
);
