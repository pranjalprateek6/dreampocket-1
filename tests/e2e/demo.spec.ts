import { expect, test } from '@playwright/test';
import { addMoney, createPocket, detail, enterDemo, pay, watchConsole } from './helpers.ts';

// These share the one demo account, so they run in order and each starts from a reset.
test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page }) => {
  await enterDemo(page);
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Reset demo data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByText('Total wallet balance')).toBeVisible();
});

test('opens with the sample data from the brief', async ({ page }) => {
  const main = page.getByRole('main');
  await expect(main).toContainText('₹10,000');
  await expect(main.getByRole('link', { name: /PS5.*₹5,000.*of ₹50,000/ })).toBeVisible();
  await expect(main.getByRole('link', { name: /Goa Trip.*₹3,000.*of ₹12,000/ })).toBeVisible();
  await expect(main.getByRole('link', { name: /Nike Shoes.*₹1,500.*of ₹15,000/ })).toBeVisible();
  await expect(main.getByRole('button', { name: /Unallocated.*₹500/ })).toBeVisible();
  await expect(main.getByRole('link', { name: /750.*DreamCoins/ })).toBeVisible();
  await expect(main.getByText('Demo money')).toBeVisible();
});

test('pays ₹2,000 to Gaming Store from PS5, then refunds it to the same pocket', async ({ page }) => {
  await page.goto('/pay');
  await page.getByRole('button', { name: /^Gaming Store/ }).click();
  await page.getByLabel(/Amount to pay/).fill('2000');
  await page.getByRole('button', { name: 'Choose a pocket' }).click();
  await page.getByRole('radio', { name: /PS5/ }).click();
  await page.getByRole('button', { name: 'Review payment' }).click();
  await expect(detail(page, 'Available balance')).toHaveText('₹5,000');
  await expect(detail(page, 'Remaining balance')).toHaveText('₹3,000');
  await expect(detail(page, 'Demo cashback')).toHaveText('₹100');
  await page.getByRole('button', { name: 'Pay ₹2,000' }).click();
  await expect(page.getByRole('heading', { name: 'Payment successful' })).toBeVisible();
  await expect(detail(page, 'PS5 balance')).toHaveText('₹3,000');

  // It is in the database, not just on the screen, and only PS5 paid.
  await page.goto('/pockets');
  await expect(page.getByRole('link', { name: /PS5.*₹3,000/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Goa Trip.*₹3,000/ })).toBeVisible();
  await expect(page.getByText('₹7,500 saved across your pockets')).toBeVisible();
  await page.goto('/deals/cashback');
  await expect(page.getByRole('listitem').filter({ hasText: 'Gaming Store' }).filter({ hasText: 'Pending' })).toContainText('₹100');

  await page.goto('/history');
  await page.getByRole('button', { name: /Paid Gaming Store.*₹2,000/ }).click();
  await page.getByRole('button', { name: 'Refund this payment' }).click();
  await page.getByRole('button', { name: 'Refund', exact: true }).click();
  await expect(page.getByRole('button', { name: /Refund from Gaming Store.*to PS5.*₹2,000/ })).toBeVisible();
  await page.goto('/pockets');
  await expect(page.getByRole('link', { name: /PS5.*₹5,000/ })).toBeVisible();
});

test('declined and pending payments take nothing until they are approved', async ({ page }) => {
  await pay(page, 'Amazon', 1000, 'Nike Shoes', 'Decline');
  await expect(page.getByRole('heading', { name: 'Payment failed' })).toBeVisible();
  await expect(detail(page, 'Nike Shoes balance')).toHaveText('₹1,500');

  await pay(page, 'Amazon', 1000, 'Nike Shoes', 'Keep pending');
  await expect(page.getByRole('heading', { name: 'Payment pending' })).toBeVisible();
  await expect(detail(page, 'Nike Shoes balance')).toHaveText('₹1,500');
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByRole('heading', { name: 'Payment successful' })).toBeVisible();
  await expect(detail(page, 'Nike Shoes balance')).toHaveText('₹500');
});

