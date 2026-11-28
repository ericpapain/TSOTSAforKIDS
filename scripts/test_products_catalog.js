const { chromium } = require('playwright');
const path = require('path');

const BASE_URL = 'https://tsotsa-for-kids.com';
const ARTIFACT_DIR = 'C:\\Users\\mezat\\.gemini\\antigravity\\brain\\794a88a5-4107-4f3b-9f06-2bb971e09ff1';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const page = await context.newPage();

  try {
    console.log('Logging in as Super Caregiver...');
    await page.goto(`${BASE_URL}/connexion`, { waitUntil: 'networkidle' });
    await page.locator('[data-testid="role-btn-super_caregiver"]').click();
    await page.locator('input[type="email"]').fill('supersoignant@tsotsa-for-kids.com');
    await page.locator('input[type="password"]').fill('Tsotsa2026!Super');
    await page.locator('button[type="submit"]').click();

    await page.waitForURL('**/soignant/**', { timeout: 15000 });
    console.log('Logged in as Super Caregiver. Current URL:', page.url());

    console.log('Navigating to Products & Equivalents page...');
    await page.goto(`${BASE_URL}/soignant/supervision/produits`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    const snap1 = path.join(ARTIFACT_DIR, 'test_r06_10_super_produits_catalogue.png');
    await page.screenshot({ path: snap1, fullPage: true });
    console.log('Captured:', snap1);

    // Open Local Equivalents modal for the first product
    const assocBtn = page.locator('[data-testid^="btn-assoc-"]').first();
    if (await assocBtn.isVisible()) {
      await assocBtn.click();
      await page.waitForTimeout(1000);
      const snap2 = path.join(ARTIFACT_DIR, 'test_r06_11_super_produits_equivalents_modal.png');
      await page.screenshot({ path: snap2, fullPage: true });
      console.log('Captured:', snap2);
    }

    console.log('Done!');
  } catch (err) {
    console.error('Error during test:', err);
  } finally {
    await browser.close();
  }
})();
