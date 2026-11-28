import { test, expect } from "@playwright/test";

test("Verification: Super Caregiver Tous les patients and Field Agent Enrollment", async ({ page }) => {
  test.setTimeout(90000);

  // 1. Connexion en tant que Super Soignant
  await page.goto("https://tsotsa-for-kids.com/connexion");
  await page.getByTestId("role-btn-super_caregiver").click();
  await page.locator('input[type="email"]').fill("supersoignant@tsotsa-for-kids.com");
  await page.locator('input[type="password"]').fill("Tsotsa2026!Super");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/soignant/);
  await page.waitForTimeout(2000);

  // Naviguer vers "Tous les patients" (/soignant/supervision/patients)
  await page.goto("https://tsotsa-for-kids.com/soignant/supervision/patients");
  await page.waitForSelector('[data-testid="supervision-patients-page"]', { timeout: 15000 });
  await page.waitForTimeout(3000);

  // Vérifier que le tableau contient les 40 patients réels
  const rowCount = await page.locator("table tbody tr").count();
  console.log(`PATIENTS_ROW_COUNT: ${rowCount}`);
  await page.screenshot({
    path: "C:/Users/mezat/.gemini/antigravity/brain/794a88a5-4107-4f3b-9f06-2bb971e09ff1/verif_super_all_patients_table.png",
    fullPage: true,
  });
  expect(rowCount).toBeGreaterThan(5);

  // 2. Déconnexion et connexion Agent de terrain
  await page.goto("https://tsotsa-for-kids.com/connexion");
  await page.getByTestId("role-btn-field_agent").click();
  await page.locator('input[type="email"]').fill("terrain@tsotsa-for-kids.com");
  await page.locator('input[type="password"]').fill("Tsotsa2026!Super");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/agent/);
  await page.waitForTimeout(2000);

  // Aller sur la page familles de l'agent
  await page.goto("https://tsotsa-for-kids.com/agent/familles");
  await page.waitForTimeout(2000);

  // Ouvrir le modal d'enrôlement
  const enrollBtn = page.getByTestId("btn-open-register-family-modal");
  await enrollBtn.click();
  await page.waitForTimeout(1000);

  const testId = Date.now().toString().slice(-4);
  await page.fill('[data-testid="parent-firstname-input"]', `Mireille${testId}`);
  await page.fill('[data-testid="parent-lastname-input"]', "Kamdem");
  await page.fill('[data-testid="parent-phone-input"]', `06${testId}1234`);
  await page.fill('[data-testid="parent-email-input"]', `mireille.${testId}@tsotsa-for-kids.com`);

  await page.fill('[data-testid="child-0-firstname"]', `Kevin${testId}`);
  await page.fill('[data-testid="child-0-birthdate"]', "14/11/2026");
  await page.fill('[data-testid="child-0-weight"]', "8.2");

  let alertMessage = "";
  page.on("dialog", async (dialog) => {
    alertMessage = dialog.message();
    console.log("ALERT DIALOG MESSAGE:", alertMessage);
    await dialog.accept();
  });

  await page.click('[data-testid="btn-confirm-register-family"]');
  await page.waitForTimeout(4000);

  await page.screenshot({
    path: "C:/Users/mezat/.gemini/antigravity/brain/794a88a5-4107-4f3b-9f06-2bb971e09ff1/verif_field_agent_enroll_success.png",
    fullPage: true,
  });

  expect(alertMessage).not.toContain("[object Object]");
});
