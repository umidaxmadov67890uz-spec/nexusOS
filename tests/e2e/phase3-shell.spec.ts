import { test, expect } from '@playwright/test';

test.describe('Phase 3: Responsive Window Manager & Desktop Shell', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByTestId('nexus-desktop')).toBeVisible();
  });

  test('supports desktop icons selection, drag reposition, context menu folder creation, and confirm dialog', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const fileShortcut = page.getByTestId('desktop-icon-shortcut:file-manager');
    await expect(fileShortcut).toBeVisible();
    await fileShortcut.click();
    await expect(fileShortcut).toHaveAttribute('data-selected', 'true');

    // Drag desktop icon to new coordinates
    const beforeBox = await fileShortcut.boundingBox();
    expect(beforeBox).not.toBeNull();
    await page.mouse.move(beforeBox!.x + beforeBox!.width / 2, beforeBox!.y + beforeBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(beforeBox!.x + 140, beforeBox!.y + 90, { steps: 6 });
    await page.mouse.up();
    const afterBox = await fileShortcut.boundingBox();
    expect(afterBox!.x).toBeGreaterThan(beforeBox!.x + 80);

    // Right-click empty desktop -> create real VFS folder -> confirm delete via Context Menu & ConfirmDialog
    await page.getByTestId('nexus-desktop').click({ button: 'right', position: { x: 600, y: 300 } });
    const menu = page.getByTestId('context-menu');
    await expect(menu).toBeVisible();
    await menu.getByRole('menuitem', { name: 'Yangi papka' }).click();

    const newFolderIcon = page.locator('[data-desktop-icon-id]').filter({ hasText: 'Yangi papka' }).first();
    await expect(newFolderIcon).toBeVisible();

    await newFolderIcon.click({ button: 'right' });
    await page.getByTestId('context-menu').getByRole('menuitem', { name: /Recycle Bin/i }).click();
    const confirmDialog = page.getByTestId('confirm-dialog');
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole('button', { name: 'Yuborish' }).click();
    await expect(newFolderIcon).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('manages multi-instance vs singleton windows, drag, 8-dir resize, snap, z-index, minimize state, and shortcuts', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // 1. Open singleton Notes twice -> only 1 window
    await page.getByTestId('dock-item-notes').click();
    await page.getByTestId('dock-item-notes').click(); // active click minimizes
    await expect(page.getByTestId('window-notes')).toHaveAttribute('data-minimized', 'true');
    await page.getByTestId('dock-item-notes').click(); // restores
    await expect(page.getByTestId('window-notes')).toHaveAttribute('data-minimized', 'false');
    await expect(page.getByTestId('window-notes')).toHaveCount(1);

    // Type inside Notes input so we verify state is preserved across minimize/restore
    const notesInput = page.getByTestId('window-notes').locator('input');
    await notesInput.fill('Saqlangan matn');
    await page.getByRole('button', { name: 'Notes oynasini minimallashtirish' }).click();
    await expect(page.getByTestId('window-notes')).toHaveAttribute('data-minimized', 'true');
    await page.getByTestId('dock-item-notes').click();
    await expect(notesInput).toHaveValue('Saqlangan matn');

    // Verify typing inside input does NOT trigger Ctrl+W close
    await notesInput.focus();
    await page.keyboard.press('Control+w');
    await expect(page.getByTestId('window-notes')).toBeVisible();
    await notesInput.blur();

    // 2. Open multi-instance File Manager twice via Dock context menu -> 2 windows
    await page.getByTestId('dock-item-file-manager').click();
    await page.getByTestId('dock-item-file-manager').click({ button: 'right' });
    await page.getByTestId('context-menu').getByRole('menuitem', { name: 'Yangi oyna ochish' }).click();
    await expect(page.getByTestId('window-file-manager')).toHaveCount(2);

    // 3. Z-index / focus switching between windows & Alt+Tab shortcut
    const notesWin = page.getByTestId('window-notes');
    await page.getByTestId('dock-item-notes').click();
    await expect(notesWin).toHaveAttribute('data-active', 'true');
    await expect(page.getByTestId('nexus-menubar')).toContainText('Notes');

    await page.keyboard.press('Alt+Tab');
    await expect(notesWin).toHaveAttribute('data-active', 'false');

    // Bring Notes back to top via Dock so it is unobstructed for drag/resize tests
    await page.getByTestId('dock-item-notes').click();
    await expect(notesWin).toHaveAttribute('data-active', 'true');
    const boxBeforeDrag = await notesWin.boundingBox();
    const dragHandle = notesWin.locator('[data-window-drag-handle]');
    const handleBox = await dragHandle.boundingBox();
    await page.mouse.move(handleBox!.x + handleBox!.width / 2, handleBox!.y + handleBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBox!.x + handleBox!.width / 2 + 70, handleBox!.y + handleBox!.height / 2 + 40, {
      steps: 6,
    });
    await page.mouse.up();
    const boxAfterDrag = await notesWin.boundingBox();
    expect(boxAfterDrag!.x).toBeGreaterThan(boxBeforeDrag!.x + 40);

    // 8-dir resize via SE handle
    const seHandle = notesWin.locator('[data-resize-handle="se"]');
    const seBox = await seHandle.boundingBox();
    await page.mouse.move(seBox!.x + 4, seBox!.y + 4);
    await page.mouse.down();
    await page.mouse.move(seBox!.x + 60, seBox!.y + 50, { steps: 6 });
    await page.mouse.up();
    const boxAfterResize = await notesWin.boundingBox();
    expect(boxAfterResize!.width).toBeGreaterThan(boxAfterDrag!.width + 30);

    // 5. Maximize via title bar double-click and Snap via drag to left edge
    await dragHandle.dblclick({ position: { x: 200, y: 18 } });
    await expect(notesWin).toHaveAttribute('data-snap', 'maximized');
    await dragHandle.dblclick({ position: { x: 200, y: 18 } });
    await expect(notesWin).toHaveAttribute('data-snap', 'none');

    const restoredHandleBox = await dragHandle.boundingBox();
    await page.mouse.move(
      restoredHandleBox!.x + restoredHandleBox!.width / 2,
      restoredHandleBox!.y + restoredHandleBox!.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(4, 240, { steps: 6 });
    await expect(page.getByTestId('snap-preview')).toBeVisible();
    await page.mouse.up();
    await expect(notesWin).toHaveAttribute('data-snap', 'left');

    // 6. Keyboard shortcuts: Ctrl+Space (Global Search), Ctrl+M, Ctrl+W, Escape
    await page.keyboard.press('Control+Space');
    await expect(page.getByTestId('global-search-overlay')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('global-search-overlay')).toHaveCount(0);

    await page.keyboard.press('Control+m');
    await expect(notesWin).toHaveAttribute('data-minimized', 'true');

    await page.getByTestId('dock-item-notes').click();
    await expect(notesWin).toHaveAttribute('data-active', 'true');
    await page.keyboard.press('Control+w');
    await expect(notesWin).toHaveCount(0);

    // Context menu viewport clamping & Escape close
    await page.getByTestId('nexus-desktop').click({ button: 'right', position: { x: 1265, y: 740 } });
    const ctxMenu = page.getByTestId('context-menu');
    await expect(ctxMenu).toBeVisible();
    const ctxBox = await ctxMenu.boundingBox();
    expect(ctxBox!.x + ctxBox!.width).toBeLessThanOrEqual(1280);
    expect(ctxBox!.y + ctxBox!.height).toBeLessThanOrEqual(800);
    await page.keyboard.press('Escape');
    await expect(ctxMenu).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('isolates window crashes with WindowErrorBoundary and keeps shell functional', async ({ page }) => {
    await page.evaluate(async () => {
      const { useWindowStore } = await import('/src/stores/useWindowStore.ts');
      useWindowStore.getState().openWindow('settings');
      useWindowStore.getState().openWindow('calculator', { query: '__trigger_test_error__' });
    });

    const calcWin = page.getByTestId('window-calculator');
    await expect(calcWin.getByRole('alert')).toContainText('Calculator ilovasida xatolik yuz berdi');
    // Settings window & Desktop Dock remain completely healthy
    await expect(page.getByTestId('window-settings')).toBeVisible();
    await expect(page.getByTestId('nexus-dock')).toBeVisible();

    await calcWin.getByRole('button', { name: 'Oynani yopish' }).click();
    await expect(calcWin).toHaveCount(0);
  });

  test('adapts seamlessly to Tablet and Mobile modes including MobileAppSwitcher', async ({ page }) => {
    // Tablet mode: windows clamp inside viewport
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.getByTestId('dock-item-file-manager').click();
    const tabletWin = page.getByTestId('window-file-manager');
    await expect(tabletWin).toBeVisible();
    const tabletBox = await tabletWin.boundingBox();
    expect(tabletBox!.x + tabletBox!.width).toBeLessThanOrEqual(768);

    // Mobile mode: full-screen workspace, no resize handles, MobileAppSwitcher works
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(tabletWin.locator('[data-resize-handle="se"]')).toHaveCount(0);

    await page.getByTestId('dock-item-notes').click();
    await expect(page.getByTestId('window-notes')).toHaveAttribute('data-active', 'true');

    await page.getByRole('button', { name: 'Ochiq ilovalar almashinuvchisi' }).click();
    const switcher = page.getByTestId('mobile-app-switcher');
    await expect(switcher).toBeVisible();
    await switcher.getByText('File Manager').click();
    await expect(page.getByTestId('window-file-manager')).toHaveAttribute('data-active', 'true');
  });
});
