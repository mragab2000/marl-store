import { expect, test } from "@playwright/test";
import { STAND_IN } from "../test-env";
import { addToBag, bag, continueToPayment, db, fillAddress, setStock, signIn, stockOf } from "./helpers";

test.beforeAll(async () => { await db.productVariant.updateMany({ data: { stock: 30 } }); });

test("finds products by search, colour, size, price and sort", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("searchbox").fill("vases");
  await page.getByRole("searchbox").press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Results for “vases”");
  await expect(page.getByRole("article")).toHaveCount(3);

  await page.goto("/shop");
  await expect(page.getByText("24 products")).toBeVisible();
  const filters = page.getByRole("complementary", { name: "Filters" });
  await filters.getByLabel("Cobalt").check({ force: true });
  await expect(page).toHaveURL(/color=Cobalt/);
  await expect(page.getByText("9 products")).toBeVisible();
  await filters.getByLabel("Highest price in dollars").fill("60");
  await filters.getByRole("button", { name: "Go" }).click();
  await expect(page).toHaveURL(/max=60/);
  await page.getByLabel("Sort by").selectOption("price-asc");
  await expect(page).toHaveURL(/sort=price-asc/);
  await expect(page.getByRole("article").first()).toContainText("Big mug, pair");
  await filters.getByRole("link", { name: "Clear filters" }).click();
  await expect(page.getByText("24 products")).toBeVisible();
  await filters.getByLabel("42 cm").check({ force: true });
  await expect(page.getByText("1 product", { exact: true })).toBeVisible();

  await page.goto("/shop?page=2");
  await expect(page.getByRole("article")).toHaveCount(12);
  await page.goto("/shop?q=zzzz");
  await expect(page.getByText("Nothing matches “zzzz”")).toBeVisible();
});

test("changes price, photo and stock message with the variant", async ({ page }) => {
  await setStock("BOBLAM-MOS-LARGE", 2);
  await page.goto("/product/bobbin-lamp?color=Moss");
  await expect(page.getByTestId("price")).toContainText("$118");
  await page.getByLabel("Large").check({ force: true });
  await expect(page.getByTestId("price")).toContainText("$165");
  await expect(page.getByText("Only 2 left")).toBeVisible();
  await expect(page.getByRole("img", { name: "Bobbin lamp in moss", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "One more" }).click();
  await expect(page.getByRole("button", { name: "One more" })).toBeDisabled();
  await page.getByRole("radio", { name: "Sky" }).check({ force: true });
  await expect(page).toHaveURL(/color=Sky/);
  await setStock("BOBLAM-MOS-LARGE", 0);
  await page.goto("/product/bobbin-lamp?color=Moss");
  await page.getByLabel("Large").check({ force: true });
  await expect(page.getByRole("button", { name: "Sold out" })).toBeDisabled();
});

test("updates, removes and remembers the bag, and applies promo codes", async ({ page }) => {
  await addToBag(page, "/product/loop-vase?color=Cobalt");
  await bag(page).getByRole("button", { name: "One more" }).click();
  await expect(bag(page).getByText("Your order ships free")).toBeVisible();
  await bag(page).getByRole("link", { name: "View bag" }).click();
  await expect(page.getByTestId("total")).toHaveText("$128.00");
  await page.getByLabel("Promo code").fill("nope");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("That code isn’t valid.")).toBeVisible();
  await page.getByLabel("Promo code").fill("summer25");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("That code has expired.")).toBeVisible();
  await page.getByLabel("Promo code").fill("hello10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByTestId("total")).toHaveText("$115.20");
  await page.reload();
  await expect(page.getByTestId("total")).toHaveText("$115.20");
  // Stock drops while it sits in the bag.
  await setStock("LOOVAS-COB", 1);
  await page.reload();
  await expect(page.getByText(/Only 1 of Loop vase/)).toBeVisible();
  await page.getByRole("button", { name: /Remove Loop vase/ }).click();
  await expect(page.getByText("Your bag is empty").first()).toBeVisible();
  await setStock("LOOVAS-COB", 30);
});

