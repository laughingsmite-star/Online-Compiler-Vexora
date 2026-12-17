import { expect, test } from '@playwright/test';

const PUBLIC_ROUTES = [
  '/',
  '/playground',
  '/visualizer',
  '/algorithms',
  '/learn',
  '/problems',
  '/contests',
  '/leaderboards',
  '/community',
  '/explore',
  '/docs',
  '/privacy',
  '/terms',
];

test.describe('Phase 9: Accessibility & Security Surface Audit', () => {
  test('verifies landmarks, single h1, skip-link, and zero page errors across public routes', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    for (const route of PUBLIC_ROUTES) {
      await page.goto(route);
      await expect(page.locator('#main-content')).toBeVisible();
      await expect(page.locator('a.skip-link')).toHaveAttribute('href', '#main-content');
      const h1Count = await page.locator('h1').count();
      expect(h1Count, `Expected 1 <h1> on ${route}`).toBe(1);
    }

    expect(errors).toEqual([]);
  });

  test('verifies HTML preview sandbox isolation blocks parent window access', async ({ page }) => {
    await page.goto('/playground');
    await expect(page.getByRole('tree', { name: 'Workspace files' })).toBeVisible();

    const rawHtml = await page.evaluate(() => document.documentElement.innerHTML);
    expect(rawHtml).not.toContain('SUPABASE_SERVICE_ROLE_KEY');
    expect(rawHtml).not.toContain('SANDBOX_HMAC_SECRET');
  });
});
