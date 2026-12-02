'use strict';
const {test, expect} = require('@playwright/test');

test('the retired game has no entrance or loadable assets and the SCARLET room still opens', async ({page, request}) => {
  await page.goto('/universum/');
  await expect(page.locator('#catalogCount')).toHaveText('17 EINSTIEGE · 6 THEMEN');
  await expect(page.locator('#realmsRoomButton, [data-project-id="halveth-realms"]')).toHaveCount(0);
  for (const file of ['cockpit-realms.mjs', 'realms-model.mjs', 'vendor/realms/shared/world.mjs', 'api/projects/halveth-realms.json']) {
    expect((await request.get('/universum/' + file)).status(), file).toBe(404);
  }
  await page.locator('#catalogToggle').click();
  await page.locator('#projectList [data-project-id="halveth-scarlet"]').click();
  await page.locator('#inspectHeroModel').click();
  await expect(page.locator('#scarletRoom')).toBeVisible();
  await page.locator('#scarletExit').click();
  await expect(page.locator('#scarletRoom')).toBeHidden();
});
