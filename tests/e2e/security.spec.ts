import { expect, test } from "@playwright/test";
import Stripe from "stripe";
import { env } from "../test-env";
import { db, signIn } from "./helpers";

const ADMIN_PAGES = ["", "/orders", "/products", "/products/new", "/inventory", "/categories", "/customers", "/promos"].map((p) => `/admin${p}`);

test("keeps visitors and customers out of the admin", async ({ page }) => {
  for (const path of ADMIN_PAGES) { await page.goto(path); await expect(page).toHaveURL(/\/login\?next=/); }
  await signIn(page, "customer");
  for (const path of ADMIN_PAGES) { await page.goto(path); expect(new URL(page.url()).pathname).toBe("/"); }
});

test("rejects admin actions and uploads from customers", async ({ page, browser }) => {
  // Record a real admin action, then replay it with a customer's session.
  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, "admin");
  await admin.goto("/admin/promos");
  const sent = admin.waitForRequest((r) => r.method() === "POST" && !!r.headers()["next-action"]);
  await admin.getByRole("row", { name: /TAKE20/ }).getByRole("button", { name: "Delete" }).click();
  await admin.route("**/admin/promos", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await admin.getByRole("button", { name: "Delete code" }).click();
  const original = await sent;
  await admin.close();

  await signIn(page, "customer");
  const replay = await page.request.post("/", { headers: { "next-action": original.headers()["next-action"]!, "content-type": original.headers()["content-type"]!, origin: env.APP_URL }, data: original.postDataBuffer()! });
  expect(await replay.text()).toContain("You need to be signed in as an administrator.");
  expect(await db.promoCode.count({ where: { code: "TAKE20" } })).toBe(1);

  const upload = { multipart: { file: { name: "x.png", mimeType: "image/png", buffer: Buffer.from("x") } } };
  expect((await page.request.post("/api/admin/uploads", { ...upload, headers: { origin: env.APP_URL } })).status()).toBe(403);
  expect((await page.request.post("/api/admin/uploads", { ...upload, headers: { origin: "https://evil.example" } })).status()).toBe(403);
});

test("hides other people's orders", async ({ page }) => {
  await signIn(page, "customer");
  const other = await db.order.findFirstOrThrow({ where: { email: { not: "customer@test.example" }, userId: { not: null } } });
  await page.goto(`/account/orders/${other.number}`);
  await expect(page.getByRole("heading", { name: "We can’t find that page" })).toBeVisible();
});

test("only accepts correctly signed webhooks", async ({ request }) => {
  const payload = JSON.stringify({ id: "evt_1", object: "event", type: "checkout.session.completed", data: { object: { id: "cs_x" } } });
  const url = "/api/stripe/webhook";
  const forged = new Stripe("sk_test_x").webhooks.generateTestHeaderString({ payload, secret: "whsec_wrong" });
  const real = new Stripe("sk_test_x").webhooks.generateTestHeaderString({ payload, secret: env.STRIPE_WEBHOOK_SECRET });
  expect((await request.post(url, { data: payload })).status()).toBe(400);
  expect((await request.post(url, { data: payload, headers: { "stripe-signature": forged } })).status()).toBe(400);
  expect((await request.post(url, { data: payload, headers: { "stripe-signature": real, "content-type": "application/json" } })).status()).toBe(200);
});

test("won't redirect to another site after sign-in", async ({ page }) => {
  await page.goto("/login?next=https://evil.example/");
  await page.getByLabel("Email").fill("customer@test.example");
  await page.getByLabel("Password").fill("correct horse battery");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/account");
});

test("sets a hardened cookie and security headers", async ({ page, context }) => {
  await signIn(page, "customer");
  const cookie = (await context.cookies()).find((c) => c.name === "marl_session")!;
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  expect(await db.session.count({ where: { id: cookie.value } })).toBe(0); // Only a hash is stored.
  const headers = (await page.goto("/"))!.headers();
  expect(headers["content-security-policy"]).toMatch(/script-src 'self' 'nonce-/);
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("slows down password guessing", async ({ page }) => {
  for (let i = 0; i < 11; i++) {
    await page.goto("/login");
    await page.getByLabel("Email").fill("target@test.example");
    await page.getByLabel("Password").fill(`guess number ${i}`);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /don’t match|Too many/ })).toBeVisible();
  }
  await expect(page.getByText("Too many attempts.")).toBeVisible();
  await db.rateLimit.deleteMany({});
});
