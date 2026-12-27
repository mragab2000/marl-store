"use client";
import Image from "next/image";
import { useState } from "react";
import { Field } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/confirm";
import { slugify } from "@/lib/format";
import { deleteCategory, saveCategory } from "@/server/actions/admin";
import { Check, EditDialog } from "./edit-dialog";
import { UploadButton } from "./upload";

type Category = { id: string; name: string; slug: string; description: string; imageUrl: string | null; sortOrder: number; isActive: boolean };

export function CategoryDialog({ category: c }: { category?: Category }) {
  return (
    <EditDialog label={c ? "Edit" : "Add a category"} title={c ? `Edit ${c.name}` : "Add a category"} variant={c ? "secondary" : "primary"} size={c ? "sm" : "md"} save={c ? "Save category" : "Add category"} action={saveCategory.bind(null, c?.id ?? null)}
      initial={{ name: c?.name ?? "", slug: c?.slug ?? "", description: c?.description ?? "", imageUrl: c?.imageUrl ?? "", sortOrder: String(c?.sortOrder ?? 0), ...(c?.isActive !== false && { isActive: "on" }) }}>
      {(v, errors) => <Fields v={v} errors={errors} isNew={!c} />}
    </EditDialog>
  );
}

function Fields({ v, errors, isNew }: { v: Record<string, string>; errors: Record<string, string>; isNew: boolean }) {
  const [slug, setSlug] = useState(v.slug ?? "");
  const [touched, setTouched] = useState(!isNew || !!v.slug);
  const [image, setImage] = useState(v.imageUrl ?? "");
  return (
    <>
      <Field label="Name" name="name" required maxLength={80} defaultValue={v.name} error={errors.name} onChange={(e) => !touched && setSlug(slugify(e.target.value))} />
      <Field label="Web address" name="slug" required maxLength={120} value={slug} onChange={(e) => { setTouched(true); setSlug(e.target.value); }} error={errors.slug} hint={`/category/${slug || "…"}`} />
      <Field label="Description" name="description" error={errors.description}><textarea id="description" name="description" rows={2} maxLength={500} defaultValue={v.description} className="field h-auto py-2.5" /></Field>
      <input type="hidden" name="imageUrl" value={image} />
      <div><p className="mb-1.5 text-sm font-semibold">Image</p><div className="flex items-center gap-4">{image && <span className="relative h-16 w-20 bg-mist"><Image src={image} alt="" fill sizes="80px" className="object-cover" /></span>}<UploadButton label={image ? "Replace image" : "Upload image"} onUploaded={setImage} /></div></div>
      <Field label="Position" name="sortOrder" type="number" min={0} max={999} defaultValue={v.sortOrder} error={errors.sortOrder} hint="Lower numbers come first in the menu." />
      <Check name="isActive" label="Show in the store" hint="Hiding a category also hides its products." on={v.isActive === "on"} />
    </>
  );
}

export const DeleteCategory = ({ id, name }: { id: string; name: string }) => <ConfirmButton variant="quiet" label="Delete" title={`Delete ${name}?`} body="A category has to be empty before it can be deleted." confirm="Delete category" action={() => deleteCategory(id)} />;
