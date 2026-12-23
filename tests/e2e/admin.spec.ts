import { expect, test } from '@playwright/test';
import { addMoney, createPocket, logInAsAdmin, pay, signUp, watchConsole } from './helpers.ts';

test('an offer made by an administrator reaches customers', async ({ page, browser }) => {
  await logInAsAdmin(page);
  await page.getByRole('link', { name: 'Offers' }).click();
  await page.getByRole('button', { name: 'New offer' }).click();
  const form = page.getByRole('dialog');
  await form.getByRole('button', { name: 'Create offer' }).click();
  await expect(form.getByText('Enter a title.')).toBeVisible();
  await expect(form.getByText('Enter a percentage above 0.')).toBeVisible();
  await form.getByLabel('Title').fill('Monsoon demo cashback');
  await form.getByLabel('Merchant').selectOption({ label: 'Metro Mart' });
  await form.getByLabel('Percentage', { exact: true }).fill('12.5');
  await form.getByRole('button', { name: 'Create offer' }).click();
  await expect(form).toBeHidden();
  await expect(page.getByRole('row', { name: /Monsoon demo cashback.*12\.5% cashback/ })).toBeVisible();

  const customer = await (await browser.newContext()).newPage();
  await signUp(customer);
  await customer.goto('/deals');
  await customer.getByRole('searchbox').fill('monsoon');
  await expect(customer.getByRole('link', { name: /Metro Mart.*12\.5%/ })).toBeVisible();
});

test('a cashback decision reaches the customer’s wallet', async ({ page, browser }) => {
  const customer = await (await browser.newContext()).newPage();
  await signUp(customer, 'Farah Cashback');
  await addMoney(customer, 2000);
  await createPocket(customer, 'Console', 5000);
  await customer.getByRole('button', { name: 'Save to this pocket' }).click();
  await customer.getByRole('dialog').getByRole('textbox', { name: 'Amount' }).fill('2000');
  await customer.getByRole('dialog').getByRole('button', { name: 'Save to Console' }).click();
  await customer.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await pay(customer, 'Gaming Store', 1000, 'Console');
  await expect(customer.getByRole('heading', { name: 'Payment successful' })).toBeVisible();

  await logInAsAdmin(page);
  await page.getByRole('link', { name: 'Cashback', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm ₹50 for Farah Cashback' }).click();
  await expect(page.getByRole('row', { name: /Gaming Store.*Farah Cashback.*Confirmed/ })).toBeVisible();
  await customer.goto('/home');
  await expect(customer.getByRole('button', { name: /Unallocated.*₹50/ })).toBeVisible();
});

test('pricing, milestones, DreamCoins and memberships can be changed', async ({ page, browser }) => {
  const customer = await (await browser.newContext()).newPage();
  await signUp(customer, 'Dev Member');

  await logInAsAdmin(page);
  await page.getByRole('link', { name: 'Membership' }).click();
  const plus = page.locator('form').filter({ has: page.getByRole('button', { name: 'Save DreamPocket Plus' }) });
  await plus.getByLabel('Price per month').fill('249');
  await plus.getByRole('button', { name: 'Save DreamPocket Plus' }).click();
  await expect(page.getByText('DreamPocket Plus saved')).toBeVisible();
  await customer.goto('/profile/membership');
  await expect(customer.getByRole('columnheader', { name: /DreamPocket Plus/ })).toContainText('₹249');
  await plus.getByLabel('Price per month').fill('199');
  await plus.getByRole('button', { name: 'Save DreamPocket Plus' }).click();
  await customer.reload();
  await expect(customer.getByRole('columnheader', { name: /DreamPocket Plus/ })).toContainText('₹199');

  await page.getByRole('link', { name: 'Rewards' }).click();
  await page.getByRole('button', { name: 'Edit the 75% milestone' }).click();
  await page.getByRole('dialog').getByLabel('DreamCoins').fill('333');
  await page.getByRole('dialog').getByRole('button', { name: 'Save milestone' }).click();
  await customer.goto('/rewards');
  await expect(customer.getByRole('listitem').filter({ hasText: '75%' })).toContainText('333');

  await page.getByRole('link', { name: 'Users' }).click();
  await page.getByRole('searchbox').fill('Dev Member');
  await page.getByRole('button', { name: 'Manage Dev Member' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Give Plus' }).click();
  await expect(sheet.getByRole('button', { name: 'End Plus' })).toBeVisible();
  await sheet.getByLabel('Add or remove').fill('150');
  await sheet.getByLabel('Reason, shown to the user').fill('Thanks for testing');
  await sheet.getByRole('button', { name: 'Update DreamCoins' }).click();
  await expect(sheet.getByRole('heading', { name: 'DreamCoins: 250' })).toBeVisible();
  await customer.goto('/rewards/coins');
  await expect(customer.getByText('Thanks for testing')).toBeVisible();

  await sheet.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByText('adjusted a user’s DreamCoins').first()).toBeVisible();
});

test('creates a voucher and a challenge, and refuses an impossible one', async ({ page }) => {
  await logInAsAdmin(page);
  await page.getByRole('link', { name: 'Rewards' }).click();
  await page.getByRole('button', { name: 'New voucher' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Title').fill('Free demo dessert');
  await form.getByLabel('Fictional brand').fill('Tiffin Lane');
  await form.getByLabel('DreamCoins').fill('90');
  await form.getByRole('button', { name: 'Create voucher' }).click();
  await expect(page.getByRole('row', { name: /Free demo dessert.*90/ })).toBeVisible();

  await page.getByRole('link', { name: 'Challenges' }).click();
  await page.getByRole('button', { name: 'New challenge' }).click();
  await form.getByLabel('Title').fill('Ten good days');
  await form.getByLabel('Type').selectOption({ label: 'Save on days in a row' });
  await form.getByLabel('Days in a row').fill('10');
  await form.getByLabel('Time allowed, days').fill('5');
  await form.getByRole('button', { name: 'Create challenge' }).click();
  await expect(form.getByText('Allow at least 10 days.')).toBeVisible();
  await form.getByLabel('Time allowed, days').fill('20');
  await form.getByRole('button', { name: 'Create challenge' }).click();
  await expect(page.getByRole('row', { name: /Ten good days.*10 days in a row/ })).toBeVisible();
});

test('every admin screen fits phones and desktops with a quiet console', async ({ page }) => {
  const problems = watchConsole(page);
  await logInAsAdmin(page);
  for (const width of [320, 390, 820, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['', '/users', '/goals', '/transactions', '/cashback', '/offers', '/rewards', '/challenges', '/membership']) {
      await page.goto(`/admin${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('[aria-busy=true]')).toHaveCount(0);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect.soft(overflow, `/admin${path} at ${width}px scrolls sideways`).toBeLessThanOrEqual(0);
    }
  }
  expect(problems).toEqual([]);
});
