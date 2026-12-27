import { Search } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "@/components/ui";

export const PageHead = ({ title, children, back }: { title: ReactNode; children?: ReactNode; back?: { href: string; label: string } }) => (
  <div className="mb-7">
    {back && <Link href={back.href} className="mb-2 inline-block text-sm underline underline-offset-4">{back.label}</Link>}
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">{title}</h1><div className="flex flex-wrap gap-2">{children}</div></div>
  </div>
);

export const Panel = ({ title, aside, children, className }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cx("min-w-0 rounded-lg border border-line p-5", className)}>
    {title && <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-lg">{title}</h2>{aside}</div>}
    {children}
  </section>
);

export const Table = ({ head, children, label }: { head: ReactNode; children: ReactNode; label: string }) => (
  <div className="relative overflow-x-auto rounded-lg border border-line"><table aria-label={label} className="w-full text-left text-[15px]"><thead className="border-b border-line bg-mist text-sm text-soft"><tr>{head}</tr></thead><tbody className="divide-y divide-line">{children}</tbody></table></div>
);
export const Th = ({ className, ...p }: ComponentProps<"th">) => <th scope="col" className={cx("px-4 py-2.5 font-semibold whitespace-nowrap", className)} {...p} />;
export const Td = ({ className, ...p }: ComponentProps<"td">) => <td className={cx("px-4 py-3 align-middle", className)} {...p} />;
export const EmptyRow = ({ span, children }: { span: number; children: ReactNode }) => <tr><td colSpan={span} className="px-4 py-14 text-center text-soft">{children}</td></tr>;

export type Params = Record<string, string | string[] | undefined>;
export const param = (p: Params, key: string) => { const v = p[key]; return (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 100) ?? ""; };
export const pageOf = (p: Params) => Math.min(10_000, Math.max(1, Math.trunc(Number(param(p, "page"))) || 1));

/** Plain GET form, so filters are part of the address and can be bookmarked. */
export const FilterBar = ({ q, placeholder, children }: { q: string; placeholder: string; children?: ReactNode }) => (
  <form className="mb-4 flex flex-wrap gap-2">
    <label className="relative min-w-52 flex-1"><span className="sr-only">Search</span><Search size={17} className="absolute top-3.5 left-3 text-soft" aria-hidden /><input type="search" name="q" defaultValue={q} placeholder={placeholder} className="field pl-9" /></label>
    {children}
    <button type="submit" className="h-11 rounded-md border border-ink px-5 font-semibold hover:bg-ink hover:text-white">Filter</button>
  </form>
);
export const FilterSelect = ({ name, label, value, options }: { name: string; label: string; value: string; options: [string, string][] }) => (
  <select name={name} aria-label={label} defaultValue={value} className="field w-auto">{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
);

export function Pager({ path, params, page, total, perPage }: { path: string; params: Record<string, string>; page: number; total: number; perPage: number }) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  const href = (n: number) => `${path}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([, v]) => v)), page: String(n) })}`;
  if (pages === 1) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-[15px]">
      <span className="text-soft">Page {page} of {pages}</span>
      <span className="flex gap-4 font-semibold">{page > 1 && <Link href={href(page - 1)} className="underline underline-offset-4">Previous</Link>}{page < pages && <Link href={href(page + 1)} className="underline underline-offset-4">Next</Link>}</span>
    </nav>
  );
}
