import { z } from "zod";
import { COUNTRIES, type CountryCode } from "./shipping";

const text = (max: number, required?: string) => {
  const base = z.string().trim().max(max, `Keep this under ${max} characters.`);
  return required ? base.min(1, required) : base;
};

export const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address."));
export const newPassword = z.string().min(10, "Use at least 10 characters.").max(128, "Use at most 128 characters.");

export const registerSchema = z.object({ name: text(100, "Enter your name."), email, password: newPassword });
export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password.").max(128) });
export const profileSchema = z.object({ name: text(100, "Enter your name."), email });

export const addressSchema = z.object({
  fullName: text(100, "Enter the recipient’s name."),
  line1: text(150, "Enter a street address."),
  line2: text(150).default(""),
  city: text(100, "Enter a city."),
  region: text(100).default(""),
  postalCode: text(20, "Enter a postal code."),
  country: z.enum(Object.keys(COUNTRIES) as [CountryCode, ...CountryCode[]], "Choose a country."),
  phone: text(30).regex(/^[0-9+()\-.\s]*$/, "Use only digits, spaces and + ( ) - .").default(""),
});
export type AddressInput = z.infer<typeof addressSchema>;

export const MAX_PER_LINE = 20;
export const cartItemsSchema = z
  .array(z.object({ variantId: z.string().min(1).max(40), quantity: z.number().int().min(1).max(MAX_PER_LINE) }))
  .max(50)
  .transform((items) => [...new Map(items.map((i) => [i.variantId, i])).values()]);
export type CartInput = z.infer<typeof cartItemsSchema>;

export const promoText = z.string().trim().toUpperCase().max(30);

export const checkoutSchema = z.object({
  email,
  address: addressSchema,
  shippingMethod: z.enum(["STANDARD", "EXPRESS"]),
  promoCode: promoText.default(""),
  saveAddress: z.boolean().default(false),
  items: cartItemsSchema.refine((items) => items.length > 0, "Your bag is empty."),
  expectedTotalCents: z.number().int().min(0),
});

// ── Admin ──

const cents = z.number().int().min(0).max(100_000_00);

export const productSchema = z
  .object({
    name: text(120, "Enter a product name."),
    slug: text(160, "Enter a web address.").regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens."),
    summary: text(220, "Enter a one-line summary."),
    description: text(5000, "Enter a description."),
    material: text(200),
    care: text(300),
    dimensions: text(200),
    keywords: text(300),
    categoryId: z.string().min(1, "Choose a category."),
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]),
    isFeatured: z.boolean(),
    compareAtCents: cents.nullable(),
    variants: z
      .array(
        z.object({
          id: z.string().optional(),
          sku: text(60, "Every variant needs a SKU.").regex(/^[A-Za-z0-9._-]+$/, "SKUs can use letters, numbers, dots, dashes and underscores."),
          size: text(40),
          color: text(40),
          colorHex: z.string().regex(/^(#[0-9a-fA-F]{6})?$/, "Pick a valid colour."),
          priceCents: cents.min(50, "Prices must be at least $0.50."),
          stock: z.number().int().min(0, "Stock can’t be negative.").max(100_000),
          lowStockAt: z.number().int().min(0).max(10_000),
          isActive: z.boolean(),
        }),
      )
      .min(1, "Add at least one variant.")
      .max(60),
    images: z
      .array(z.object({ url: z.string().regex(/^\/(images|uploads)\/[A-Za-z0-9/_.-]+$/, "Unknown image address."), alt: text(200), color: text(40) }))
      .max(20),
  })
  .superRefine((p, ctx) => {
    const options = p.variants.map((v) => `${v.size.toLowerCase()}|${v.color.toLowerCase()}`);
    if (new Set(options).size !== options.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "Two variants have the same size and colour." });
    const skus = p.variants.map((v) => v.sku.toLowerCase());
    if (new Set(skus).size !== skus.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "Two variants share a SKU." });
    if (p.status === "ACTIVE" && p.images.length === 0) ctx.addIssue({ code: "custom", path: ["images"], message: "Add an image before publishing." });
    if (p.status === "ACTIVE" && !p.variants.some((v) => v.isActive)) ctx.addIssue({ code: "custom", path: ["variants"], message: "Turn on at least one variant before publishing." });
  });
export type ProductInput = z.infer<typeof productSchema>;

export const categorySchema = z.object({
  name: text(80, "Enter a category name."),
  slug: text(120, "Enter a web address.").regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens."),
  description: text(500),
  imageUrl: z.string().regex(/^(\/(images|uploads)\/[A-Za-z0-9/_.-]+)?$/, "Unknown image address."),
  sortOrder: z.coerce.number().int().min(0).max(999),
  isActive: z.boolean(),
});

export const promoSchema = z
  .object({
    code: promoText.min(3, "Use at least 3 characters.").regex(/^[A-Z0-9-]+$/, "Use letters, numbers and dashes."),
    description: text(160),
    type: z.enum(["PERCENT", "FIXED", "FREE_SHIPPING"]),
    value: z.number().int().min(0),
    minSubtotalCents: cents,
    maxRedemptions: z.number().int().min(1).nullable(),
    startsAt: z.date().nullable(),
    endsAt: z.date().nullable(),
    isActive: z.boolean(),
    showInBanner: z.boolean(),
  })
  .superRefine((p, ctx) => {
    if (p.type === "PERCENT" && (p.value < 1 || p.value > 100)) ctx.addIssue({ code: "custom", path: ["value"], message: "Enter a percentage from 1 to 100." });
    if (p.type === "FIXED" && p.value < 1) ctx.addIssue({ code: "custom", path: ["value"], message: "Enter an amount above zero." });
    if (p.startsAt && p.endsAt && p.endsAt <= p.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "The end date must be after the start date." });
  });

// ── Results shared by every server action ──

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fields?: Record<string, string> };

export function invalid(error: z.ZodError): { ok: false; error: string; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) fields[issue.path.join(".") || "form"] ??= issue.message;
  return { ok: false, error: error.issues[0]?.message ?? "Check the form and try again.", fields };
}
