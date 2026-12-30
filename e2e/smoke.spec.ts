import { expect, test } from "@playwright/test";

test.describe("Cover Compass Go smoke tests", () => {
  test("redirects unauthenticated users to login", async ({ page }) => {
    for (const route of ["/", "/dashboard", "/clients", "/quote-comparison", "/desk", "/admin"]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login$/);
      await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    }
  });

  test("renders login form and toggles password visibility", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/login");

    const email = page.getByLabel("Email address");
    const password = page.getByLabel("Password", { exact: true });
    const showPassword = page.getByLabel("Show password");

    await expect(email).toBeVisible();
    await expect(password).toBeVisible();
    await expect(password).toHaveAttribute("type", "password");

    await showPassword.click();
    await expect(password).toHaveAttribute("type", "text");

    await showPassword.click();
    await expect(password).toHaveAttribute("type", "password");

    expect(errors).toEqual([]);
  });

  test("validates empty login submission", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Sign in/i }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("shows an error for invalid credentials", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill("wrong@example.com");
    await page.getByLabel("Password", { exact: true }).fill("wrong-password-123");
    await page.getByRole("button", { name: /Sign in/i }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText(/Check your details and try again/i)).toBeVisible();
  });

  test("renders login cleanly on mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Sign in/i })).toBeVisible();
  });

  test("signs in and opens core workspace when E2E credentials are provided", async ({ page }) => {
    const email = process.env.E2E_EMAIL;
    const password = process.env.E2E_PASSWORD;
    test.skip(!email || !password, "Set E2E_EMAIL and E2E_PASSWORD to run authenticated smoke test");

    await page.goto("/login");
    await page.getByLabel("Email address").fill(email!);
    await page.getByLabel("Password", { exact: true }).fill(password!);
    await page.getByRole("button", { name: /Sign in/i }).click();

    await expect(page).not.toHaveURL(/\/login$/);
  });
});
