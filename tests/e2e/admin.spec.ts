import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { STAND_IN } from "../test-env";
import { addToBag, continueToPayment, db, fillAddress, setStock, signIn, stockOf } from "./helpers";

test.beforeEach(async ({ page }) => signIn(page, "admin"));
const picture = (background: string) => sharp({ create: { width: 800, height: 1000, channels: 3, background } }).png().toBuffer();

test("shows sales figures for each period", async ({ page }) => {
  for (const name of ["Last 7 days", "Last 90 days", "Last 12 months", "Last 30 days"]) {
    await page.getByRole("link", { name }).click();
    await expect(page.getByRole("link", { name })).toHaveAttribute("aria-current", "true");
  }
  const from = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z").getTime() - 29 * 86_400_000;
  const { _sum, _count } = await db.order.aggregate({ where: { paidAt: { gte: new Date(from) }, status: { not: "REFUNDED" } }, _sum: { totalCents: true }, _count: true });
  const text = await page.locator("main dl").innerText();
  expect(text.replace(/,/g, "")).toContain(String(_count));
  expect(text.replace(/,/g, "")).toContain(`$${Number(((_sum.totalCents ?? 0) / 100).toFixed(2))}`.replace(/(\.\d)$/, "$10"));
  await page.getByRole("button", { name: "Show as table" }).click();
  await expect(page.getByRole("columnheader", { name: "Orders" })).toBeVisible();
});

test("adds, edits, publishes and deletes a product with uploaded images", async ({ page }) => {
  await page.goto("/admin/products/new");
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill("Tall jug");
  await expect(page.getByLabel("Web address")).toHaveValue("tall-jug");
  await page.getByLabel("One-line summary").fill("A jug for water or stems.");
  await page.getByLabel("Description", { exact: true }).fill("Pours well.");
  await page.getByLabel("Category").selectOption({ label: "Tableware" });
  await page.getByLabel("Status").selectOption("ACTIVE");
  await page.getByLabel("Colour, row 1").fill("Sky");
  await page.getByLabel("SKU, row 1").fill("TALJUG-SKY");
  await page.getByLabel("Price, row 1").fill("39.50");
  await page.getByLabel("Stock, row 1").fill("7");
  await page.getByLabel("Upload images").setInputFiles([{ name: "a.png", mimeType: "image/png", buffer: await picture("#9cc4df") }, { name: "b.png", mimeType: "image/png", buffer: await picture("#6b1228") }]);
  await expect(page.getByRole("button", { name: "Remove image 2" })).toBeVisible();
  await page.getByRole("button", { name: "Move image 2 earlier" }).click();
  await page.getByRole("button", { name: "Add variant" }).click();
  await page.getByLabel("Colour, row 2").fill("Moss");
  await page.getByLabel("SKU, row 2").fill("TALJUG-MOS");
  await page.getByRole("button", { name: "Add product" }).click();
  await page.waitForURL(/\/admin\/products\/c/);
  await page.goto("/product/tall-jug");
  await expect(page.getByTestId("price")).toHaveText("$39.50");
  await expect.poll(() => page.locator("img[alt='Tall jug']").first().evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);

  const { id } = await db.product.findUniqueOrThrow({ where: { slug: "tall-jug" } });
  await page.goto(`/admin/products/${id}`);
  await page.getByLabel("Price, row 1").fill("32");
  await page.getByLabel("Original price ($)").fill("40");
  // Swapping two SKUs is the awkward case for a unique index.
  await page.getByLabel("SKU, row 1").fill("TALJUG-MOS");
  await page.getByLabel("SKU, row 2").fill("TALJUG-SKY");
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(page.getByText("Product saved.")).toBeVisible();
  await page.goto("/product/tall-jug");
  await expect(page.getByTestId("price")).toContainText("$32$40");

  await page.goto(`/admin/products/${id}`);
  await page.getByLabel("SKU, row 1").fill("LOOVAS-COB");
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(page.getByText(/already used by another product/)).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete product" }).click();
  await page.waitForURL("**/admin/products");
  expect((await page.goto("/product/tall-jug"))?.status()).toBe(404);
});

test("rejects files that only pretend to be images", async ({ page }) => {
  await page.goto("/admin/products/new");
  await page.getByLabel("Upload images").setInputFiles({ name: "evil.png", mimeType: "image/png", buffer: Buffer.from("<script>alert(1)</script>") });
  await expect(page.getByText(/isn’t an image we can read/)).toBeVisible();
});

test("manages categories", async ({ page }) => {
  await page.goto("/admin/categories");
  await page.getByRole("button", { name: "Add a category" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a category" });
  await dialog.getByLabel("Name").fill("Lighting");
  await dialog.getByRole("button", { name: "Add category" }).click();
  await expect(dialog.getByText("Another category already uses that name")).toBeVisible();
  await dialog.getByLabel("Name").fill("Bathroom");
  await dialog.getByLabel("Web address").fill("bathroom");
  await dialog.getByRole("button", { name: "Add category" }).click();
  await expect(page.getByRole("row", { name: /Bathroom/ })).toBeVisible();
  await page.goto("/category/bathroom");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bathroom");
  await page.goto("/admin/categories");
  await page.getByRole("row", { name: /Lighting/ }).getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: "Delete Lighting?" }).getByRole("button", { name: "Delete category" }).click();
  await expect(page.getByText(/Move its 4 products/)).toBeVisible();
  await page.getByRole("row", { name: /Bathroom/ }).getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: "Delete Bathroom?" }).getByRole("button", { name: "Delete category" }).click();
  await expect(page.getByRole("row", { name: /Bathroom/ })).toHaveCount(0);
});

