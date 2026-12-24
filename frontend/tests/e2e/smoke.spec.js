const { test, expect } = require('@playwright/test');

test.describe('DEEPER Core User Flows', () => {
  test('landing page renders brand, hero copy, and real CTAs', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('THE UNIVERSE IS FULL OF')).toBeVisible();
    await expect(page.getByText('GO DEEPER.')).toBeVisible();
    await expect(page.getByRole('link', { name: /START EXPLORING/i }).first()).toBeVisible();
  });

  test('registration -> dashboard -> create room flow', async ({ page }) => {
    const suffix = Date.now().toString(36);
    await page.goto('/register');
    await page.fill('#username', `exp_${suffix}`);
    await page.fill('#email', `exp_${suffix}@test.deeper`);
    await page.fill('#password', 'StrongPass123!');
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
    await expect(page.getByText('Daily Dive')).toBeVisible();

    await page.goto('/multiplayer/create');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/room\/[A-Z0-9]{6}/, { timeout: 10000 });
    await expect(page.getByText('Share Mission Code')).toBeVisible();
  });
});