test("guest checks out, pays, and gets a private order page", async ({ page, browser }) => {
  const before = await stockOf("PLACLO-BUT");
  await addToBag(page, "/product/plain-clock?color=Butter");
  await bag(page).getByRole("link", { name: "Check out" }).click();
  await fillAddress(page, "robin@test.example");
  await page.getByRole("radio", { name: /Express/ }).check();
  await expect(page.getByTestId("total")).toHaveText("$87.00");
  await continueToPayment(page);
  await expect(page.locator("#total")).toHaveText("$87.00");
  expect(await stockOf("PLACLO-BUT")).toBe(before - 1);
  await page.getByRole("button", { name: "Pay now" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Thanks, your order is in");
  await expect(page.getByRole("button", { name: "Bag, 0 items" })).toBeVisible();
  await expect(page.getByText("robin@test.example").first()).toBeVisible();
  const order = await db.order.findFirstOrThrow({ where: { email: "robin@test.example" } });
  expect(order).toMatchObject({ status: "PAID", totalCents: 8700, userId: null });
  const stranger = await browser.newPage();
  expect((await stranger.goto(`/order/${order.accessToken.slice(0, -1)}x`))?.status()).toBe(404);
  await stranger.close();
});

test("leaving the payment page frees the stock and keeps the bag", async ({ page }) => {
  const before = await stockOf("LOOHANTRA-SKY");
  await addToBag(page, "/product/loop-handle-tray?color=Sky");
  await page.goto("/checkout");
  await fillAddress(page, "leaver@test.example");
  await continueToPayment(page);
  expect(await stockOf("LOOHANTRA-SKY")).toBe(before - 1);
  await page.getByRole("link", { name: "Go back" }).click();
  await expect(page.getByText("You left the payment page, so nothing was charged.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Bag, 1 item" })).toBeVisible();
  expect(await stockOf("LOOHANTRA-SKY")).toBe(before);
});

test("confirms the order from Stripe directly when the webhook never arrives", async ({ page, request }) => {
  await request.post(`http://localhost:${STAND_IN}/_test/mute`, { data: "1" });
  await addToBag(page, "/product/gourd-vase?color=Moss");
  await page.goto("/checkout");
  await fillAddress(page, "nohook@test.example");
  await continueToPayment(page);
  await page.getByRole("button", { name: "Pay now" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Thanks, your order is in");
  await request.post(`http://localhost:${STAND_IN}/_test/mute`, { data: "0" });
});

test("shows a clear message when something sells out at the last second", async ({ page }) => {
  await addToBag(page, "/product/espresso-set?color=Ink");
  await page.goto("/checkout");
  await fillAddress(page, "late@test.example");
  await expect(page.getByTestId("total")).toHaveText("$49.00");
  await setStock("ESPSET-INK", 0);
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "has sold out" })).toBeVisible();
  await setStock("ESPSET-INK", 30);
});