test("adjusts stock and records who did it", async ({ page }) => {
  await setStock("CARANDGLA-BUT", 3);
  await page.goto("/admin/inventory?q=CARANDGLA-BUT");
  await page.getByRole("button", { name: "Adjust" }).click();
  const dialog = page.getByRole("dialog", { name: "Adjust stock" });
  await dialog.getByLabel("Change").selectOption("remove");
  await dialog.getByLabel("How many").fill("9");
  await dialog.getByRole("button", { name: "Save stock" }).click();
  await expect(dialog.getByText("There isn’t that much stock to remove.")).toBeVisible();
  await dialog.getByLabel("Change").selectOption("add");
  await dialog.getByLabel("How many").fill("12");
  await dialog.getByLabel("Reason (optional)").fill("Delivery");
  await dialog.getByRole("button", { name: "Save stock" }).click();
  await expect(page.getByText("Stock is now 15.")).toBeVisible();
  await expect(page.getByText("Adjusted: Delivery by Store Admin")).toBeVisible();
  expect(await stockOf("CARANDGLA-BUT")).toBe(15);
});

test("ships, delivers and refunds an order", async ({ page, request }) => {
  await setStock("CANTRI-MOS", 10);
  await addToBag(page, "/product/candlestick-trio?color=Moss");
  await page.goto("/checkout");
  await fillAddress(page, "parcel@test.example");
  await continueToPayment(page);
  await page.getByRole("button", { name: "Pay now" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Thanks, your order is in");
  const customerPage = page.url();

  await page.goto("/admin/orders?q=parcel@test.example");
  await page.getByRole("link", { name: /^M-/ }).click();
  await page.getByLabel("Move to").selectOption("SHIPPED");
  await page.getByLabel("Carrier (optional)").fill("DHL");
  await page.getByLabel("Tracking number (optional)").fill("JD0146");
  await page.getByRole("button", { name: "Update order" }).click();
  await expect(page.getByText("DHL JD0146")).toBeVisible();
  await page.getByRole("button", { name: "Update order" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Delivered");
  const adminPage = page.url();
  await page.goto(customerPage);
  await expect(page.getByText("JD0146")).toBeVisible();

  await page.goto(adminPage);
  await page.getByRole("button", { name: "Refund order" }).click();
  await page.getByLabel("Put the items back in stock").check();
  await page.getByRole("button", { name: "Refund $59.00" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Refunded");
  expect(await stockOf("CANTRI-MOS")).toBe(10);
  const { refunds } = await (await request.get(`http://localhost:${STAND_IN}/_test/state`)).json();
  expect(refunds.at(-1).amount).toBe(5900);
});

test("creates a promo code that works in the store, then turns it off", async ({ page }) => {
  await page.goto("/admin/promos");
  await page.getByRole("button", { name: "Add a promo code" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a promo code" });
  await dialog.getByLabel("Code", { exact: true }).fill("fiveoff");
  await dialog.getByLabel("Description").fill("$5 off this week");
  await dialog.getByLabel("Discount").selectOption("FIXED");
  await dialog.getByLabel("Amount ($)").fill("5");
  await dialog.getByLabel("Advertise at the top of the store").check();
  await dialog.getByRole("button", { name: "Add code" }).click();
  await expect(page.getByRole("row", { name: /FIVEOFF/ })).toContainText("$5 off");
  await addToBag(page, "/product/big-mug-pair?color=Chalk");
  await expect(page.getByText("$5 off this week with code FIVEOFF")).toBeVisible();
  await page.goto("/cart");
  await page.getByLabel("Promo code").fill("FIVEOFF");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByTestId("total")).toHaveText("$36.00");
  await page.goto("/admin/promos");
  await page.getByRole("row", { name: /FIVEOFF/ }).getByRole("button", { name: "Edit" }).click();
  await page.getByRole("dialog", { name: "Edit FIVEOFF" }).getByLabel("Active").uncheck();
  await page.getByRole("dialog", { name: "Edit FIVEOFF" }).getByRole("button", { name: "Save code" }).click();
  await expect(page.getByRole("row", { name: /FIVEOFF/ })).toContainText("Off");
  await page.goto("/cart");
  await expect(page.getByTestId("total")).toHaveText("$41.00");
});

test("suspends, restores, promotes and deletes accounts", async ({ page, browser }) => {
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/register");
  await visitor.getByLabel("Name").fill("Kit Moreno");
  await visitor.getByLabel("Email").fill("kit@test.example");
  await visitor.getByLabel("Password").fill("kit has a password");
  await visitor.getByRole("button", { name: "Create account" }).click();
  await visitor.waitForURL("**/account");

  await page.goto("/admin/customers?q=kit@test.example");
  await page.getByRole("link", { name: "Kit Moreno" }).click();
  await page.getByRole("button", { name: "Suspend" }).click();
  await page.getByRole("button", { name: "Suspend account" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Suspended");
  await visitor.goto("/account");
  await visitor.waitForURL(/\/login/);
  await visitor.getByLabel("Email").fill("kit@test.example");
  await visitor.getByLabel("Password").fill("kit has a password");
  await visitor.getByRole("button", { name: "Sign in" }).click();
  await expect(visitor.getByText("This account has been suspended.")).toBeVisible();
  await visitor.close();

  await page.getByRole("button", { name: "Restore" }).click();
  await page.getByRole("button", { name: "Restore account" }).click();
  await page.getByRole("button", { name: "Make administrator" }).click();
  await page.getByRole("button", { name: "Give access" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Administrator");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.waitForURL("**/admin/customers");
  expect(await db.user.count({ where: { email: "kit@test.example" } })).toBe(0);
});
