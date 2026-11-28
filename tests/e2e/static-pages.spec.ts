import { test, expect } from '@playwright/test';

// App Store Connect and Google Play link to these pages, so they must stay reachable.
const ISSUES_URL = 'https://github.com/evgenyvinnik/crosswordly/issues';

test.describe('Static pages', () => {
  test('privacy policy loads with its contact links', async ({ page }) => {
    const response = await page.goto('/privacy.html');
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle('Privacy Policy - Crosswordly');
    await expect(page.locator('h1')).toHaveText('Privacy Policy');
    await expect(page.getByRole('link', { name: 'GitHub Issues' })).toHaveAttribute(
      'href',
      ISSUES_URL,
    );
    await expect(page.getByRole('link', { name: 'support page' })).toHaveAttribute(
      'href',
      'support.html',
    );
  });

  test('support page loads with its contact link', async ({ page }) => {
    const response = await page.goto('/support.html');
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle('Support - Crosswordly');
    await expect(page.locator('h1')).toHaveText('Crosswordly Support');
    await expect(page.getByRole('link', { name: 'GitHub Issues' })).toHaveAttribute(
      'href',
      ISSUES_URL,
    );
    await expect(page.getByRole('link', { name: 'privacy policy' })).toHaveAttribute(
      'href',
      'privacy.html',
    );
  });
});
