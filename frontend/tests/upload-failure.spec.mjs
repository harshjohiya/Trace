import { expect, test } from '@playwright/test';

test('a failed recording shows recovery controls and can be retried', async ({ page, baseURL, context }) => {
  let uploads = 0;
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
    switch (url.pathname) {
      case '/__test/auth/auth/v1/token':
        return route.fulfill({ json: { access_token: 'synthetic-session', refresh_token: 'synthetic-refresh',
          token_type: 'bearer', expires_in: 3600,
          user: { id: 'fixture-user', email: 'fixture@example.test', user_metadata: { full_name: 'Fixture User' } } } });
      case '/__test/api/health':
        return route.fulfill({ json: { status: 'ok' } });
      case '/__test/api/meetings':
        return route.fulfill({ json: { count: 0, meetings: [] } });
      case '/__test/api/meetings/upload':
        uploads++;
        expect(route.request().headers().authorization).toBe('Bearer synthetic-session');
        return route.fulfill({ json: { job_id: 'fixture-job', meeting_id: 'fixture-meeting', status: 'queued' } });
      case '/__test/api/jobs/fixture-job':
        return route.fulfill({ json: { job_id: 'fixture-job', meeting_id: 'fixture-meeting', status: 'failed',
          progress: 0, error: 'SYNTHETIC_PRIVATE_WORKER_ERROR' } });
      default:
        return url.pathname.startsWith('/__test/') ? route.fulfill({ status: 404 }) : route.continue();
    }
  });

  await page.goto('/auth');
  await page.locator('input[type=email]').fill('fixture@example.test');
  await page.locator('input[type=password]').fill('synthetic-password');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(`${baseURL}/dashboard`);
  await page.locator('#meeting-upload').setInputFiles({ name: 'invalid-fixture.wav', mimeType: 'audio/wav',
    buffer: Buffer.from('malformed synthetic WAV') });
  await page.getByRole('button', { name: 'Process with Trace' }).click();
  await expect(page.getByText('Processing failed', { exact: true })).toBeVisible();
  await expect(page.getByText('Trace could not process this recording. Check that the file plays, then try uploading it again.')).toBeVisible();
  await expect(page.getByText('SYNTHETIC_PRIVATE_WORKER_ERROR')).toHaveCount(0);
  expect(uploads).toBe(1);
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByText('Upload a meeting recording', { exact: true })).toBeVisible();
});
