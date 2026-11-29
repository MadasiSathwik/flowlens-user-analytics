import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const screenshotsDir = path.resolve(__dirname, '../../docs/screenshots');

test.describe('FlowLens End-to-End Storefront & Analytics Flow', () => {
  test('verifies empty state, error retry, storefront tracking, session journey, heatmap alignment, theme switching, and responsiveness', async ({
    page,
  }) => {
    const saveScreenshot = async (filename: string) => {
      if (!process.env.CI) {
        fs.mkdirSync(screenshotsDir, { recursive: true });
        await page.screenshot({ path: path.join(screenshotsDir, filename) });
      }
    };

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    // 0a. Verify clean empty state on fresh database and Try FlowLens onboarding banner
    await page.goto('/');
    await expect(page.getByText('Try FlowLens in 30 seconds')).toBeVisible();
    await expect(page.getByText('No tracked events yet')).toBeVisible();

    // Test dismiss & restore on Try FlowLens onboarding
    await page.getByLabel('Dismiss Try FlowLens guide').click();
    await expect(page.getByText('Try FlowLens in 30 seconds')).toBeHidden();
    await page.getByRole('button', { name: /Show Try FlowLens walkthrough/i }).click();
    await expect(page.getByText('Try FlowLens in 30 seconds')).toBeVisible();

    // 0b. Verify readable error state & retry action on transient backend failure (exceeding QueryClient's 1 auto-retry)
    let remainingFailures = 2;
    await page.route('**/api/analytics/overview*', (route) => {
      if (remainingFailures > 0) {
        remainingFailures -= 1;
        void route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            error: { code: 'DATABASE_UNAVAILABLE', message: 'Temporary DB outage' },
          }),
        });
        return;
      }
      void route.continue();
    });
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(page.getByText('Temporary DB outage')).toBeVisible();
    await page.getByRole('button', { name: 'Retry request' }).click();
    await expect(page.getByText('No tracked events yet')).toBeVisible();
    await page.unroute('**/api/analytics/overview*');

    // 1. Open the demo storefront
    await page.goto('/store');
    await expect(
      page.getByRole('heading', { name: /Quiet objects for daily practice/i })
    ).toBeVisible();
    await page.waitForLoadState('networkidle');
    await saveScreenshot('storefront-home.png');

    // 2. Navigate to product listing, filter/search, and open product details
    await page.locator('[data-track-id="hero-shop-collection"]').click();
    await expect(page).toHaveURL(/\/store\/products/);
    await expect(page.getByRole('heading', { name: 'All Objects' })).toBeVisible();
    await saveScreenshot('storefront-catalog.png');

    await page.locator('[data-track-id="filter-category-ceramics"]').click();
    await page
      .locator('[data-track-id="product-card-ridge-ceramic-pour-over"]')
      .click();
    await expect(page).toHaveURL(/\/store\/products\/ridge-ceramic-pour-over/);
    await expect(
      page.getByRole('heading', { name: 'Ridge Ceramic Pour-Over' })
    ).toBeVisible();
    await saveScreenshot('storefront-detail.png');

    // 3. Add product to cart, verify persistence across browser refresh, and adjust cart quantity
    await page.locator('[data-track-id="add-to-cart"]').click();
    await expect(page.getByText(/Added 1 × Ridge Ceramic Pour-Over/i)).toBeVisible();
    await page.locator('[data-track-id="added-banner-view-cart"]').click();
    await expect(page).toHaveURL(/\/store\/cart/);
    await expect(page.getByRole('heading', { name: 'Your Selection' })).toBeVisible();
    await expect(page.getByText('Ridge Ceramic Pour-Over')).toBeVisible();

    const sessionIdBeforeReload = await page.evaluate(() => {
      const raw = window.localStorage.getItem('flowlens_session_v1');
      return raw ? (JSON.parse(raw) as { id: string }).id : '';
    });
    expect(sessionIdBeforeReload).toBeTruthy();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Your Selection' })).toBeVisible();
    await page.locator('[data-track-id="cart-qty-inc-ridge-ceramic-pour-over"]').click();
    await saveScreenshot('storefront-cart.png');

    const sessionIdAfterReload = await page.evaluate(() => {
      const raw = window.localStorage.getItem('flowlens_session_v1');
      return raw ? (JSON.parse(raw) as { id: string }).id : '';
    });
    expect(sessionIdAfterReload).toBe(sessionIdBeforeReload);

    await page.waitForTimeout(500);

    // 4. Open analytics dashboard and verify theme switcher
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Analytics Overview' })).toBeVisible();
    await expect(page.getByText('Total Sessions')).toBeVisible();
    await page.waitForTimeout(250);
    await saveScreenshot('overview-desktop.png');

    await page.getByLabel(/Switch to dark theme/i).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.waitForTimeout(200);
    await saveScreenshot('overview-dark.png');
    await page.getByLabel(/Switch to light theme/i).click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // 5. Verify corresponding session exists in Session Explorer + CSV export works
    await page.goto('/sessions');
    await expect(page.getByRole('heading', { name: 'Session Explorer' })).toBeVisible();
    const shortPrefix = sessionIdBeforeReload.slice(0, 8);
    const sessionLink = page.getByRole('link', { name: new RegExp(shortPrefix) }).first();
    await expect(sessionLink).toBeVisible();
    await saveScreenshot('sessions-desktop.png');

    const csvResponse = await page.request.get(
      `/api/sessions/export?search=${encodeURIComponent(shortPrefix)}`
    );
    expect(csvResponse.status()).toBe(200);
    expect(await csvResponse.text()).toContain(sessionIdBeforeReload);

    // 6 & 7. Open session journey and verify tracked events in chronological order
    await sessionLink.click();
    await expect(page).toHaveURL(new RegExp(sessionIdBeforeReload));
    await expect(page.getByText('Chronological Event Timeline')).toBeVisible();
    await expect(page.getByText('add-to-cart')).toBeVisible();
    await expect(
      page.getByText('/store/products/ridge-ceramic-pour-over').first()
    ).toBeVisible();
    await saveScreenshot('session-detail.png');

    // 8 & 9. Open heatmap and confirm genuine click points are rendered
    await page.goto(
      `/heatmaps?url=${encodeURIComponent(
        `${new URL(page.url()).origin}/store/products/ridge-ceramic-pour-over`
      )}`
    );
    await expect(
      page.getByRole('heading', { name: 'Interactive Click Heatmaps' })
    ).toBeVisible();
    const totalClicksText = await page.getByTestId('heatmap-total-clicks').textContent();
    expect(Number(totalClicksText)).toBeGreaterThanOrEqual(2);
    await expect(page.getByTestId('heatmap-canvas')).toBeVisible();
    await page.waitForTimeout(300);
    await saveScreenshot('heatmap-desktop.png');

    // Integration Guide page check
    await page.goto('/integration');
    await expect(
      page.getByRole('heading', { name: 'Tracking SDK Integration Guide' })
    ).toBeVisible();
    await saveScreenshot('integration-desktop.png');

    // 10. Check responsive mobile layout across all core routes
    await page.setViewportSize({ width: 390, height: 844 });
    const routesToCheck = [
      '/',
      '/sessions',
      `/sessions/${encodeURIComponent(sessionIdBeforeReload)}`,
      '/heatmaps',
      '/integration',
      '/store',
      '/store/products',
      '/store/cart',
    ];

    for (const route of routesToCheck) {
      await page.goto(route);
      await expect(page.locator('h1').first()).toBeVisible();
      await page.waitForTimeout(150);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        overflow.scrollWidth,
        `Horizontal overflow detected on mobile route ${route}`
      ).toBeLessThanOrEqual(overflow.innerWidth + 2);
    }

    await page.goto('/');
    await expect(page.locator('h1').first()).toBeVisible();
    await page.waitForTimeout(250);
    await saveScreenshot('overview-mobile.png');

    // Filter out expected intentional 503 console log emitted during ErrorState test
    const unexpectedConsoleErrors = consoleErrors.filter(
      (msg) => !msg.includes('503')
    );
    expect(unexpectedConsoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
