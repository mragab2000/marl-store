"use client";
import { ArrowLeft, ArrowRight, Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ComponentProps, type FormEvent } from "react";
import { Button, cx, Field, Notice } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { slugify } from "@/lib/format";
import type { ProductInput } from "@/lib/validation";
import { saveProduct } from "@/server/actions/admin";
import { Panel } from "./kit";
import { UploadButton } from "./upload";

type Row = Omit<ProductInput["variants"][number], "priceCents"> & { price: string; key: string };
type Form = Omit<ProductInput, "variants" | "compareAtCents"> & { compareAt: string; variants: Row[] };
const toDollars = (cents: number | null) => (cents === null ? "" : (cents / 100).toFixed(2));
const toCents = (text: string) => Math.round(Number(text) * 100);
let counter = 0;
const blankRow = (like?: Row): Row => ({ key: `new-${++counter}`, sku: "", size: "", color: "", colorHex: "", price: like?.price ?? "", stock: 0, lowStockAt: like?.lowStockAt ?? 5, isActive: true });

export function ProductForm({ id, initial, categories }: { id: string | null; initial: ProductInput | null; categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [saving, start] = useTransition();
  const [problem, setProblem] = useState<{ error: string; fields: Record<string, string> } | null>(null);
  const [slugTouched, setSlugTouched] = useState(!!id);
  const [form, setForm] = useState<Form>(() => initial
    ? { ...initial, compareAt: toDollars(initial.compareAtCents), variants: initial.variants.map(({ priceCents, ...v }) => ({ ...v, price: toDollars(priceCents), key: v.id! })) }
    : { name: "", slug: "", summary: "", description: "", material: "", care: "", dimensions: "", keywords: "", categoryId: "", status: "DRAFT", isFeatured: false, compareAt: "", images: [], variants: [blankRow()] });
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setRow = (key: string, patch: Partial<Row>) => setForm((f) => ({ ...f, variants: f.variants.map((v) => (v.key === key ? { ...v, ...patch } : v)) }));
  const moveImage = (i: number, by: number) => setForm((f) => { const images = [...f.images]; const [x] = images.splice(i, 1); images.splice(i + by, 0, x!); return { ...f, images }; });
  const errors = problem?.fields ?? {};
  const colors = [...new Set(form.variants.map((v) => v.color.trim()).filter(Boolean))];
  const text = (name: "name" | "slug" | "summary" | "material" | "care" | "dimensions" | "keywords", label: string, props: Partial<ComponentProps<typeof Field>> = {}) => <Field label={label} name={name} value={form[name]} onChange={(e) => set(name, e.target.value)} error={errors[name]} {...props} />;

  function submit(e: FormEvent) {
    e.preventDefault();
    const { compareAt, variants, ...rest } = form;
    start(async () => {
      const result = await saveProduct(id, {
        ...rest, compareAtCents: compareAt.trim() ? toCents(compareAt) : null,
        variants: variants.map(({ price, key: _key, ...v }) => ({ ...v, size: v.size.trim(), color: v.color.trim(), priceCents: price.trim() ? toCents(price) : 0 })),
      }).catch(() => ({ ok: false as const, error: "We couldn’t reach the server. Your changes are still here.", fields: undefined }));
      if (!result.ok) { setProblem({ error: result.error, fields: result.fields ?? {} }); window.scrollTo({ top: 0 }); return; }
      setProblem(null);
      toast(result.message ?? "Product saved.");
      if (id) router.refresh(); else router.replace(`/admin/products/${result.data.id}`);
    });
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 items-start gap-5 pb-24 lg:grid-cols-[1fr_300px]" noValidate>
      <div className="grid min-w-0 grid-cols-1 gap-5">
        {problem && <Notice>{problem.error}</Notice>}
        <Panel title="Details">
          <div className="grid gap-4">
            <Field label="Name" name="name" maxLength={120} value={form.name} error={errors.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value, slug: slugTouched ? f.slug : slugify(e.target.value) }))} />
            {text("slug", "Web address", { maxLength: 160, hint: `/product/${form.slug || "…"}`, onChange: (e) => { setSlugTouched(true); set("slug", e.target.value); } })}
            {text("summary", "One-line summary", { maxLength: 220 })}
            <Field label="Description" name="description" error={errors.description}><textarea id="description" name="description" rows={6} maxLength={5000} value={form.description} aria-invalid={!!errors.description} onChange={(e) => set("description", e.target.value)} className="field h-auto py-2.5" /></Field>
            <div className="grid gap-4 sm:grid-cols-2">{text("material", "Material", { maxLength: 200 })}{text("dimensions", "Dimensions", { maxLength: 200 })}{text("care", "Care", { maxLength: 300 })}{text("keywords", "Extra search words", { maxLength: 300 })}</div>
          </div>
        </Panel>
        <Panel title="Images" aside={<UploadButton multiple onUploaded={(url) => setForm((f) => ({ ...f, images: [...f.images, { url, alt: f.name, color: "" }] }))} />}>
          {errors.images && <Notice className="mb-4">{errors.images}</Notice>}
          {form.images.length === 0 ? <p className="text-[15px] text-soft">No images yet. The first one is used in listings. Tall 4:5 pictures fit best.</p> : (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {form.images.map((img, i) => (
                <li key={img.url} className="grid gap-2">
                  <div className="relative aspect-4/5 bg-mist"><Image src={img.url} alt={img.alt} fill sizes="220px" className="object-cover" /></div>
                  <div className="flex justify-between">
                    <span className="flex"><IconButton label={`Move image ${i + 1} earlier`} disabled={i === 0} onClick={() => moveImage(i, -1)}><ArrowLeft size={17} /></IconButton><IconButton label={`Move image ${i + 1} later`} disabled={i === form.images.length - 1} onClick={() => moveImage(i, 1)}><ArrowRight size={17} /></IconButton></span>
                    <IconButton label={`Remove image ${i + 1}`} onClick={() => set("images", form.images.filter((x) => x !== img))}><Trash2 size={17} /></IconButton>
                  </div>
                  <input aria-label={`Description of image ${i + 1}`} placeholder="Describe the picture" maxLength={200} value={img.alt} onChange={(e) => set("images", form.images.map((x) => (x === img ? { ...x, alt: e.target.value } : x)))} className="field h-9 text-sm" />
                  <select aria-label={`Colour shown in image ${i + 1}`} value={img.color} onChange={(e) => set("images", form.images.map((x) => (x === img ? { ...x, color: e.target.value } : x)))} className="field h-9 text-sm"><option value="">All colours</option>{[...new Set([...colors, img.color].filter(Boolean))].map((c) => <option key={c}>{c}</option>)}</select>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Variants" aside={<Button variant="secondary" size="sm" onClick={() => set("variants", [...form.variants, blankRow(form.variants.at(-1))])}><Plus size={17} aria-hidden />Add variant</Button>}>
          {(errors.variants || Object.keys(errors).some((k) => k.startsWith("variants."))) && <Notice className="mb-4">{errors.variants ?? Object.entries(errors).filter(([k]) => k.startsWith("variants.")).map(([k, v]) => `Row ${Number(k.split(".")[1]) + 1}: ${v}`)[0]}</Notice>}
          <p className="mb-4 text-sm text-soft">Leave size or colour empty if the product doesn’t have them. {id && <>Change stock on the <Link href={`/admin/inventory?q=${encodeURIComponent(form.name)}`} className="underline underline-offset-4">inventory page</Link>.</>}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm"><thead className="text-soft"><tr>{["Colour", "", "Size", "SKU", "Price ($)", "Stock", "Warn at", "On", ""].map((h, i) => <th key={i} className="pr-2 pb-2 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {form.variants.map((v, i) => {
                  const cell = "field h-9 px-2 text-sm";
                  const n = i + 1;
                  return (
                    <tr key={v.key} className={cx(!v.isActive && "opacity-60")}>
                      <td className="pr-2 pb-2"><input aria-label={`Colour, row ${n}`} maxLength={40} value={v.color} onChange={(e) => setRow(v.key, { color: e.target.value })} className={cx(cell, "min-w-24")} /></td>
                      <td className="pr-2 pb-2"><input aria-label={`Swatch, row ${n}`} type="color" value={v.colorHex || "#cccccc"} onChange={(e) => setRow(v.key, { colorHex: e.target.value })} className="h-9 w-9 cursor-pointer rounded border border-line" /></td>
                      <td className="pr-2 pb-2"><input aria-label={`Size, row ${n}`} maxLength={40} value={v.size} onChange={(e) => setRow(v.key, { size: e.target.value })} className={cx(cell, "min-w-20")} /></td>
                      <td className="pr-2 pb-2"><input aria-label={`SKU, row ${n}`} maxLength={60} value={v.sku} onChange={(e) => setRow(v.key, { sku: e.target.value })} className={cx(cell, "min-w-28")} /></td>
                      <td className="pr-2 pb-2"><input aria-label={`Price, row ${n}`} type="number" min={0.5} step="0.01" value={v.price} onChange={(e) => setRow(v.key, { price: e.target.value })} className={cx(cell, "w-24")} /></td>
                      <td className="pr-2 pb-2"><input aria-label={`Stock, row ${n}`} type="number" min={0} value={v.stock} disabled={!!v.id} onChange={(e) => setRow(v.key, { stock: Math.trunc(Number(e.target.value)) })} className={cx(cell, "w-18")} /></td>
                      <td className="pr-2 pb-2"><input aria-label={`Low stock warning, row ${n}`} type="number" min={0} value={v.lowStockAt} onChange={(e) => setRow(v.key, { lowStockAt: Math.trunc(Number(e.target.value)) })} className={cx(cell, "w-16")} /></td>
                      <td className="pr-2 pb-2"><input aria-label={`On sale, row ${n}`} type="checkbox" checked={v.isActive} onChange={(e) => setRow(v.key, { isActive: e.target.checked })} className="size-5 accent-wine" /></td>
                      <td className="pb-2"><IconButton label={`Remove row ${n}`} disabled={form.variants.length === 1} onClick={() => set("variants", form.variants.filter((x) => x !== v))}><Trash2 size={17} /></IconButton></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      <div className="grid gap-5 lg:sticky lg:top-6">
        <Panel>
          <div className="grid gap-4">
            <Field label="Status" name="status" hint="Only live products appear in the store."><select id="status" value={form.status} onChange={(e) => set("status", e.target.value as Form["status"])} className="field"><option value="DRAFT">Draft</option><option value="ACTIVE">Live</option><option value="ARCHIVED">Archived</option></select></Field>
            <Field label="Category" name="categoryId" error={errors.categoryId}><select id="categoryId" value={form.categoryId} aria-invalid={!!errors.categoryId} onChange={(e) => set("categoryId", e.target.value)} className="field"><option value="">Choose…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Original price ($)" name="compareAt" type="number" min={0} step="0.01" value={form.compareAt} onChange={(e) => set("compareAt", e.target.value)} error={errors.compareAtCents} hint="Shown crossed out. Leave empty if it’s not on sale." />
            <label className="flex cursor-pointer items-center gap-3 text-[15px]"><input type="checkbox" checked={form.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} className="size-5 accent-wine" />Show on the homepage</label>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : id ? "Save product" : "Add product"}</Button>
          </div>
        </Panel>
      </div>
    </form>
  );
}

const IconButton = ({ label, ...props }: ComponentProps<"button"> & { label: string }) => <button type="button" aria-label={label} title={label} className="grid size-9 place-items-center rounded-full hover:bg-mist disabled:opacity-30" {...props} />;
