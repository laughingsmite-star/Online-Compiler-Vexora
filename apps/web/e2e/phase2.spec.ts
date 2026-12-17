import { expect, test } from '@playwright/test';

test('Browser execution: JavaScript, TypeScript, SQLite WASM, HTML/CSS preview, and unconfigured Kotlin', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/playground');
  await expect(page.locator('.monaco-editor').first()).toBeVisible({ timeout: 10000 });

  // 1. JavaScript execution via isolated Web Worker
  await page.getByRole('treeitem', { name: /merge_sort\.js/i }).click();
  await page.getByRole('button', { name: /^Run$/i }).click();
  await expect(page.getByText('[3,9,10,27,38,43,82]')).toBeVisible({ timeout: 10000 });

  // 2. SQLite WASM execution via query.sql
  await page.getByRole('treeitem', { name: /query\.sql/i }).click();
  await page.getByRole('button', { name: /^Run$/i }).click();
  await expect(page.getByRole('cell', { name: 'Two Sum' })).toBeVisible({ timeout: 10000 });
  await expect(page.getByRole('cell', { name: 'Merge Intervals' })).toBeVisible();

  // 3. Create TypeScript file and execute
  await page.getByRole('button', { name: 'New file' }).click();
  const pathInput = page.getByLabel('Relative Path');
  await pathInput.fill('demo.ts');
  await page.getByLabel('Starter Template Language').selectOption('typescript');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await page.getByRole('button', { name: /^Run$/i }).click();
  await expect(page.getByText('Inorder traversal: [1,3,6,8,10,14]')).toBeVisible({
    timeout: 10000,
  });

  // 4. Create HTML file and open Sandboxed Live Preview
  await page.getByRole('button', { name: 'New file' }).click();
  await page.getByLabel('Relative Path').fill('index.html');
  await page.getByLabel('Starter Template Language').selectOption('html');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await page.getByRole('button', { name: /Live Preview/i }).click();
  const iframe = page.locator('iframe[title="Sandboxed HTML and CSS preview"]');
  await expect(iframe).toBeVisible();
  await expect(iframe).toHaveAttribute('sandbox', 'allow-scripts');

  // 5. Unconfigured language (Kotlin) disables Run button honestly
  await page.getByRole('button', { name: 'New file' }).click();
  await page.getByLabel('Relative Path').fill('Main.kt');
  await page.getByLabel('Starter Template Language').selectOption('kotlin');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('button', { name: /Runtime Unavailable/i })).toBeDisabled();

  // 6. Python (Pyodide WASM) execution via main.py
  await page.getByRole('treeitem', { name: /main\.py/i }).click();
  await page.getByRole('button', { name: /^Run$/i }).click();
  await expect(page.getByText('Found 23 at index 5')).toBeVisible({ timeout: 25000 });

  expect(errors).toEqual([]);
});
