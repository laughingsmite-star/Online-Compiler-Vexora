import { expect, test } from '@playwright/test';
import JSZip from 'jszip';

test('Guest journey: Landing -> Theme Toggle -> Playground -> Create file -> Download file & ZIP', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Code. Visualize. Compete.' })).toBeVisible();
  await page.screenshot({
    path: 'C:/Users/yadav/.gemini/antigravity/brain/931cfc51-224c-4c2a-88f8-65c6866d26c7/scratch/landing-desktop.png',
  });

  // Toggle dark -> light -> dark theme
  await page.getByRole('button', { name: /Switch to light theme/i }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: /Switch to dark theme/i }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  // Interactive landing preview step
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByText('Step 3 of 9')).toBeVisible();

  // Navigate to Playground IDE
  await page.getByRole('link', { name: /Start Coding/i }).first().click();
  await expect(page).toHaveURL(/\/playground/);
  await expect(page.locator('.monaco-editor').first()).toBeVisible({ timeout: 10000 });

  // Create file in Explorer
  await page.getByRole('button', { name: 'New file' }).click();
  const pathInput = page.getByLabel('Relative Path');
  await pathInput.fill('guest/hello.py');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('tab', { name: 'hello.py' })).toBeVisible();
  await page.screenshot({
    path: 'C:/Users/yadav/.gemini/antigravity/brain/931cfc51-224c-4c2a-88f8-65c6866d26c7/scratch/playground-desktop.png',
  });

  // Download single file
  await page.getByRole('button', { name: /Download/i }).click();
  const [singleDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem', { name: 'Download current file' }).click(),
  ]);
  expect(singleDownload.suggestedFilename()).toBe('hello.py');

  // Download ZIP project
  await page.getByRole('button', { name: /Download/i }).click();
  const [zipDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem', { name: /Download project ZIP/i }).click(),
  ]);

  expect(zipDownload.suggestedFilename()).toMatch(/\.zip$/);
  const zipPath = await zipDownload.path();
  expect(zipPath).toBeTruthy();

  const fs = await import('node:fs/promises');
  const buf = await fs.readFile(zipPath!);
  const zip = await JSZip.loadAsync(buf);
  expect(zip.file('guest/hello.py')).not.toBeNull();
  expect(zip.file('src/main.py')).not.toBeNull();

  // Check visualizer route
  await page.goto('/visualizer');
  await expect(page.getByRole('heading', { name: 'Code Execution Visualizer' })).toBeVisible();

  expect(errors).toEqual([]);
});

test('Responsive mobile layout and navigation drawer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Code. Visualize. Compete.' })).toBeVisible();

  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
  expect(hasHorizontalOverflow).toBe(false);

  await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
  await expect(page.getByRole('navigation', { name: 'Mobile' })).toBeVisible();
});
