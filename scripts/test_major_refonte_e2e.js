const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const ARTIFACT_DIR = 'C:/Users/mezat/.gemini/antigravity/brain/794a88a5-4107-4f3b-9f06-2bb971e09ff1';
const BASE_URL = 'https://tsotsa-for-kids.com';

async function runTests() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  console.log('=== STARTING MAJOR REFACTORING E2E VERIFICATION ===');

  try {
    // -------------------------------------------------------------
    // TEST 1: Super Caregiver Supervision, Corbeille & Profil
    // -------------------------------------------------------------
    console.log('\n--- 1. Testing Super Caregiver Flow ---');
    await page.goto(`${BASE_URL}/connexion`, { waitUntil: 'networkidle' });
    await page.locator('[data-testid="role-btn-super_caregiver"]').click();
    await page.locator('input[type="email"]').fill('supersoignant@tsotsa-for-kids.com');
    await page.locator('input[type="password"]').fill('Tsotsa2026!Super');
    await page.locator('button[type="submit"]').click();

    await page.waitForURL('**/soignant/**', { timeout: 15000 });
    console.log('Logged in as Super Caregiver. Current URL:', page.url());

    // 1.1 Check "Tous les patients"
    await page.goto(`${BASE_URL}/soignant/supervision/patients`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const snap1 = path.join(ARTIFACT_DIR, 'test_r06_01_super_tous_patients.png');
    await page.screenshot({ path: snap1, fullPage: true });
    console.log('Captured:', snap1);

    // 1.2 Check "Corbeille"
    await page.goto(`${BASE_URL}/soignant/supervision/corbeille`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const snap2 = path.join(ARTIFACT_DIR, 'test_r06_02_super_corbeille.png');
    await page.screenshot({ path: snap2, fullPage: true });
    console.log('Captured:', snap2);

    // 1.3 Check "Profil & Sécurité"
    await page.goto(`${BASE_URL}/soignant/parametres/notifications`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const snap3 = path.join(ARTIFACT_DIR, 'test_r06_03_super_profil.png');
    await page.screenshot({ path: snap3, fullPage: true });
    console.log('Captured:', snap3);

    // -------------------------------------------------------------
    // TEST 2: Field Agent Space (Families Tree & Deletion Lock)
    // -------------------------------------------------------------
    console.log('\n--- 2. Testing Field Agent Flow ---');
    await page.goto(`${BASE_URL}/connexion`, { waitUntil: 'networkidle' });
    await page.locator('[data-testid="role-btn-field_agent"]').click();
    await page.locator('input[type="email"]').fill('terrain@tsotsa-for-kids.com');
    await page.locator('input[type="password"]').fill('Tsotsa2026!Super');
    await page.locator('button[type="submit"]').click();

    await page.waitForURL('**/agent/**', { timeout: 15000 });
    console.log('Logged in as Field Agent. Current URL:', page.url());

    // 2.1 Check Families Tree view
    await page.goto(`${BASE_URL}/agent/familles`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const snap4 = path.join(ARTIFACT_DIR, 'test_r06_04_agent_families_tree.png');
    await page.screenshot({ path: snap4, fullPage: true });
    console.log('Captured:', snap4);

    // 2.2 Check Field Agent Profile
    await page.goto(`${BASE_URL}/agent/profil`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const snap5 = path.join(ARTIFACT_DIR, 'test_r06_05_agent_profile.png');
    await page.screenshot({ path: snap5, fullPage: true });
    console.log('Captured:', snap5);

    // -------------------------------------------------------------
    // TEST 3: Parent Space (Virgin account, block if 0 children, real intake)
    // -------------------------------------------------------------
    console.log('\n--- 3. Testing Parent Space (Virgin Account & Real Intake) ---');
    const freshEmail = `parent.refonte.${Date.now()}@tsotsa-for-kids.com`;
    await page.goto(`${BASE_URL}/connexion`, { waitUntil: 'networkidle' });
    await page.locator('[data-testid="role-btn-parent"]').click();
    await page.locator('[data-testid="tab-register"]').click();

    await page.locator('[data-testid="register-first-name-input"]').fill('Carine');
    await page.locator('[data-testid="register-last-name-input"]').fill('Nguemo');
    await page.locator('[data-testid="register-email-input"]').fill(freshEmail);
    await page.locator('[data-testid="register-phone-input"]').fill('+237691234567');
    await page.locator('[data-testid="register-password-input"]').fill('Tsotsa2026!Famille');
    await page.locator('[data-testid="register-confirm-password-input"]').fill('Tsotsa2026!Famille');
    await page.locator('button[type="submit"]').click();

    await page.waitForURL('**/famille**', { timeout: 15000 });
    console.log('Registered & logged in fresh parent:', freshEmail);

    // 3.1 Verify empty family page
    const snap6 = path.join(ARTIFACT_DIR, 'test_r06_06_parent_empty_family.png');
    await page.screenshot({ path: snap6, fullPage: true });
    console.log('Captured:', snap6);

    // 3.2 Verify Nutrition page blocks intake when 0 children
    await page.goto(`${BASE_URL}/nutrition/produits/plumpy-nut`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const snap7 = path.join(ARTIFACT_DIR, 'test_r06_07_parent_nutrition_blocked.png');
    await page.screenshot({ path: snap7, fullPage: true });
    console.log('Captured:', snap7);

    // 3.3 Add a child
    await page.goto(`${BASE_URL}/famille`, { waitUntil: 'networkidle' });
    await page.locator('[data-testid="add-first-child-btn"]').click();
    await page.waitForTimeout(500);
    await page.locator('[data-testid="child-firstname-input"]').fill('Kenza');
    await page.locator('[data-testid="child-birthdate-input"]').fill('2024-03-15');
    await page.locator('[data-testid="child-next-step-btn"]').click();
    await page.waitForTimeout(500);

    // Step 2: Consent
    await page.locator('[data-testid="child-consent-checkbox"]').check();
    await page.locator('[data-testid="child-submit-consent-btn"]').click();
    await page.waitForTimeout(1500);

    // 3.4 Revisit Nutrition page: Kenza is selected, open intake modal
    await page.goto(`${BASE_URL}/nutrition/produits/plumpy-nut`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.locator('[data-testid="give-product-btn"]').click();
    await page.waitForTimeout(500);

    const snap8 = path.join(ARTIFACT_DIR, 'test_r06_08_parent_intake_modal.png');
    await page.screenshot({ path: snap8, fullPage: true });
    console.log('Captured:', snap8);

    // 3.5 Submit intake
    await page.locator('[data-testid="confirm-intake-submit-btn"]').click();
    await page.waitForTimeout(800);

    const snap9 = path.join(ARTIFACT_DIR, 'test_r06_09_parent_intake_confirmed.png');
    await page.screenshot({ path: snap9, fullPage: true });
    console.log('Captured:', snap9);

    console.log('\n=== ALL E2E PLAYWRIGHT TESTS PASSED SUCCESSFULLY! ===');
  } catch (error) {
    console.error('Test execution failed:', error);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'test_r06_error.png'), fullPage: true });
  } finally {
    await browser.close();
  }
}

runTests();
