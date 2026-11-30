import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, type Page, test } from '@playwright/test';

const E2E_PASS = 'E2eTestPass#123';

interface SeedIds {
  vendorId: string;
  partnerId: string;
  itemId: string;
}

async function readSeedIds(): Promise<SeedIds> {
  const raw = await fs.readFile(path.resolve(process.cwd(), 'e2e/.seed-ids.json'), 'utf8');
  return JSON.parse(raw) as SeedIds;
}

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/auth/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(E2E_PASS);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/app$/);
}

async function signOut(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(
    page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Sign in' }),
  ).toBeVisible();
}

test.describe('BzyBees Parcel + Food MVP Browser E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/v1/food/**', async (route) => {
      await route.continue({
        headers: {
          ...route.request().headers(),
          'x-allow-test-seeds': '1',
        },
      });
    });
  });

  test('enforces unauthenticated 401 and customer 403 portal isolation, and shows login errors', async ({
    page,
  }) => {
    for (const protectedRoute of ['/app', '/vendor', '/partner', '/ops']) {
      await page.goto(protectedRoute);
      await expect(page.getByText('401 Unauthenticated')).toBeVisible();
    }

    // Invalid credentials show alert error state
    await page.goto('/auth/sign-in');
    await page.getByLabel('Email').fill('e2e-customer@example.com');
    await page.getByLabel('Password').fill('WrongPassword#999');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    // Valid customer sign-in persists across reload and blocks privileged portals
    await signIn(page, 'e2e-customer@example.com');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Parcel Delivery Requests' })).toBeVisible();

    for (const forbiddenRoute of ['/vendor', '/partner', '/ops']) {
      await page.goto(forbiddenRoute);
      await expect(page.getByText('403 Forbidden')).toBeVisible();
    }
  });

  test('runs end-to-end Food + Parcel flows across Customer, Vendor, Ops, and Partner portals', async ({
    page,
  }) => {
    const seed = await readSeedIds();

    // 1. Customer creates a Parcel order on /app
    await signIn(page, 'e2e-customer@example.com');
    await page.getByLabel('Pickup contact name').fill('Arun');
    await page.getByLabel('Pickup contact phone').fill('+919876543210');
    await page.getByLabel('Pickup address line 1').fill('10 Avinashi Road');
    await page.getByLabel('Pickup city').fill('Coimbatore');
    await page.getByLabel('Pickup pincode').fill('641018');
    await page.getByLabel('Delivery contact name').fill('Bala');
    await page.getByLabel('Delivery contact phone').fill('+919876543211');
    await page.getByLabel('Delivery address line 1').fill('25 RS Puram');
    await page.getByLabel('Delivery city').fill('Coimbatore');
    await page.getByLabel('Delivery pincode').fill('641002');
    await page.getByLabel('Package description').fill('E2E Legal Documents');
    await page.getByRole('button', { name: 'Submit Parcel Request' }).click();
    await expect(page.getByText('E2E Legal Documents')).toBeVisible();

    // 2. Customer browses Food, checks out from E2E-Kovai Kitchen, and sees order placed
    await page.getByRole('link', { name: 'Food' }).click();
    await expect(page).toHaveURL(/\/food$/);
    await page.getByRole('button', { name: /E2E-Kovai Kitchen/ }).click();
    await expect(page.getByText('E2E Masala Dosa (₹100.00)')).toBeVisible();
    await page.getByRole('button', { name: '+' }).first().click();
    await page.getByRole('button', { name: '+' }).first().click();
    await expect(page.getByText(/Item subtotal: ₹200\.00/)).toBeVisible();

    await page.getByLabel('Delivery contact name').fill('Arun');
    await page.getByLabel('Delivery contact phone').fill('+919876543210');
    await page.getByLabel('Delivery address').fill('50 Race Course Road');
    await page.getByLabel('Delivery city').fill('Coimbatore');
    await page.getByLabel('Delivery pincode').fill('641018');
    await page.getByRole('button', { name: 'Place Food Order' }).click();

    await expect(page.getByText(/2x E2E Masala Dosa/)).toBeVisible();
    await expect(page.getByText('placed').first()).toBeVisible();
    await signOut(page);

    // 3. Vendor accepts, prepares, and marks food order ready_for_pickup
    await signIn(page, 'e2e-vendor@example.com');
    await page.goto('/vendor');
    await expect(page.getByRole('heading', { name: 'Restaurant Kitchen Queue' })).toBeVisible();
    await expect(page.getByText('2x E2E Masala Dosa')).toBeVisible();
    await page.getByRole('button', { name: 'Accept' }).first().click();
    await expect(page.getByText('vendor_accepted').first()).toBeVisible();
    await page.getByRole('button', { name: 'Start Preparing' }).first().click();
    await expect(page.getByText('preparing').first()).toBeVisible();
    await page.getByRole('button', { name: 'Ready for Pickup' }).first().click();
    await expect(page.getByText('ready_for_pickup').first()).toBeVisible();
    await signOut(page);

    // 4. Ops assigns partner to both Parcel and Food orders
    await signIn(page, 'e2e-ops@example.com');
    await page.goto('/ops');
    await expect(page.getByRole('heading', { name: 'Operations Queue' })).toBeVisible();

    const parcelCard = page.locator('li', { hasText: 'E2E Legal Documents' }).first();
    await parcelCard.getByPlaceholder('Partner user ID').fill(seed.partnerId);
    await parcelCard.getByRole('button', { name: 'Assign Partner' }).click();
    await expect(parcelCard.getByText('assigned')).toBeVisible();

    const foodSection = page.locator('section', { hasText: 'Food Orders' });
    await foodSection.getByPlaceholder('Partner user ID').first().fill(seed.partnerId);
    await foodSection.getByRole('button', { name: 'Assign Partner' }).first().click();
    await signOut(page);

    // 5. Partner sees both Parcel and Food deliveries and completes them
    await signIn(page, 'e2e-partner@example.com');
    await page.goto('/partner');
    await expect(page.getByRole('heading', { name: 'Assigned Deliveries' })).toBeVisible();

    const partnerParcelSection = page.locator('section', { hasText: 'Assigned Parcel Jobs' });
    await expect(partnerParcelSection.getByText(/10 Avinashi Road/)).toBeVisible();
    await partnerParcelSection.getByRole('button', { name: 'Mark Picked Up' }).first().click();
    await expect(partnerParcelSection.getByText('picked_up')).toBeVisible();
    await partnerParcelSection.getByRole('button', { name: 'Mark Delivered' }).first().click();
    await expect(partnerParcelSection.getByText('delivered')).toBeVisible();

    const partnerFoodSection = page.locator('section', { hasText: 'Assigned Food Deliveries' });
    await expect(partnerFoodSection.getByText('2x E2E Masala Dosa')).toBeVisible();
    await partnerFoodSection.getByRole('button', { name: 'Mark Picked Up' }).first().click();
    await expect(partnerFoodSection.getByText('picked_up')).toBeVisible();
    await partnerFoodSection.getByRole('button', { name: 'Mark Delivered' }).first().click();
    await expect(partnerFoodSection.getByText('delivered')).toBeVisible();
  });
});
