import { expect, test } from '@playwright/test';

test.describe('Phase 6 & 7: Competitive Library & Multiplayer Routes', () => {
  test('filters problem library, opens Two Sum, reveals hints, and runs local JS sample check', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/problems');
    await expect(page.getByRole('heading', { name: 'Programming Problem Library' })).toBeVisible();
    await expect(page.getByText('Two Sum Indices')).toBeVisible();
    await expect(page.getByText('Balanced Brackets')).toBeVisible();

    await page.getByLabel('Filter by difficulty').selectOption('beginner');
    await expect(page.getByText('Balanced Brackets')).toBeVisible();
    await expect(page.getByText('Two Sum Indices')).toBeHidden();

    await page.getByLabel('Filter by difficulty').selectOption('all');
    await page.getByPlaceholder('Search problems...').fill('Two Sum');
    await expect(page.getByText('Two Sum Indices')).toBeVisible();

    await page.getByRole('link', { name: 'Solve' }).first().click();
    await expect(page).toHaveURL(/\/problems\/two-sum-indices/);
    await expect(page.getByRole('heading', { name: 'Two Sum Indices' })).toBeVisible();

    await page.getByRole('button', { name: /Hints \(/ }).click();
    await expect(page.getByText(/dictionary\/Map/i)).toBeVisible();

    await page.getByRole('button', { name: /Run Samples \(Local\)/ }).click();
    await expect(page.getByText(/Sample #1:/)).toBeVisible({ timeout: 10000 });

    expect(errors).toEqual([]);
  });

  test('renders multiplayer rooms, friends, contests, leaderboards, and matches cleanly', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    for (const route of ['/rooms', '/friends', '/contests', '/leaderboards', '/matches']) {
      await page.goto(route);
      await expect(page.getByRole('heading').first()).toBeVisible();
    }

    expect(errors).toEqual([]);
  });
});
