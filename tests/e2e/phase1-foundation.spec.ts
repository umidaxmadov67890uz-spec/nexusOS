import { test, expect } from '@playwright/test';

test.describe('Phase 1: Foundation & Design System', () => {
  test('renders Nexus OS shell with theme toggle, reduce motion, and zero console errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.goto('/');

    await expect(page.getByTestId('nexus-menubar')).toBeVisible();
    await expect(page.getByTestId('nexus-desktop')).toBeVisible();
    await expect(page.getByTestId('nexus-dock')).toBeVisible();

    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('button', { name: 'Temani almashtirish' }).click();
    await expect(html).toHaveAttribute('data-theme', 'light');

    await page.getByRole('menuitem', { name: 'Nexus OS' }).click();
    await page.getByRole('menuitem', { name: 'Reduce Motion yoqish' }).click();
    await page.getByRole('menuitem', { name: 'Nexus OS' }).click();
    await expect(page.getByRole('menuitem', { name: 'Animatsiyalarni yoqish' })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('renders mobile viewport cleanly without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByTestId('nexus-menubar')).toBeVisible();
    await expect(page.getByTestId('nexus-dock')).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
