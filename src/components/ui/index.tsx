import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

const styles = {
  base: "inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-colors disabled:opacity-50",
  primary: "bg-wine text-white hover:bg-wine-deep",
  secondary: "border border-ink text-ink hover:bg-ink hover:text-white",
  quiet: "text-ink hover:bg-mist",
  danger: "border border-bad text-bad hover:bg-bad hover:text-white",
  light: "bg-white text-ink hover:bg-butter",
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-6 text-[15px]",
  lg: "h-13 px-8 text-base",
};
type Look = { variant?: "primary" | "secondary" | "quiet" | "danger" | "light"; size?: "sm" | "md" | "lg" };
export const buttonClass = ({ variant = "primary", size = "md" }: Look = {}, extra?: string) => cx(styles.base, styles[variant], styles[size], extra);

export function Button({ variant, size, className, type = "button", ...props }: ComponentProps<"button"> & Look) {
  return <button type={type} className={buttonClass({ variant, size }, className)} {...props} />;
}
export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & Look) {
  return <Link className={buttonClass({ variant, size }, className as string)} {...props} />;
}

export function Field({ label, name, error, hint, children, className, ...props }: ComponentProps<"input"> & { label: string; name: string; error?: string; hint?: ReactNode; children?: ReactNode }) {
  const describedBy = [error && `${name}-error`, hint && `${name}-hint`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={props.id ?? name} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children ?? <input id={name} name={name} className="field" aria-invalid={!!error} aria-describedby={describedBy} {...props} />}
      {hint && <p id={`${name}-hint`} className="mt-1.5 text-sm text-soft">{hint}</p>}
      {error && <p id={`${name}-error`} className="mt-1.5 text-sm font-medium text-bad">{error}</p>}
    </div>
  );
}

export function Notice({ tone = "bad", children, className }: { tone?: "bad" | "good" | "warn" | "info"; children: ReactNode; className?: string }) {
  const tones = { bad: "bg-[#fdeceb] text-bad", good: "bg-[#e8f3e9] text-good", warn: "bg-[#fdf3dc] text-warn", info: "bg-mist text-ink" };
  return <div role={tone === "bad" ? "alert" : "status"} className={cx("rounded-md px-4 py-3 text-sm font-medium", tones[tone], className)}>{children}</div>;
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 bg-mist px-6 py-14 sm:px-12">
      <h2 className="text-2xl">{title}</h2>
      {children && <div className="max-w-prose text-soft">{children}</div>}
      {action}
    </div>
  );
}

const statusLook = {
  PENDING: ["Awaiting payment", "bg-[#fdf3dc] text-warn"], PAID: ["Paid", "bg-[#e8f3e9] text-good"], PROCESSING: ["Preparing", "bg-[#e6eefb] text-[#1f3f9a]"],
  SHIPPED: ["Shipped", "bg-[#e6eefb] text-[#1f3f9a]"], DELIVERED: ["Delivered", "bg-[#e8f3e9] text-good"], CANCELLED: ["Cancelled", "bg-mist text-soft"], REFUNDED: ["Refunded", "bg-mist text-soft"],
} as const;
export const statusLabel = (status: keyof typeof statusLook) => statusLook[status][0];
export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold whitespace-nowrap", className)}>{children}</span>;
}
export const StatusBadge = ({ status }: { status: keyof typeof statusLook }) => <Badge className={statusLook[status][1]}>{statusLook[status][0]}</Badge>;

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cx("animate-pulse bg-mist", className)} />;
