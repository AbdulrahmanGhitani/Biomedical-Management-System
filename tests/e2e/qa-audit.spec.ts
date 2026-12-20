import { test, expect, type Page } from "@playwright/test";

const routes = [
  "/",
  "/assets",
  "/departments",
  "/workOrders",
  "/requests",
  "/maintenance",
  "/ambulances",
  "/ambulances/logs",
  "/cylinders",
  "/contracts",
  "/inventory",
  "/reports",
  "/logs",
  "/settings",
];

const roles = [
  "admin",
  "supervisor",
  "engineer",
  "technician",
  "department_user",
  "ambulance",
  "storekeeper",
  "management",
];

async function collectRuntimeErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("requestfailed", (request) =>
    errors.push(`requestfailed: ${request.url()} ${request.failure()?.errorText ?? ""}`),
  );
  return errors;
}

test.describe("route and network audit", () => {
  for (const route of routes) {
    test(`${route} renders without runtime errors or external requests`, async ({ page }) => {
      const errors = await collectRuntimeErrors(page);
      const externalRequests: string[] = [];
      await page.route("**/*", (routeRequest) => {
        const url = new URL(routeRequest.request().url());
        if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
          externalRequests.push(routeRequest.request().url());
          void routeRequest.abort();
          return;
        }
        void routeRequest.continue();
      });
      const response = await page.goto(route, { waitUntil: "networkidle" });
      expect(response?.status(), `HTTP status for ${route}`).toBeLessThan(400);
      expect(externalRequests, `External requests on ${route}`).toEqual([]);
      expect(errors, `Runtime errors on ${route}`).toEqual([]);
      await expect(page.locator("body")).not.toBeEmpty();
    });
  }
});

test("all role previews can load the dashboard", async ({ page }) => {
  const errors = await collectRuntimeErrors(page);
  await page.goto("/");
  const roleSelect = page.getByRole("combobox", { name: "Role" });
  await expect(roleSelect).toBeVisible();
  for (const role of roles) {
    await roleSelect.selectOption(role);
    await expect(page.locator("body")).not.toBeEmpty();
  }
  expect(errors, "Runtime errors while switching roles").toEqual([]);
});

test("visible navigation links do not lead to missing pages", async ({ page }) => {
  await page.goto("/");
  const hrefs = await page
    .locator('a[href^="/"]')
    .evaluateAll((anchors) => [
      ...new Set(
        anchors
          .map((anchor) => anchor.getAttribute("href"))
          .filter((href): href is string => Boolean(href)),
      ),
    ]);
  for (const href of hrefs) {
    const response = await page.goto(href);
    expect(response?.status(), `HTTP status for ${href}`).toBeLessThan(400);
  }
});

test("interactive controls have an observable effect", async ({ page }) => {
  await page.goto("/assets");
  const before = await page.locator("body").innerText();
  await page.getByRole("button", { name: "Filters" }).click();
  await expect(page.getByRole("button", { name: "Close filters" })).toBeVisible();
  await page.getByRole("button", { name: "Close filters" }).click();
  await page.getByRole("button", { name: "Add asset" }).click();
  await expect(page.getByRole("heading", { name: "Add asset" })).toBeVisible();
  expect(await page.locator("body").innerText()).not.toBe(before);
});
