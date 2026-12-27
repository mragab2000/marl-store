import "dotenv/config";
import { randomBytes } from "node:crypto";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient, type OrderStatus, type Prisma } from "../src/generated/prisma/client";
import { databaseUrl } from "../src/lib/db-url";
import { calculateTotals } from "../src/lib/pricing";
import { hashPassword } from "../src/server/password";
import { CATEGORIES, COLORS, PRODUCTS } from "./catalog";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing. Copy .env.example to .env first.");
const db = new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl(process.env.DATABASE_URL)) });
const DAY = 86_400_000;
const now = Date.now();

/** Repeatable "random" numbers, so every seed gives the same shop. */
let state = 20_260_101;
function random() {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
}
const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
const image = (name: string, second = false) => `/images/products/${name}${second ? "-2" : ""}.webp`;

async function account(role: "ADMIN" | "CUSTOMER", name: string) {
  const email = (process.env[`SEED_${role}_EMAIL`] || `${role.toLowerCase()}@marl.example`).toLowerCase();
  const given = process.env[`SEED_${role}_PASSWORD`];
  const minimum = role === "ADMIN" ? 12 : 10;
  if (given && given.length < minimum) throw new Error(`SEED_${role}_PASSWORD must be at least ${minimum} characters.`);
  const password = given || randomBytes(12).toString("base64url");
  const user = await db.user.create({ data: { email, name, role, passwordHash: await hashPassword(password), createdAt: new Date(now - 200 * DAY) } });
  console.log(`  ${role === "ADMIN" ? "Admin:   " : "Customer:"} ${email}  password: ${given ? "(from your .env)" : password}`);
  return user;
}

