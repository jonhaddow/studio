import { expect, test } from '@playwright/test';
import { open } from './helpers.ts';

test('parent pairs a kid device, kid builds, undoes, and shares to Arcade', async ({
	page,
	browser
}) => {
	// 1. Parent generates a 6-digit pairing code for Sam.
	await open(page, '/parent');
	await expect(page.getByRole('heading', { name: 'Sam' })).toBeVisible();
	await page.getByPlaceholder('Device label').fill('Test iPad');
	await page.getByRole('button', { name: 'Get 6-digit code' }).click();

	const status = page.getByRole('status');
	await expect(status).toContainText('Pairing code ready:');
	const text = (await status.textContent()) ?? '';
	const match = text.match(/(\d{6})/);
	expect(match).not.toBeNull();
	const code = match![1];

	// 2. Fresh logged-out browser context pairs as the kid with the 6-digit code.
	const kidContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
	const kidPage = await kidContext.newPage();
	await open(kidPage, '/login');
	await kidPage.getByLabel('6-digit pairing code').fill(code);
	await kidPage.getByRole('button', { name: /Start Building/ }).click();

	await expect(kidPage.getByRole('heading', { name: /Sam’s Workshop/ })).toBeVisible();

	// Kid cannot enter Parent Mode.
	await kidPage.goto('/parent');
	await expect(kidPage).toHaveURL(/\/$/);

	// 3. Kid starts from the Star Catcher starter kit.
	await kidPage.getByRole('button', { name: /Star Catcher/ }).click();
	await expect(kidPage).toHaveURL(/\/project\//);

	const iframe = kidPage.locator('iframe');
	await expect(iframe).toHaveAttribute('sandbox', 'allow-scripts');
	const sandboxSrc = await iframe.getAttribute('src');
	expect(sandboxSrc).toMatch(/^\/sandbox\//);

	// Verify strict sandbox CSP header on /sandbox/[id].
	const sandboxRes = await kidPage.request.get(sandboxSrc!);
	expect(sandboxRes.status()).toBe(200);
	const csp = sandboxRes.headers()['content-security-policy'] ?? '';
	expect(csp).toContain('sandbox allow-scripts');
	expect(csp).toContain("connect-src 'none'");

	// 4. Kid asks Studio AI to update the game (uses FAKE_AI=1).
	await kidPage.getByPlaceholder('Tell Studio what to build or change…').fill('Add golden stars');
	await kidPage.getByRole('button', { name: 'Build' }).click();
	await expect(kidPage.getByText('Add golden stars', { exact: true })).toBeVisible();
	await expect(kidPage.getByRole('button', { name: /Undo/ })).toBeVisible();

	// 5. Undo restores v1.
	await kidPage.getByRole('button', { name: /Undo/ }).click();
	await expect(kidPage.getByText('v1 / 2')).toBeVisible();

	// 6. Share to Family Arcade and verify it appears there.
	await kidPage.getByRole('button', { name: 'Share to Arcade' }).click();
	await expect(kidPage.getByRole('button', { name: /In Arcade/ })).toBeVisible();

	await kidPage.getByRole('link', { name: /Arcade/ }).click();
	await expect(kidPage.getByRole('heading', { name: 'Star Catcher' })).toBeVisible();

	// 7. Kid deletes a creation from the Workshop card (with confirmation) and from the project page.
	await kidPage.getByRole('link', { name: /Workshop/ }).click();
	await expect(kidPage.getByRole('heading', { name: 'Star Catcher' })).toBeVisible();

	await kidPage.getByRole('button', { name: 'Delete Star Catcher' }).click();
	await expect(kidPage.getByText('Delete this creation?')).toBeVisible();
	await kidPage.getByRole('button', { name: 'Cancel' }).click();
	await expect(kidPage.getByText('Delete this creation?')).toBeHidden();

	await kidPage.getByRole('button', { name: 'Delete Star Catcher' }).click();
	await kidPage.getByRole('button', { name: 'Delete', exact: true }).click();
	await expect(kidPage.getByText('No creations yet')).toBeVisible();

	// Create another creation and delete it from inside the project page.
	await kidPage.getByPlaceholder(/Name your new game/).fill('Temp Game');
	await kidPage.getByRole('button', { name: '+ New Creation' }).click();
	await expect(kidPage).toHaveURL(/\/project\//);
	await expect(kidPage.getByRole('heading', { name: 'Temp Game' })).toBeVisible();

	await kidPage.getByRole('button', { name: /Delete/ }).click();
	await kidPage.getByRole('button', { name: 'Yes, delete' }).click();
	await expect(kidPage).toHaveURL(/\/$/);
	await expect(kidPage.getByText('No creations yet')).toBeVisible();

	await kidContext.close();
});
