import { expect, test } from '@playwright/test';

test('Guest contribution tracking, Dashboard heatmap, Settings BYOK wizard, and Auth modal', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  // Execute JS in Playground to earn a real local guest activity entry
  await page.goto('/playground');
  await expect(page.locator('.monaco-editor').first()).toBeVisible({ timeout: 10000 });
  await page.getByRole('treeitem', { name: /merge_sort\.js/i }).click();
  await page.getByRole('button', { name: /^Run$/i }).click();
  await expect(page.getByText('[3,9,10,27,38,43,82]')).toBeVisible({ timeout: 10000 });

  // Open Dashboard and verify Contribution Heatmap reflects 1 active day
  await page.getByRole('link', { name: /Dashboard/i }).click();
  await expect(page.getByRole('heading', { name: 'Developer Dashboard' })).toBeVisible();
  await expect(page.getByText('Local Guest Activity Graph')).toBeVisible();
  await expect(page.getByText(/1 active days/)).toBeVisible();

  // Open Settings and verify Guided BYOK Setup is directly accessible there too
  await page.getByRole('link', { name: /Open Settings/i }).click();
  await page.getByRole('button', { name: 'Configure Key' }).click();
  await expect(page.getByText(/Guided API Key Setup \(BYOK\)/i)).toBeVisible();

  // Open Sign In modal and verify clean unconfigured Auth dialog
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByRole('heading', { name: 'Sign In to VEXORA' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue as Guest' }).click();

  expect(errors).toEqual([]);
});