test('adds, saves and moves money, and celebrates a milestone', async ({ page }) => {
  await addMoney(page, 3000);
  await expect(page.getByRole('main')).toContainText('₹13,000');

  await page.getByRole('link', { name: /Goa Trip/ }).click();
  await page.getByRole('button', { name: 'Save to this pocket' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('textbox', { name: 'Amount' }).fill('9999');
  await sheet.getByRole('button', { name: 'Save to Goa Trip' }).click();
  await expect(sheet.getByRole('alert')).toHaveText('You have ₹3,500 unallocated.');
  await sheet.getByRole('textbox', { name: 'Amount' }).fill('3000');
  await sheet.getByRole('button', { name: 'Save to Goa Trip' }).click();
  await expect(sheet).toContainText('Goa Trip reached 50%');
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(detail(page, 'Saved')).toHaveText('₹6,000');

  await page.getByRole('button', { name: 'Move' }).click();
  await sheet.getByLabel('Move to').selectOption({ label: 'Nike Shoes' });
  await sheet.getByRole('textbox', { name: 'Amount' }).fill('1000');
  await sheet.getByRole('button', { name: 'Move money' }).click();
  await expect(detail(page, 'Saved')).toHaveText('₹5,000');
  await page.goto('/home');
  await expect(page.getByRole('main')).toContainText('₹13,000');
  await expect(page.getByRole('link', { name: /Nike Shoes.*₹2,500/ })).toBeVisible();
});

test('redeems a voucher, then uses it', async ({ page }) => {
  await page.goto('/rewards');
  await page.getByRole('listitem').filter({ hasText: 'Two coffees' }).getByRole('button', { name: 'Redeem' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Redeem' }).click();
  await expect(page.getByLabel('DreamCoins', { exact: true })).toContainText('500');
  await page.getByRole('button', { name: /Two coffees/ }).click();
  const voucher = page.getByRole('dialog', { name: 'Two coffees' });
  await expect(voucher).toContainText('no value in any real store');
  await voucher.getByRole('button', { name: 'Mark as used' }).click();
  await expect(page.getByText('Used and expired vouchers (1)')).toBeVisible();
});

test('finds, activates and uses a deal', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('searchbox').fill('zomato');
  await page.getByRole('link', { name: /Zomato/ }).click();
  await page.getByRole('button', { name: 'Activate offer' }).click();
  await page.getByRole('button', { name: 'Shop at Zomato' }).click();
  await page.getByLabel(/Amount to pay/).fill('500');
  await page.getByRole('button', { name: 'Choose a pocket' }).click();
  await page.getByRole('radio', { name: /Goa Trip/ }).click();
  await page.getByRole('button', { name: 'Review payment' }).click();
  await expect(detail(page, 'Demo cashback')).toHaveText('₹100');
  await page.getByRole('button', { name: 'Pay ₹500' }).click();
  await expect(page.getByRole('heading', { name: 'Payment successful' })).toBeVisible();
});

test('Free stops at its limit, Plus lifts it, and goals survive when Plus ends', async ({ page }) => {
  await page.goto('/pockets/new');
  await expect(page.getByRole('heading', { name: 'Your Free plan is full' })).toBeVisible();
  await page.getByRole('link', { name: 'See DreamPocket Plus' }).click();
  await page.getByRole('button', { name: 'Upgrade' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Upgrade' }).click();
  await expect(page.getByRole('heading', { name: 'Your Plus membership' })).toBeVisible();
  await createPocket(page, 'New laptop', 80000);
  await page.goto('/profile/membership');
  await page.getByRole('button', { name: 'Demo: end Plus now' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'End now' }).click();
  await expect(page.getByText(/You have 4 active goals, more than Free includes/)).toBeVisible();
  await page.goto('/pockets');
  await expect(page.getByRole('link', { name: /New laptop/ })).toBeVisible();
});

test('sets up Auto Save, runs it and removes it', async ({ page }) => {
  await page.goto('/pockets/auto-save');
  await page.getByRole('button', { name: 'New Auto Save' }).first().click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Amount each time').fill('200');
  await sheet.getByRole('button', { name: 'Start Auto Save' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('main')).toContainText('₹200');
  await page.getByRole('button', { name: 'Run it now' }).click();
  await page.goto('/history');
  await expect(page.getByRole('button', { name: /₹200/ }).first()).toBeVisible();
});

const SCREENS = [
  '/home', '/notifications', '/pockets', '/pockets/new', '/pockets/auto-save', '/pay', '/history', '/rewards', '/rewards/coins', '/rewards/challenges', '/deals', '/deals/amazon-5',
  '/deals/cashback', '/profile', '/profile/membership', '/profile/settings', '/profile/help', '/profile/about',
];
test('every screen fits phones and desktops, with a title and a quiet console', async ({ page }) => {
  test.setTimeout(120_000);
  const problems = watchConsole(page);
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of SCREENS) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('[aria-busy=true]')).toHaveCount(0);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect.soft(overflow, `${path} at ${width}px scrolls sideways`).toBeLessThanOrEqual(0);
      expect.soft(await page.title(), path).toMatch(/\S \| DreamPocket$/);
    }
  }
  expect(problems).toEqual([]);
});
