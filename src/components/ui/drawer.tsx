"use client";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cx } from ".";

/** Side panel built on <dialog>, so focus trapping, Escape and inert backgrounds come from the browser. */
export function Drawer({ open, onClose, title, side = "right", children }: { open: boolean; onClose: () => void; title: string; side?: "left" | "right"; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => { document.documentElement.style.overflow = ""; };
  }, [open]);
  return (
    <dialog
      ref={ref} aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}
      className={cx("m-0 h-dvh max-h-none w-[min(27rem,92vw)] max-w-none bg-white text-ink backdrop:bg-ink/45", side === "right" ? "ml-auto open:animate-drawer" : "mr-auto open:animate-fade")}
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
          <h2 className="text-xl">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 grid size-10 place-items-center rounded-full hover:bg-mist"><X size={22} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
