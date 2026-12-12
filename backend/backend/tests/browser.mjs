import { chromium } from '../../../frontend/node_modules/playwright-core/index.mjs';
import { configureTestEnv, initTestDatabase, teardownTestDatabase } from './helpers/testSetup.js';
import { createApp } from '../src/app.js';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import assert from 'node:assert/strict';
const c = configureTestEnv();
assert(
  c.db.database.startsWith('shopsphere_qa_') &&
    !c.db.connectionString &&
    !c.email.isConfigured &&
    !c.payment.razorpay.isConfigured,
);
let server,
  browser,
  stage = 'setup';
try {
  const pool = await initTestDatabase();
  const app = createApp();
  const password = 'Qa' + randomUUID() + '1';
  const email = 'customer@example.test';
  const admin = { email: 'admin@example.test', password, fullName: 'QA Manager' };
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send(admin).expect(201);
  await pool.query("UPDATE users SET role='admin' WHERE email=$1", [admin.email]);
  const login = await agent
    .post('/api/v1/auth/login')
    .send({ email: admin.email, password })
    .expect(200);
  const post = (path, body) =>
    agent
      .post('/api/v1/' + path)
      .set('X-CSRF-Token', login.body.data.csrfToken)
      .send(body)
      .expect(201);
  const category = await post('categories', { name: 'Test catalog' });
  const fixture = {
    categoryId: category.body.data.id,
    name: 'QA Headphones',
    sku: 'PHONES',
    price: 525,
    compareAtPrice: 700,
    initialStock: 6,
    isFeatured: true,
  };
  await post('products', fixture);
  await post('admin/coupons', {
    code: 'QA10',
    discountType: 'percentage',
    discountValue: 10,
    minOrderPaise: 100,
  });
  const variant = await post('products', {
    ...fixture,
    name: 'QA Speakers',
    sku: 'SPEAKER',
    variants: [
      { title: 'Small', sku: 'S-SM', price: 300, initialStock: 0 },
      { title: 'Large', sku: 'S-LG', price: 400, initialStock: 2 },
    ],
  });
  server = app.listen(0, 'localhost');
  await new Promise((resolve) => server.once('listening', resolve));
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('resource')) errors.push('Console error');
  });
  page.on('pageerror', (e) => {
    errors.push(e.name);
    console.log('page error', e.name);
  });
  page.on('response', (r) => {
    if (
      r.status() >= 400 &&
      r.url().includes('/api/v1/') &&
      !(r.status() === 401 && r.url().endsWith('/auth/me'))
    ) {
      errors.push(r.status());
      console.log('API error', r.status(), new URL(r.url()).pathname);
    }
  });
  page.on('dialog', (d) => d.accept());
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/v1/')) {
      url.host = 'localhost:' + server.address().port;
      return route.continue({ url: url.href });
    }
    if (url.origin !== 'http://localhost:5173' || route.request().method() !== 'GET')
      return route.abort();
    return route.continue();
  });
  const go = async (path) => {
    stage = path;
    await page.goto('http://localhost:5173' + path, { waitUntil: 'domcontentloaded' });
  };
  const see = (t) => page.getByText(t, { exact: true }).first().waitFor();
  const click = (t) => page.getByText(t, { exact: true }).first().click();
  const fill = async (data) => {
    for (const [k, v] of Object.entries(data)) await page.locator('[name="' + k + '"]').fill(v);
  };
  await go('/products?search=Headphones');
  await see('QA Headphones');
  assert.equal(await page.getByText('QA Speakers', { exact: true }).count(), 0);
  await click('Add to Cart');
  await see('Added to cart');
  await go('/cart');
  await see('QA Headphones');
  const change = async (name, method) => {
    const response = page.waitForResponse(
      (r) => r.request().method() === method && r.url().includes('/cart/'),
    );
    await page.getByRole('button', { name, exact: true }).click();
    assert((await response).ok());
  };
  await change('Increase quantity', 'PATCH');
  await change('Decrease quantity', 'PATCH');
  await page.getByPlaceholder('Coupon code').fill('QA10');
  await change('Apply', 'POST');
  await change('Remove', 'DELETE');
  console.log('PASS search and guest cart persistence');
  await go('/register');
  await fill({ fullName: 'QA Customer', email, password, confirmPassword: password });
  await click('Create Account');
  await see('My Orders');
  await page.getByPlaceholder('Add your phone number').fill('9000000000');
  await click('Save Changes');
  await see('Profile updated successfully');
  await go('/products/' + variant.body.data.id);
  await page.locator('select').first().waitFor();
  await page.locator('select').first().selectOption({ label: 'Small · ₹300 · 0 available' });
  await page
    .getByText(/Out of stock/)
    .first()
    .waitFor();
  await page.locator('select').first().selectOption({ label: 'Large · ₹400 · 2 available' });
  await page.getByRole('button', { name: 'Toggle wishlist' }).click();
  await page.locator('[aria-label="Toggle wishlist"][aria-pressed=true]').waitFor();
  await go('/wishlist');
  await page
    .getByText(/QA Speakers/)
    .first()
    .waitFor();
  await page.context().clearCookies({ name: 'access_token' });
  const refreshed = page.waitForResponse(
    (r) => r.url().endsWith('/auth/refresh') && r.request().method() === 'POST',
  );
  await go('/checkout');
  assert((await refreshed).ok());

  await click('+ Add address');
  await fill({
    recipientName: 'QA Customer',
    phone: '9000000000',
    line1: '1 Example Road',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411001',
  });
  await click('Save address');
  await page.locator('input[name=address]').waitFor();
  await click('Edit');
  await fill({ line2: 'Example Park' });
  await click('Save address');
  await page
    .getByText(/Example Park/)
    .first()
    .waitFor();
  await page.getByLabel('Delivery service').selectOption('express');
  await page.getByLabel('Delivery service').waitFor();
  console.log('PASS session, wishlist, guest merge and address');
  stage = 'order';
  await page.getByRole('button', { name: /Place order/ }).click();
  await see('Order received');
  await click('View invoice');
  await see('Print or save PDF');
  await go('/orders');
  await click('Details and tracking →');
  await see('Shipment tracking');
  await click('Cancel order');
  await page
    .getByText(/cancelled/)
    .first()
    .waitFor();
  console.log('PASS COD order, invoice, tracking and cancellation');
  await go('/addresses');
  await click('+ Add address');
  await fill({
    recipientName: 'Second Recipient',
    phone: '9000000001',
    line1: '2 Example Road',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411001',
  });
  await click('Save address');
  await click('Set default');
  const second = page.locator('section').filter({ hasText: 'Second Recipient' }).last();
  await second
    .getByText(/Default/)
    .first()
    .waitFor();
  await second.getByText('Delete').click();
  await page.getByText(/Second Recipient/).waitFor({ state: 'hidden' });
  console.log('PASS refresh and default address changes');
  await go('/products?search=Headphones');
  await page.getByRole('button', { name: 'Add to wishlist' }).click();
  await see('Added to wishlist');
  await go('/wishlist');
  await click('Move to Cart');
  await see('Moved to cart');
  await go('/cart');
  await click('Clear Cart');
  await page.getByRole('dialog').getByText('Clear Cart', { exact: true }).click();
  await see('Your cart is empty');
  console.log('PASS wishlist move and cart clear');
  await go('/products?search=Headphones');
  await click('Add to Cart');
  await see('Added to cart');
  await go('/checkout');
  await page.getByRole('button', { name: /Place order/ }).click();
  await see('Order received');
  await go('/account');
  await click('Sign Out');
  await see('Sign In');
  await page.getByPlaceholder('Enter your email').fill(email);
  await page.getByPlaceholder('Enter your password').fill(password);
  await click('Sign In');
  await see('My Orders');
  await go('/admin');
  await see('My Orders');
  console.log('PASS logout, login and customer route guard');
  await click('Sign Out');
  await see('Sign In');
  await page.getByPlaceholder('Enter your email').fill(admin.email);
  await page.getByPlaceholder('Enter your password').fill(password);
  await click('Sign In');
  await see('Store management');
  await go('/wishlist');
  await see('Your wishlist is empty');
  await go('/admin');
  await page.getByRole('heading', { name: 'Store management' }).waitFor();
  for (const section of ['products', 'inventory', 'orders', 'sales', 'revenue']) {
    stage = section;
    await page.getByRole('button', { name: section, exact: true }).click();
    await page.locator('main fieldset').waitFor();
    const patch = async (label) => {
      const saved = page.waitForResponse((r) => r.request().method() === 'PATCH');
      await page.getByRole('button', { name: label }).first().click();
      const response = await saved;
      if (!response.ok()) console.log('FAIL admin operation', (await response.json()).code);
      assert(response.ok());
      await page.locator('main fieldset').waitFor();
    };
    if (section === 'orders') {
      await page.getByLabel('Order status').first().selectOption('processing');
      await patch('Update status');
      await fill({ carrier: 'QA Carrier', trackingNumber: 'QA001' });
      await page.getByLabel('Shipment status').first().selectOption('shipped');
      await patch('Save shipment');
    }
    if (section === 'products') {
      await page.locator('input[name=price]:visible').first().fill('510');
      await patch('Update product');
    }
    if (section === 'inventory') {
      await page.locator('[name=quantityOnHand]').first().fill('8');
      await patch('Update inventory');
    }
  }
  console.log('PASS admin views and edits');
  await go('/account');
  await click('Sign Out');
  await see('Sign In');
  await page.getByPlaceholder('Enter your email').fill(email);
  await page.getByPlaceholder('Enter your password').fill(password);
  await click('Sign In');
  await see('My Orders');
  await go('/orders');
  await click('Details and tracking →');
  await page
    .getByText(/QA Carrier QA001/)
    .first()
    .waitFor();
  console.log('PASS customer shipment tracking');
  assert.deepEqual(errors, []);
  console.log('PASS browser assertions');
} catch (e) {
  console.log(
    'FAIL',
    stage,
    e.name,
    e.stack
      ?.split('\n')
      .filter((l) => l.includes('browser.mjs'))
      .at(-1),
  );
  process.exitCode = 1;
} finally {
  await browser?.close();
  server?.close();
  await teardownTestDatabase();
}
