const { chromium } = require('playwright');

const ARTIFACT_DIR = 'C:/Users/mezat/.gemini/antigravity/brain/794a88a5-4107-4f3b-9f06-2bb971e09ff1';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  page.on('console', msg => console.log('[BROWSER CONSOLE]', msg.type(), msg.text()));
  page.on('response', async res => {
    if (res.url().includes('/v1/patients/all') || res.url().includes('/enroll-family')) {
      console.log(`[HTTP ${res.status()}] ${res.url()}`);
      try {
        const body = await res.text();
        console.log(`[RESPONSE BODY ${res.url()}]:`, body.substring(0, 300));
      } catch (e) {}
    }
  });

  page.on('dialog', async dialog => {
    console.log('[ALERT DIALOG DETECTED]:', dialog.message());
    await dialog.accept();
  });

  console.log('=== PART 1: Check "Tous les patients du réseau" as Super Soignant ===');
  await page.goto('https://tsotsa-for-kids.com/connexion', { waitUntil: 'networkidle' });
  await page.locator('[data-testid="role-btn-super_caregiver"]').click();
  await page.locator('input[type="email"]').fill('supersoignant@tsotsa-for-kids.com');
  await page.locator('input[type="password"]').fill('Tsotsa2026!Super');
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(3000);

  // Navigate to Tous les patients
  await page.goto('https://tsotsa-for-kids.com/soignant/supervision/patients', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${ARTIFACT_DIR}/verif_fixed_tous_les_patients.png` });
  console.log('Capture "Tous les patients" sauvegardee: verif_fixed_tous_les_patients.png');

  console.log('=== PART 2: Check Field Agent Family Enrollment ===');
  await page.goto('https://tsotsa-for-kids.com/connexion', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });

  await page.locator('[data-testid="role-btn-field_agent"]').click();
  await page.locator('input[type="email"]').fill('terrain@tsotsa-for-kids.com');
  await page.locator('input[type="password"]').fill('Tsotsa2026!Super');
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(3000);

  // Open modal
  await page.locator('[data-testid="btn-open-register-family-modal"]').click();
  await page.waitForTimeout(1000);

  const ts = Date.now();
  await page.locator('[data-testid="parent-firstname-input"]').fill('Raissa');
  await page.locator('[data-testid="parent-lastname-input"]').fill('Guedia');
  await page.locator('input[type="email"]').fill(`raissa.${ts}@tsotsa-for-kids.com`);
  await page.locator('[data-testid="parent-phone-input"]').fill('0753546312');

  // Enfant 1
  await page.locator('[data-testid="child-0-firstname"]').fill('Eric Papain');
  await page.locator('[data-testid="child-0-birthdate"]').fill('2026-11-14');
  await page.locator('[data-testid="child-0-weight"]').fill('0,8');

  // Add Enfant 2
  await page.locator('text=Ajouter un autre enfant').click();
  await page.waitForTimeout(500);

  await page.locator('[data-testid="child-1-firstname"]').fill('LKKL');
  await page.locator('[data-testid="child-1-birthdate"]').fill('2026-11-11');
  await page.locator('[data-testid="child-1-weight"]').fill('1,4');

  await page.screenshot({ path: `${ARTIFACT_DIR}/verif_fixed_agent_modal_filled.png` });
  console.log('Capture modale remplie sauvegardee: verif_fixed_agent_modal_filled.png');

  // Submit
  await page.locator('[data-testid="btn-confirm-register-family"]').click();
  await page.waitForTimeout(3000);

  await page.screenshot({ path: `${ARTIFACT_DIR}/verif_fixed_agent_after_submit.png` });
  console.log('Capture apres soumission sauvegardee: verif_fixed_agent_after_submit.png');

  await browser.close();
})();
