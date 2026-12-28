import { describe, expect, it } from "vitest";
import { slugify } from "@/lib/format";
import { cartItemsSchema, checkoutSchema, productSchema, registerSchema } from "@/lib/validation";
import { safeNext } from "@/server/auth";
import { booleanQuery, parseFilters } from "@/server/catalog";
import { hashPassword, verifyPassword } from "@/server/password";
import { databaseUrl } from "@/lib/db-url";

describe("passwords", () => {
  it("verifies the right password only", async () => {
    const hash = await hashPassword("a long passphrase");
    expect(hash).not.toContain("passphrase");
    expect(await verifyPassword("a long passphrase", hash)).toBe(true);
    expect(await verifyPassword("a long passphrasE", hash)).toBe(false);
    expect(await hashPassword("a long passphrase")).not.toBe(hash);
  });
  it("never matches a malformed hash", async () => expect(await verifyPassword("disabled", "disabled")).toBe(false));
});

describe("safeNext", () => {
  it("keeps paths on this site", () => expect(safeNext("/checkout?x=1")).toBe("/checkout?x=1"));
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/a b", "/a\\b", undefined, 5])("rejects %s", (value) => expect(safeNext(value, "/safe")).toBe("/safe"));
});

describe("search and filters", () => {
  it("strips operators and plurals", () => expect(booleanQuery('Dome lamps" +-(@~*')).toBe("+dome* +lamp*"));
  it("drops stopwords and short words", () => expect(booleanQuery("the la to")).toBe(""));
  it("survives nonsense in the address", () => expect(parseFilters({ page: "-4", min: "abc", max: "1e999", sort: "drop", color: ["Sky", "Ink"] })).toMatchObject({ page: 1, minCents: null, maxCents: null, sort: "featured", colors: ["Sky", "Ink"] }));
});

describe("input validation", () => {
  it("normalises email", () => expect(registerSchema.parse({ name: " Ana ", email: " ANA@Example.com ", password: "long enough 1" })).toMatchObject({ name: "Ana", email: "ana@example.com" }));
  it("requires 10 characters in a password", () => expect(registerSchema.safeParse({ name: "A", email: "a@b.co", password: "short" }).success).toBe(false));
  it.each([0, -1, 1.5, 21, "2"])("rejects a quantity of %s", (quantity) => expect(cartItemsSchema.safeParse([{ variantId: "a", quantity }]).success).toBe(false));
  it("needs something in the bag", () => expect(checkoutSchema.safeParse({ items: [] }).success).toBe(false));
  it("only accepts images from this store", () => {
    const result = productSchema.safeParse({ images: [{ url: "https://evil.example/x.png", alt: "", color: "" }, { url: "/uploads/../../.env", alt: "", color: "" }] });
    expect(result.error?.issues.filter((i) => i.path[0] === "images")).toHaveLength(1);
  });
});

it("makes tidy slugs", () => expect(slugify("  Café & Crème: N°2! ")).toBe("cafe-creme-n-2"));

describe("databaseUrl", () => {
  it("allows key retrieval on this machine and Railway's private network", () => {
    expect(databaseUrl("mysql://u:p%40ss@127.0.0.1:3306/x")).toContain("allowPublicKeyRetrieval=true");
    expect(databaseUrl("mysql://u:p%40ss@mysql.railway.internal:3306/railway")).toBe("mysql://u:p%40ss@mysql.railway.internal:3306/railway?allowPublicKeyRetrieval=true");
  });
  it.each(["db.example.com", "x.proxy.rlwy.net", "railway.internal.example.com", "fakerailway.internal"])("leaves %s alone", (host) => {
    expect(databaseUrl(`mysql://u:p@${host}:3306/x`)).not.toContain("allowPublicKeyRetrieval");
  });
  it("keeps a choice made in the address", () => {
    expect(databaseUrl("mysql://u:p@mysql.railway.internal:3306/x?allowPublicKeyRetrieval=false")).toContain("allowPublicKeyRetrieval=false");
  });
});
