import { expect, test, type Page } from "@playwright/test";
import { addToBag, bag, db, signIn } from "./helpers";

const fits = async (page: Page, path: string) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${path} scrolls sideways`).toBeLessThanOrEqual(0);

test("every link works, no page scrolls sideways or logs an error", async ({ page }) => {
  test.setTimeout(240_000);
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`${page.url()}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") problems.push(`${page.url()}: ${m.text()}`); });
  const seen = new Set<string>();
  const crawl = async (queue: string[]) => {
    for (let path; (path = queue.shift()); ) {
      if (seen.has(path)) continue;
      seen.add(path);
      const response = await page.goto(path);
      expect(response!.status(), path).toBeLessThan(400);
      await fits(page, path);
      // Query strings are endless combinations, so follow each path once.
      const links = await page.locator("a[href^='/']").evaluateAll((all) => all.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
      queue.push(...links.filter((l) => !seen.has(l)));
    }
  };
  await crawl(["/"]);
  await signIn(page, "admin");
  seen.clear();
  await crawl(["/account", "/admin", "/admin/products"]);
  expect(seen.size).toBeGreaterThan(40);
  expect(problems).toEqual([]);
  await db.rateLimit.deleteMany({});
});

test("menu, filters and bag work on this screen", async ({ page, isMobile }) => {
  await page.goto("/");
  if (isMobile) {
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Lighting" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lighting");
    await page.getByRole("button", { name: "Filters" }).click();
    await page.getByRole("dialog", { name: "Filters" }).getByLabel("Butter").check({ force: true });
    await page.getByRole("button", { name: "Show results" }).click();
    await expect(page).toHaveURL(/color=Butter/);
  }
  await addToBag(page, "/product/fold-vase?color=Chalk");
  await page.keyboard.press("Escape");
  await expect(bag(page)).toBeHidden();
  for (const path of ["/cart", "/checkout"]) { await page.goto(path); await expect(page.getByTestId("total")).toBeVisible(); await fits(page, path); }
});
