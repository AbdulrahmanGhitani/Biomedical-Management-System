import { expect, test } from "@playwright/test";
import { demoCredentialsPassword } from "../../lib/auth/demo-credentials";

async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Email or username").fill("admin@bms.suez.local");
  await page.getByLabel("Password", { exact: true }).fill(demoCredentialsPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("protected routes redirect to sign-in with a safe return path", async ({ page }) => {
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login\?returnTo=/);
  await expect(page.getByLabel("Email or username")).toBeVisible();
  expect(new URL(page.url()).searchParams.get("returnTo")).toBe("/settings");
});

test("sign-in opens the dashboard and logout returns to the public login screen", async ({
  page,
}) => {
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Command Center" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).first().click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel("Email or username")).toBeVisible();
});

test("account page shows the current session without rendering its identifier", async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole("link", { name: "Account settings" }).click();
  await expect(page.getByRole("heading", { name: "Account settings" })).toBeVisible();
  await expect(page.getByText("This device")).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/sessionId/i);
});

test("password recovery keeps reset tokens out of the URL", async ({ page }) => {
  await page.goto("/forgot-password");
  await page.getByLabel("Email or username").fill("admin@bms.suez.local");
  await page.getByRole("button", { name: "Request reset" }).click();
  await expect(page.getByRole("status").first()).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/forgot-password");
  expect(new URL(page.url()).search).toBe("");
});

test("login screen language toggle updates labels and direction", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "العربية" }).click();
  await expect(page.getByRole("heading", { name: "مركز إدارة الهندسة الطبية" })).toBeVisible();
  await expect(page.locator("main")).toHaveAttribute("dir", "rtl");
});
