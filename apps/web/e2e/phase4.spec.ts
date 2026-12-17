import { expect, test } from '@playwright/test';

test('AI Assistant: Guided BYOK Setup Wizard, honest unconfigured fallback, and Gemini v1 interactions flow', async ({
  page,
}) => {
  await page.route('https://generativelanguage.googleapis.com/v1/interactions', async (route) => {
    const req = route.request();
    const headers = req.headers();
    const body = req.postDataJSON() as { model?: string; store?: boolean; input?: string };
    expect(headers['x-goog-api-key']).toBe('AIzaDemoTestKey9999');
    expect(body.model).toBe('gemini-4-hydrogen');
    expect(body.store).toBe(false);

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        output_text: body.input?.includes('Reply with only the word OK')
          ? 'OK'
          : 'This binary_search implementation runs in O(log n) time.',
      }),
    });
  });

  await page.goto('/playground');
  await expect(page.locator('.monaco-editor').first()).toBeVisible({ timeout: 10000 });

  await page.getByRole('button', { name: 'AI', exact: true }).click();
  await expect(page.getByText(/Guided API Key Setup \(BYOK\)/i)).toBeVisible();

  // Honest unconfigured error before setting a key
  await page.getByRole('button', { name: /Explain Program/i }).click();
  await expect(page.getByText('AI Provider Unavailable')).toBeVisible();

  // Save & Test BYOK Gemini key
  await page.getByPlaceholder(/Paste gemini key/i).fill('AIzaDemoTestKey9999');
  await page.getByRole('button', { name: 'Test & Save Key' }).click();
  await expect(page.getByText(/gemini • AIza••••9999/i)).toBeVisible();

  // Ask AI to explain program
  await page.getByRole('button', { name: /Explain Program/i }).click();
  await expect(page.getByText(/binary_search implementation runs in O\(log n\) time/i)).toBeVisible();

  // Clear key from Settings page
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Clear Saved Key' }).click();
  await expect(page.getByText(/No personal AI API key saved/i)).toBeVisible();
});
