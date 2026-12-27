import { expect, type Page } from "@playwright/test";
import { ACCOUNTS, testDb } from "../test-env";

export const db = testDb();

export async function signIn(page: Page, who: "admin" | "customer") {
  await page.goto("/login");
  await page.getByLabel("Email").fill(ACCOUNTS[who]);
  await page.getByLabel("Password").fill(ACCOUNTS.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(who === "admin" ? "**/admin" : "**/account");
}

export const bag = (page: Page) => page.getByRole("dialog", { name: "Your bag" });

export async function addToBag(page: Page, path: string) {
  await page.goto(path);
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(bag(page)).toBeVisible();
}

export async function fillAddress(page: Page, email?: string) {
  if (email) await page.getByLabel("Email").fill(email);
  await page.getByLabel("Full name").fill("Robin Vale");
  await page.getByLabel("Street address").fill("9 Quay Street");
  await page.getByLabel("City").fill("Boston");
  await page.getByLabel("State or region").fill("MA");
  await page.getByLabel("Postal code").fill("02110");
}

export async function continueToPayment(page: Page) {
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByRole("heading", { name: "Test payment page (not Stripe)" })).toBeVisible();
}

export const stockOf = async (sku: string) => (await db.productVariant.findUniqueOrThrow({ where: { sku } })).stock;
export const setStock = (sku: string, stock: number) => db.productVariant.update({ where: { sku }, data: { stock } });
