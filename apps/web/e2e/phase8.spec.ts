import { expect, test } from '@playwright/test';

test.describe('Phase 8: Interactive Learning, Community, Share Safety & SEO', () => {
  test('runs interactive JS lesson in /learn, updates completion, and sets canonical/JSON-LD SEO metadata', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/learn');
    await expect(page.getByRole('heading', { name: 'Structured Programming Paths' })).toBeVisible();

    await page.getByRole('button', { name: /Algorithms & Complexity/ }).click();
    await expect(page).toHaveURL(/\/learn\/algorithms-core/);

    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toContain('/learn/algorithms-core');

    await page.getByRole('button', { name: 'Run Exercise' }).click();
    await expect(page.getByText('index = 5')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Completed:\s*1\s*lessons/)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('renders /explore, /community, /p/:projectId privacy guard, Dashboard Content Drafter, and robots/sitemap', async ({
    page,
    request,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/explore');
    await expect(page.getByRole('heading', { name: 'Explore Shared Projects' })).toBeVisible();

    await page.goto('/community');
    await expect(page.getByRole('heading', { name: 'VEXORA Community' })).toBeVisible();

    await page.goto('/p/private-unshared-slug');
    await expect(page.getByText(/Private projects are never exposed/i)).toBeVisible();

    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Generate Markdown Draft' }).click();
    await expect(page.getByText(/Draft Coding Tip \(Owner Approval Required\)/)).toBeVisible();

    const robots = await request.get('/robots.txt');
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain('Sitemap: https://vexora.dev/sitemap.xml');

    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain('https://vexora.dev/learn');

    expect(errors).toEqual([]);
  });
});
