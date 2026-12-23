import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { config } from '../../server/config.ts';

/** Collects anything the browser complains about, so a test can insist on silence. */
export function watchConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`${page.url()} ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`${page.url()} ${e.message}`));
  return problems;
}

export async function enterDemo(page: Page) {
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Explore Demo' }).click();
  await expect(page.getByText('Total wallet balance')).toBeVisible();
}

export const PASSWORD = 'Passw0rdOk';
export async function signUp(page: Page, name = 'Priya Test') {
  const email = `${randomUUID()}@example.test`;
  await page.goto('/signup');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Total wallet balance')).toBeVisible();
  return email;
}

export async function logIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
}

export async function logInAsAdmin(page: Page) {
  await logIn(page, config.admin.email, config.admin.password!);
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
}

export async function addMoney(page: Page, rupees: number) {
  await page.goto('/home');
  await page.getByRole('button', { name: 'Add Money' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('textbox', { name: 'Amount' }).fill(String(rupees));
  await sheet.getByRole('button', { name: 'Add money' }).click();
  await expect(sheet).toBeHidden();
}

export async function createPocket(page: Page, name: string, target: number) {
  await page.goto('/pockets/new');
  await page.getByLabel('What are you saving for?').fill(name);
  await page.getByLabel('Target amount').fill(String(target));
  await page.getByRole('button', { name: 'Create pocket' }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
}

/** Goes through every payment step and stops at the result. */
export async function pay(page: Page, merchant: string, rupees: number, pocket: string, outcome: 'Approve' | 'Keep pending' | 'Decline' = 'Approve') {
  await page.goto('/pay');
  await page.getByRole('button', { name: new RegExp(`^${merchant}`) }).click();
  await page.getByLabel(/Amount to pay/).fill(String(rupees));
  await page.getByRole('button', { name: 'Choose a pocket' }).click();
  await page.getByRole('radio', { name: new RegExp(pocket) }).click();
  await page.getByRole('button', { name: 'Review payment' }).click();
  await page.getByRole('radio', { name: outcome }).click();
  await page.getByRole('button', { name: /^Pay ₹/ }).click();
}

/** The value beside a label in a list of details. */
export const detail = (page: Page, label: string) => page.locator('dl > div').filter({ has: page.locator('dt', { hasText: new RegExp(`^${label}$`) }) }).locator('dd');
