import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

// Run with the dedicated loopback Trace auth and app fixtures. The password is injected per run.
test('a failed recording shows recovery controls and can be retried', async ({ page, context }) => {
  const ui = 'http://localhost:5173';
  const api = 'http://127.0.0.1:18771';
  const password = process.env.TRACE_FOUNDER_PASSWORD;
  if (!password) throw new Error('A dedicated local Trace test account issuer is required');

  await context.route('**/*', (route) => [ui, api].includes(new URL(route.request().url()).origin)
    ? route.continue() : route.abort());
  await page.goto(`${ui}/auth`);
  await page.locator('input[type=email]').fill(`founder+${randomUUID()}@example.test`);
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(`${ui}/dashboard`);
  await page.locator('#meeting-upload').setInputFiles({ name: 'invalid-fixture.wav', mimeType: 'audio/wav',
    buffer: Buffer.from('malformed synthetic WAV') });
  const failure = page.waitForResponse(async (response) => {
    const url = new URL(response.url());
    return url.origin === api && url.pathname.startsWith('/jobs/') && response.ok() &&
      (await response.json()).status === 'failed';
  }, { timeout: 25_000 });
  await page.getByRole('button', { name: 'Process with Trace' }).click();
  await failure;
  await expect(page.getByText('Processing failed', { exact: true })).toBeVisible();
  await expect(page.getByText('Trace could not process this recording. Check that the file plays, then try uploading it again.')).toBeVisible();
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByText('Upload a meeting recording', { exact: true })).toBeVisible();
});
