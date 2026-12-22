// Auth + invite (P57 acceptance): sign up → onboarding; wrong password banner; invite accept.
// Each run makes fresh real (non-sandbox) accounts with a unique email.
import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'Ashwagandha-2026!';
const unique = (tag: string) =>
  `e2e-${tag}-${String(Date.now())}-${String(Math.floor(Math.random() * 1e6))}@example.test`;

async function signUp(page: Page, email: string, org = 'E2E Aggregator Co.') {
  await page.goto('/en/signup');
  await page.getByLabel('Full name').fill('Meera Kulkarni');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Organisation name').fill(org);
  await page.getByRole('combobox', { name: 'Org type' }).click();
  await page.getByRole('option', { name: 'Aggregator' }).click();
  await page.getByRole('button', { name: /Create workspace/ }).click();
  await expect(page).toHaveURL(/\/app\/onboarding$/);
}

test.describe('auth', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only');

  test('sign up lands on onboarding', async ({ page }) => {
    await signUp(page, unique('signup'));
  });

  test('wrong password shows the banner and focuses it', async ({ page }) => {
    const email = unique('wrongpw');
    await signUp(page, email);
    await page.context().clearCookies();
    await page.goto('/en/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('not-the-password-1');
    await page.getByRole('button', { name: /^Sign in/ }).click();
    const banner = page.getByRole('alert').filter({ hasText: 'Email or password is incorrect.' });
    await expect(banner).toBeVisible();
    await expect(banner).toBeFocused();

    // The right password goes through to ?next=.
    await page.goto('/en/login?next=/en/app/lots');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: /^Sign in/ }).click();
    await expect(page).toHaveURL(/\/app\/lots$/);
  });

  test('invite accept: a new account joins the org', async ({ page, baseURL }) => {
    const origin = new URL(baseURL ?? 'http://localhost:3000').origin;
    await signUp(page, unique('admin'), 'E2E Invite Org');
    const me = (await (await page.request.get('/api/q/me')).json()) as {
      data: { memberships: { orgId: string }[] };
    };
    const orgId = me.data.memberships[0]?.orgId;
    const invitee = unique('invitee');
    const res = await page.request.post('/api/cmd/member.invite', {
      data: { roles: ['PROCESSOR'], email: invitee },
      headers: { Origin: origin, 'X-Org-Id': orgId ?? '', 'Idempotency-Key': crypto.randomUUID() },
    });
    expect(res.ok(), await res.text()).toBe(true);
    const { data } = (await res.json()) as { data: { url: string } };

    await page.context().clearCookies();
    await page.goto(`/en${data.url}`);
    await expect(page.getByText('INVITATION', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Join E2E Invite Org/ })).toBeVisible();
    await expect(page.getByText('PROCESSOR', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveValue(invitee);
    await expect(page.getByLabel('Email')).toHaveAttribute('readonly', '');
    await page.getByLabel('Full name').fill('Farah Q.');
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: /Accept invitation/ }).click();
    await expect(page).toHaveURL(/\/app\/onboarding$|\/app$/);

    // The link is single-use.
    await page.goto(`/en${data.url}`);
    await expect(page.getByText('This invite was already used.')).toBeVisible();
  });

  test('an unknown invite token shows the invalid state', async ({ page }) => {
    await page.goto('/en/invite/this-token-does-not-exist-anywhere-0000');
    await expect(
      page.getByRole('heading', { name: "This invite link isn't valid." }),
    ).toBeVisible();
  });
});