test("registers, saves things, shops, and sees the order in the account", async ({ page }) => {
  await addToBag(page, "/product/carafe-and-glass?color=Sky");
  await page.goto("/register?next=/checkout");
  await page.getByLabel("Name").fill("Noa Berg");
  await page.getByLabel("Email").fill("noa@test.example");
  await page.getByLabel("Password").fill("noa likes lamps");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/checkout");
  await expect(page.getByLabel("Email")).toHaveValue("noa@test.example");
  await fillAddress(page);
  await continueToPayment(page);
  await page.getByRole("button", { name: "Pay now" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Thanks, your order is in");

  await page.goto("/account");
  await page.getByRole("link", { name: /M-/ }).click();
  await expect(page.getByRole("heading", { name: /^Order M-/ })).toBeVisible();
  await expect(page.getByRole("list", { name: "Order progress" })).toBeVisible();
  await page.goto("/account/addresses");
  await expect(page.getByText("9 Quay Street")).toBeVisible(); // Saved during checkout.
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("City").fill("Salem");
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page.getByText("Salem MA 02110")).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete address" }).click();
  await expect(page.getByText("No saved addresses")).toBeVisible();
});

test("keeps a wishlist", async ({ page }) => {
  await page.goto("/product/milking-stool");
  await page.getByRole("button", { name: "Save Milking stool to wishlist" }).click();
  await page.waitForURL(/\/login\?next=/);
  await signIn(page, "customer");
  await page.goto("/product/milking-stool");
  await page.getByRole("button", { name: "Save Milking stool to wishlist" }).click();
  await expect(page.getByText("Saved to your wishlist")).toBeVisible();
  await page.goto("/wishlist");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Remove Milking stool from wishlist" }).click();
  await expect(page.getByText("Nothing saved yet")).toBeVisible();
});

test("carries the bag between devices and clears it at sign-out", async ({ page, browser }) => {
  await signIn(page, "customer");
  await addToBag(page, "/product/dome-table-lamp?color=Butter");
  await expect.poll(() => db.cartItem.count({ where: { variant: { sku: "DOMTABLAM-BUT" } } })).toBe(1);
  const other = await (await browser.newContext()).newPage();
  await addToBag(other, "/product/big-mug-pair?color=Moss");
  await signIn(other, "customer");
  await expect(other.getByRole("button", { name: "Bag, 2 items" })).toBeVisible();
  await other.getByRole("navigation", { name: "Account", exact: true }).first().getByRole("button", { name: "Sign out" }).click();
  await other.waitForURL(/signedout/);
  await expect(other.getByRole("button", { name: "Bag, 0 items" })).toBeVisible();
  await other.close();
  await db.cartItem.deleteMany({});
});

test("keeps an item added while the saved bag is still loading", async ({ page }) => {
  await signIn(page, "customer");
  // Hold back the first sync until after the click.
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  let first = true;
  await page.route("**/product/**", async (route) => {
    if (route.request().method() === "POST" && first) { first = false; await held; }
    await route.continue();
  });
  await addToBag(page, "/product/plain-clock?color=Cobalt");
  const answered = page.waitForResponse((r) => r.request().method() === "POST");
  release();
  await answered;
  await page.waitForTimeout(500);
  await expect(bag(page).getByText("Plain clock")).toBeVisible();
  await db.cartItem.deleteMany({});
});

test("resets a password with a single-use link and signs out other devices", async ({ page }) => {
  const { createHash } = await import("node:crypto");
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill("noa@test.example");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("a reset link is on its way")).toBeVisible();
  const user = await db.user.findUniqueOrThrow({ where: { email: "noa@test.example" } });
  expect(await db.passwordResetToken.count({ where: { userId: user.id } })).toBe(1);
  // Only a hash is stored, so plant a known token to follow the emailed link.
  await db.passwordResetToken.create({ data: { id: createHash("sha256").update("known-token").digest("hex"), userId: user.id, expiresAt: new Date(Date.now() + 60_000) } });
  await page.goto("/reset-password?token=known-token");
  await page.getByLabel("New password").fill("a brand new secret");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Password changed. Sign in with your new one.")).toBeVisible();
  expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
  await page.goto("/reset-password?token=known-token");
  await page.getByLabel("New password").fill("another new secret");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("This link has expired or was already used.")).toBeVisible();
});

test("changes profile details and password", async ({ page }) => {
  await signIn(page, "customer");
  await page.goto("/account/settings");
  await page.getByLabel("Name").fill("Dana W");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Details saved.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hello, Dana");
  await page.getByLabel("Current password").fill("wrong password");
  await page.getByLabel("New password").fill("something else entirely");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your current password isn’t right.")).toBeVisible();
});
