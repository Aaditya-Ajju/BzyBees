import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, type Page, test } from '@playwright/test';

const E2E_PASS = 'E2eTestPass#123';

interface SeedMetadata {
  runId: string;
  emails: {
    customer: string;
    vendor: string;
    partner: string;
    ops: string;
  };
  vendorId: string;
  vendorName: string;
  partnerId: string;
  itemId: string;
  itemName: string;
}

async function readSeedMetadata(): Promise<SeedMetadata> {
  const runId = process.env['E2E_RUN_ID'];
  if (!runId) {
    throw new Error('E2E_RUN_ID environment variable is required');
  }
  const raw = await fs.readFile(path.resolve(process.cwd(), `e2e/.seed-ids-${runId}.json`), 'utf8');
  return JSON.parse(raw) as SeedMetadata;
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
    const seed = await readSeedMetadata();

    for (const protectedRoute of ['/app', '/vendor', '/partner', '/ops']) {
      await page.goto(protectedRoute);
      await expect(page.getByText('401 Unauthenticated')).toBeVisible();
    }

    // Invalid credentials show alert error state
    await page.goto('/auth/sign-in');
    await page.getByLabel('Email').fill(seed.emails.customer);
    await page.getByLabel('Password').fill('WrongPassword#999');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    // Valid customer sign-in persists across reload and blocks privileged portals
    await signIn(page, seed.emails.customer);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Parcel Delivery Requests' })).toBeVisible();

    for (const forbiddenRoute of ['/vendor', '/partner', '/ops']) {
      await page.goto(forbiddenRoute);
      await expect(page.getByText('403 Forbidden')).toBeVisible();
    }
  });

  test('runs end-to-end Food + Parcel flows across Customer, Vendor, Ops, and Partner portals', async ({
    page,
  }, testInfo) => {
    const seed = await readSeedMetadata();
    const attemptTag = `${seed.runId}-r${String(testInfo.retry)}-${Date.now().toString(36)}`;
    const packageDesc = `E2E-${attemptTag} Legal Documents`;

    // 1. Customer creates a Parcel order on /app and captures its unique orderNumber
    await signIn(page, seed.emails.customer);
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
    await page.getByLabel('Package description').fill(packageDesc);

    const [parcelCreateRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/v1/parcel/orders') && res.request().method() === 'POST',
      ),
      page.getByRole('button', { name: 'Submit Parcel Request' }).click(),
    ]);
    expect(parcelCreateRes.status()).toBe(201);
    const parcelOrderNumber = (
      (await parcelCreateRes.json()) as { data: { order: { orderNumber: string } } }
    ).data.order.orderNumber;

    const customerParcelCard = page.locator('li', { hasText: parcelOrderNumber });
    await expect(customerParcelCard).toBeVisible();
    await expect(customerParcelCard.getByText(packageDesc)).toBeVisible();
    await expect(customerParcelCard.getByText('requested')).toBeVisible();

    // 2. Customer browses Food, checks out from this run's vendor, and captures foodOrderNumber
    await page.getByRole('link', { name: 'Food' }).click();
    await expect(page).toHaveURL(/\/food$/);
    await page.getByRole('button', { name: new RegExp(seed.vendorName) }).click();
    await expect(page.getByText(`${seed.itemName} (₹100.00)`)).toBeVisible();
    const itemRow = page.locator('li', { hasText: seed.itemName });
    await itemRow.getByRole('button', { name: '+' }).click();
    await itemRow.getByRole('button', { name: '+' }).click();
    await expect(page.getByText(/Item subtotal: ₹200\.00/)).toBeVisible();

    await page.getByLabel('Delivery contact name').fill('Arun');
    await page.getByLabel('Delivery contact phone').fill('+919876543210');
    await page.getByLabel('Delivery address').fill('50 Race Course Road');
    await page.getByLabel('Delivery city').fill('Coimbatore');
    await page.getByLabel('Delivery pincode').fill('641018');

    const [foodCreateRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/v1/food/orders') && res.request().method() === 'POST',
      ),
      page.getByRole('button', { name: 'Place Food Order' }).click(),
    ]);
    expect(foodCreateRes.status()).toBe(201);
    const foodOrderNumber = (
      (await foodCreateRes.json()) as { data: { order: { orderNumber: string } } }
    ).data.order.orderNumber;

    const customerFoodCard = page.locator('li', { hasText: foodOrderNumber });
    await expect(customerFoodCard).toBeVisible();
    await expect(customerFoodCard.getByText(`2x ${seed.itemName}`)).toBeVisible();
    await expect(customerFoodCard.getByText('placed')).toBeVisible();
    await signOut(page);

    // 3. Vendor accepts, prepares, and marks this exact food order ready_for_pickup
    await signIn(page, seed.emails.vendor);
    await page.goto('/vendor');
    await expect(page.getByRole('heading', { name: 'Restaurant Kitchen Queue' })).toBeVisible();
    const vendorOrderCard = page.locator('li', { hasText: foodOrderNumber });
    await expect(vendorOrderCard).toBeVisible();
    await expect(vendorOrderCard.getByText(`2x ${seed.itemName}`)).toBeVisible();

    await vendorOrderCard.getByRole('button', { name: 'Accept' }).click();
    await expect(vendorOrderCard.getByText('vendor_accepted')).toBeVisible();
    await vendorOrderCard.getByRole('button', { name: 'Start Preparing' }).click();
    await expect(vendorOrderCard.getByText('preparing')).toBeVisible();
    await vendorOrderCard.getByRole('button', { name: 'Ready for Pickup' }).click();
    await expect(vendorOrderCard.getByText('ready_for_pickup')).toBeVisible();
    await signOut(page);

    // 4. Ops assigns partner to these exact Parcel and Food orders
    await signIn(page, seed.emails.ops);
    await page.goto('/ops');
    await expect(page.getByRole('heading', { name: 'Operations Queue' })).toBeVisible();

    const opsParcelCard = page
      .locator('section', { hasText: 'Parcel Requests' })
      .locator('li', { hasText: parcelOrderNumber });
    await expect(opsParcelCard).toBeVisible();
    await opsParcelCard.getByPlaceholder('Partner user ID').fill(seed.partnerId);
    await opsParcelCard.getByRole('button', { name: 'Assign Partner' }).click();
    await expect(opsParcelCard.getByText('assigned')).toBeVisible();

    const opsFoodCard = page
      .locator('section', { hasText: 'Food Orders' })
      .locator('li', { hasText: foodOrderNumber });
    await expect(opsFoodCard).toBeVisible();
    await opsFoodCard.getByPlaceholder('Partner user ID').fill(seed.partnerId);
    await opsFoodCard.getByRole('button', { name: 'Assign Partner' }).click();
    await expect(opsFoodCard.getByPlaceholder('Partner user ID')).toBeHidden();
    await signOut(page);

    // 5. Partner sees both exact Parcel and Food deliveries and completes them
    await signIn(page, seed.emails.partner);
    await page.goto('/partner');
    await expect(page.getByRole('heading', { name: 'Assigned Deliveries' })).toBeVisible();

    const partnerParcelCard = page
      .locator('section', { hasText: 'Assigned Parcel Jobs' })
      .locator('li', { hasText: parcelOrderNumber });
    await expect(partnerParcelCard).toBeVisible();
    await partnerParcelCard.getByRole('button', { name: 'Mark Picked Up' }).click();
    await expect(partnerParcelCard.getByText('picked_up')).toBeVisible();
    await partnerParcelCard.getByRole('button', { name: 'Mark Delivered' }).click();
    await expect(partnerParcelCard.getByText('delivered')).toBeVisible();

    const partnerFoodCard = page
      .locator('section', { hasText: 'Assigned Food Deliveries' })
      .locator('li', { hasText: foodOrderNumber });
    await expect(partnerFoodCard).toBeVisible();
    await expect(partnerFoodCard.getByText(`2x ${seed.itemName}`)).toBeVisible();
    await partnerFoodCard.getByRole('button', { name: 'Mark Picked Up' }).click();
    await expect(partnerFoodCard.getByText('picked_up')).toBeVisible();
    await partnerFoodCard.getByRole('button', { name: 'Mark Delivered' }).click();
    await expect(partnerFoodCard.getByText('delivered')).toBeVisible();
  });
});
