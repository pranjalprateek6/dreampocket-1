import { expect, test } from '@playwright/test';
import { addMoney, createPocket, logIn, PASSWORD, signUp } from './helpers.ts';

test('onboarding has three screens and three ways in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Save for your dreams' })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: 'Track every milestone' })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: 'Get rewarded' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Explore Demo' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Login' }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Get Started' }).click();
  await expect(page).toHaveURL(/signup/);
});

test('sign up explains what is wrong, then opens an empty account', async ({ page }) => {
  await page.goto('/signup');
  await page.getByLabel('Name').fill('Priya Test');
  await page.getByLabel('Email').fill('not-an-email');
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter an email address like name@example.com.')).toBeVisible();
  await expect(page.getByText('Use at least 8 characters.')).toBeVisible();

  await signUp(page);
  await expect(page.getByRole('main')).toContainText('₹0');
  await expect(page.getByText('No transactions yet')).toBeVisible();
});

test('savings are still there after logging out and in again', async ({ page }) => {
  const email = await signUp(page);
  await addMoney(page, 2500);
  await createPocket(page, 'Monsoon trek', 10000);
  await page.getByRole('button', { name: 'Save to this pocket' }).click();
  await page.getByRole('dialog').getByRole('textbox', { name: 'Amount' }).fill('1500');
  await page.getByRole('dialog').getByRole('button', { name: 'Save to Monsoon trek' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();

  await page.goto('/profile');
  await page.getByRole('button', { name: 'Logout' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/login/);
  await page.goto('/pockets');
  await expect(page).toHaveURL(/login/);

  await logIn(page, email, 'Wrong1Password');
  await expect(page.getByRole('alert')).toBeVisible();
  await logIn(page, email, PASSWORD);
  await expect(page.getByRole('link', { name: /Monsoon trek.*₹1,500/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Unallocated.*₹1,000/ })).toBeVisible();
});

test('edits, pauses, resumes, archives and restores a pocket', async ({ page }) => {
  await signUp(page);
  await addMoney(page, 1000);
  await createPocket(page, 'Camera', 5000);
  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByLabel('What are you saving for?').fill('Film camera');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Film camera', level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Resume saving' }).click();
  await expect(page.getByRole('button', { name: 'Save to this pocket' })).toBeVisible();

  await page.getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await expect(page).toHaveURL(/\/pockets$/);
  await page.getByRole('radio', { name: 'Archived 1' }).click();
  await page.getByRole('link', { name: /Film camera/ }).click();
  await page.getByRole('button', { name: 'Restore pocket' }).click();
  await expect(page.getByRole('button', { name: 'Save to this pocket' })).toBeVisible();
});

test('fills a goal and completes it', async ({ page }) => {
  await signUp(page);
  await addMoney(page, 1000);
  await createPocket(page, 'Headphones', 1000);
  await page.getByRole('button', { name: 'Save to this pocket' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Fill the pocket' }).click();
  await sheet.getByRole('button', { name: 'Save to Headphones' }).click();
  await expect(sheet).toContainText('Headphones is fully saved');
  await sheet.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await expect(page.getByText('Complete', { exact: true })).toBeVisible();
});

test('keeps the light theme and notification choices after a reload', async ({ page }) => {
  await signUp(page);
  await page.goto('/profile/settings');
  await page.getByRole('radio', { name: 'Light' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('switch', { name: /^Rewards/ }).click();
  await expect(page.getByRole('switch', { name: /^Rewards/ })).not.toBeChecked();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('switch', { name: /^Rewards/ })).not.toBeChecked();
});

test('customers cannot find the admin area', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/login/);
  await signUp(page);
  await page.goto('/admin/users');
  await expect(page.getByText('This page does not exist')).toBeVisible();
  expect((await page.request.get('/api/admin/users')).status()).toBe(404);
});

test('the opening screen fits small phones and short laptops', async ({ page }) => {
  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1024, 768], [1280, 720], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/welcome');
    const size = `${width}×${height}`;
    for (const button of [page.getByRole('link', { name: 'Get Started' }), page.getByRole('button', { name: 'Explore Demo' }), page.getByRole('button', { name: 'Next' })]) {
      await expect(button, size).toBeInViewport({ ratio: 1 });
    }
    // The floating buttons must not sit on top of the dreams to choose from.
    const last = (await page.getByRole('group', { name: 'Choose a dream' }).getByRole('button').last().boundingBox())!;
    const dock = (await page.getByRole('link', { name: 'Get Started' }).boundingBox())!;
    expect(last.y + last.height <= dock.y || last.x + last.width <= dock.x, `${size}: buttons cover a dream`).toBe(true);
    expect(last.y + last.height, `${size}: dreams are cut off`).toBeLessThanOrEqual(height);
  }
});
