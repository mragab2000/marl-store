"use client";
import { useRef, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/lib/validation";
import { Button } from ".";
import { toast } from "./toast";

/** A button that asks first, then runs a server action and reports the result. */
export function ConfirmButton({ label, title, body, confirm, action, size = "sm", variant = "danger" }: {
  label: ReactNode; title: string; body: ReactNode; confirm: string; action: () => Promise<ActionResult<unknown>>; size?: "sm" | "md"; variant?: "danger" | "secondary" | "quiet";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <Button variant={variant} size={size} onClick={() => ref.current?.showModal()}>{label}</Button>
      <dialog ref={ref} aria-label={title} className="w-[min(28rem,92vw)] rounded-lg p-6 text-left text-ink whitespace-normal backdrop:bg-ink/45 open:animate-fade">
        <h2 className="text-xl">{title}</h2>
        <div className="mt-2 text-[15px] text-soft">{body}</div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="quiet" onClick={() => ref.current?.close()}>Keep it</Button>
          <Button variant="danger" disabled={pending} onClick={() => start(async () => {
            const result = await action();
            ref.current?.close();
            toast(result.ok ? (result.message ?? "Done.") : result.error, result.ok ? "good" : "bad");
          })}>{pending ? "Working…" : confirm}</Button>
        </div>
      </dialog>
    </>
  );
}
