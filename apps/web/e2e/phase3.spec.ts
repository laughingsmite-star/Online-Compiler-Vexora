import { expect, test } from '@playwright/test';

test('Visualizer studio: traces Bubble Sort & Merge Sort with recursion tree, variables, and memory explorer', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/visualizer');
  await expect(page.getByRole('heading', { name: 'Code Execution Visualizer' })).toBeVisible();

  // Wait for Bubble Sort real trace to complete and populate timeline
  const scrubber = page.getByLabel('Execution timeline scrubber');
  await expect(scrubber).toBeVisible({ timeout: 10000 });
  await expect(page.getByText(/Runtime: js-worker/)).toBeVisible({ timeout: 10000 });

  // Step forward to enter bubbleSort and inspect Variables, Call Stack, Memory, and Flow tabs
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('tab', { name: 'Variables' }).click();
  await expect(page.getByText('<module>', { exact: true })).toBeVisible();

  await page.getByRole('tab', { name: 'Call Stack' }).click();
  await expect(page.getByText(/#0 <module>/)).toBeVisible();

  await page.getByRole('tab', { name: 'Memory' }).click();
  await expect(page.getByText(/Educational Stack & Reference Model/)).toBeVisible();

  await page.getByRole('tab', { name: 'Flow & Stats' }).click();
  await expect(page.getByText(/Measured Execution Statistics/)).toBeVisible();

  // Switch preset to Merge Sort and scrub partway through so recursion tree expands
  await page.getByLabel('Algorithm preset').selectOption('merge-sort');
  await expect(page.getByText(/209 events/)).toBeVisible({ timeout: 10000 });
  await scrubber.fill('150');
  await page.getByRole('tab', { name: 'Recursion Tree' }).click();
  await expect(page.getByRole('img', { name: 'Recursion and function call tree' })).toBeVisible({
    timeout: 10000,
  });
  await page.screenshot({
    path: 'C:/Users/yadav/.gemini/antigravity/brain/931cfc51-224c-4c2a-88f8-65c6866d26c7/scratch/visualizer-recursion.png',
  });

  expect(errors).toEqual([]);
});

test('Playground IDE: Visualize records real trace and highlights active Monaco line', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/playground');
  await expect(page.locator('.monaco-editor').first()).toBeVisible({ timeout: 10000 });

  await page.getByRole('treeitem', { name: /merge_sort\.js/i }).click();
  await page.getByRole('button', { name: 'Visualize', exact: true }).click();

  await expect(page.getByText(/\d+ events/)).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.vx-monaco-active-line').first()).toBeVisible({ timeout: 10000 });

  // Step forward and check Vars tab in Playground
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Vars', exact: true }).click();
  await expect(page.getByText('<module>', { exact: true })).toBeVisible();

  expect(errors).toEqual([]);
});