async function main() {
  if (await db.product.count()) {
    console.log("The database already has products, so nothing was changed. Run `npm run db:reset` to start over.");
    return;
  }

  const categoryIds = new Map<string, string>();
  for (const [sortOrder, { image: name, ...c }] of CATEGORIES.entries()) {
    categoryIds.set(c.slug, (await db.category.create({ data: { ...c, sortOrder: sortOrder + 1, imageUrl: image(name) } })).id);
  }

  const stockable: { id: string; productId: string; name: string; sku: string; label: string; price: number; image: string; weight: number; since: number }[] = [];
  for (const p of PRODUCTS) {
    const sizes = Object.entries(p.sizes);
    const code = p.slug.split("-").map((w) => w.slice(0, 3)).join("").toUpperCase().slice(0, 9);
    const createdAt = new Date(now - p.ageDays * DAY);
    const product = await db.product.create({
      data: {
        slug: p.slug, name: p.name, summary: p.summary, description: p.description, material: p.material, dimensions: p.dimensions, care: p.care,
        keywords: `${p.keywords} ${p.colors.join(" ").toLowerCase()}`, categoryId: categoryIds.get(p.category)!, status: "ACTIVE", isFeatured: p.featured ?? false,
        priceCents: Math.min(...sizes.map(([, d]) => d)) * 100, compareAtCents: p.was ? p.was * 100 : null, createdAt,
        images: { create: p.colors.flatMap((color, i) => [false, true].map((second) => ({ url: image(`${p.image}-${color.toLowerCase()}`, second), alt: `${p.name} in ${color.toLowerCase()}${second ? ", close up" : ""}`, color, position: i * 2 + Number(second) }))) },
        variants: {
          create: p.colors.flatMap((color, c) => sizes.map(([size, price], s) => {
            const roll = random();
            const stock = roll < 0.04 ? 0 : roll < 0.13 ? int(1, 5) : int(12, 60);
            return { sku: [code, color.slice(0, 3).toUpperCase(), size && size.replace(/[^A-Za-z0-9]/g, "").toUpperCase()].filter(Boolean).join("-"), size, color, colorHex: COLORS[color], priceCents: price * 100, stock, position: c * sizes.length + s, createdAt };
          })),
        },
      },
      include: { variants: true },
    });
    await db.stockMovement.createMany({ data: product.variants.filter((v) => v.stock).map((v) => ({ variantId: v.id, delta: v.stock, reason: "INITIAL" as const, note: "Opening stock", createdAt })) });
    for (const v of product.variants) stockable.push({ id: v.id, productId: product.id, name: p.name, sku: v.sku, label: [v.color, v.size].filter(Boolean).join(", "), price: v.priceCents, image: image(`${p.image}-${v.color.toLowerCase()}`), weight: p.weight, since: createdAt.getTime() });
  }

  await db.promoCode.createMany({
    data: [
      { code: "HELLO10", description: "10% off your first order", type: "PERCENT", value: 10, showInBanner: true },
      { code: "TAKE20", description: "$20 off orders over $150", type: "FIXED", value: 2000, minSubtotalCents: 15000, maxRedemptions: 500 },
      { code: "FREESHIP", description: "Free standard shipping", type: "FREE_SHIPPING", endsAt: new Date(now + 60 * DAY) },
      { code: "SUMMER25", description: "25% off the summer sale", type: "PERCENT", value: 25, startsAt: new Date(now - 150 * DAY), endsAt: new Date(now - 120 * DAY) },
    ],
  });

  console.log("\nAccounts:");
  await account("ADMIN", "Store Admin");
  const demo = await account("CUSTOMER", "Dana Whitlock");
  await db.address.create({ data: { userId: demo.id, fullName: "Dana Whitlock", line1: "418 Alder Street", line2: "Apartment 3", city: "Portland", region: "OR", postalCode: "97205", country: "US", phone: "", isDefault: true } });

  if (process.env.SEED_SAMPLE_ORDERS === "false") return;

  // Invented shoppers and orders, so the dashboard has something to show.
  const PEOPLE = [["Priya Raman", "US", "Austin", "TX", "78704"], ["Tom Hadley", "GB", "Leeds", "", "LS1 4DY"], ["Ines Carvalho", "ES", "Valencia", "", "46002"], ["Jonas Brandt", "DE", "Hamburg", "", "20357"], ["Mei Okafor", "US", "Chicago", "IL", "60614"], ["Laila Farouk", "EG", "Cairo", "", "11211"], ["Oscar Lindqvist", "SE", "Malmö", "", "211 22"], ["Ruth Abrams", "CA", "Toronto", "ON", "M5V 2T6"], ["Sam Delacroix", "FR", "Lyon", "", "69002"], ["Hana Petrov", "NL", "Utrecht", "", "3511 AB"], ["Will Tanaka", "US", "Seattle", "WA", "98103"], ["Noor Aziz", "AE", "Dubai", "", "00000"]] as const;
  const STREETS = ["Market Street", "Linden Road", "Station Lane", "Harbour Way", "Mill Road", "Orchard Avenue"];
  const users = [];
  for (const [name] of PEOPLE) {
    // No usable password: these accounts exist only as sample data.
    users.push(await db.user.create({ data: { name, email: `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`, passwordHash: "disabled", createdAt: new Date(now - int(100, 190) * DAY) } }));
  }

  const sold = new Map<string, number>();
  const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  let made = 0;
  for (let daysAgo = 179; daysAgo >= 0; daysAgo--) {
    const weekday = new Date(now - daysAgo * DAY).getUTCDay();
    const expected = 0.9 + (179 - daysAgo) / 110 + (weekday === 0 || weekday === 6 ? 0.8 : 0);
    const count = Math.floor(expected + random());
    for (let k = 0; k < count; k++) {
      const placed = daysAgo * DAY + (daysAgo === 0 ? int(1, 60) * 60_000 : int(0, 20) * 3_600_000);
      const paidAt = new Date(now - placed);
      const mine = random() < 0.035;
      const who = int(0, PEOPLE.length - 1);
      const [personName, country, city, region, postalCode] = mine ? (["Dana Whitlock", "US", "Portland", "OR", "97205"] as const) : PEOPLE[who]!;
      const user = mine ? demo : users[who]!;
      const guest = !mine && random() < 0.3;
      const pool = stockable.filter((s) => s.since < paidAt.getTime()).flatMap((s) => Array<typeof s>(s.weight).fill(s));
      const lines = [...new Map(Array.from({ length: pick([1, 1, 1, 2, 2, 3]) }, () => pick(pool)).map((s) => [s.id, s])).values()].map((s) => ({ s, quantity: random() < 0.15 ? 2 : 1 }));
      const subtotal = lines.reduce((n, l) => n + l.s.price * l.quantity, 0);
      const method = random() < 0.2 ? "EXPRESS" : "STANDARD";
      const totals = calculateTotals(subtotal, null, method);
      const roll = random();
      const status: OrderStatus = roll < 0.03 ? "REFUNDED" : daysAgo > 8 ? "DELIVERED" : daysAgo > 3 ? "SHIPPED" : daysAgo > 1 ? "PROCESSING" : "PAID";
      const steps: OrderStatus[] = ["PENDING", "PAID", ...(status === "PROCESSING" ? ["PROCESSING" as const] : status === "SHIPPED" ? ["PROCESSING" as const, "SHIPPED" as const] : status === "DELIVERED" ? ["PROCESSING" as const, "SHIPPED" as const, "DELIVERED" as const] : status === "REFUNDED" ? ["REFUNDED" as const] : [])];
      const offsets: Record<OrderStatus, number> = { PENDING: 0, PAID: 60_000, PROCESSING: 0.6 * DAY, SHIPPED: 2 * DAY, DELIVERED: 5 * DAY, REFUNDED: 0.3 * DAY, CANCELLED: 0 };
      const data: Prisma.OrderCreateInput = {
        number: "M-" + Array.from({ length: 8 }, () => pick([...ALPHABET])).join(""), accessToken: randomBytes(24).toString("base64url"), email: user.email, status, ...totals, shippingMethod: method,
        shipName: personName, shipLine1: mine ? "418 Alder Street" : `${int(2, 180)} ${pick(STREETS)}`, shipCity: city, shipRegion: region, shipPostalCode: postalCode, shipCountry: country, createdAt: new Date(paidAt.getTime() - 60_000), paidAt,
        ...(["SHIPPED", "DELIVERED"].includes(status) && { carrier: pick(["DHL", "UPS", "FedEx"]), trackingNumber: `SAMPLE${int(10_000_000, 99_999_999)}` }),
        ...(!guest && { user: { connect: { id: user.id } } }),
        items: { create: lines.map(({ s, quantity }) => ({ product: { connect: { id: s.productId } }, variant: { connect: { id: s.id } }, name: s.name, sku: s.sku, variantLabel: s.label, imageUrl: s.image, unitPriceCents: s.price, quantity })) },
        events: { create: steps.map((step) => ({ status: step, note: step === "PENDING" ? "Order placed (sample data)" : "", createdAt: new Date(Math.min(now, paidAt.getTime() - 60_000 + offsets[step])) })) },
      };
      await db.order.create({ data });
      if (status !== "REFUNDED") for (const l of lines) sold.set(l.s.productId, (sold.get(l.s.productId) ?? 0) + l.quantity);
      made++;
    }
  }
  for (const [id, unitsSold] of sold) await db.product.update({ where: { id }, data: { unitsSold } });
  console.log(`\nAdded ${PRODUCTS.length} products, ${stockable.length} variants, ${PEOPLE.length} sample customers and ${made} sample orders.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
