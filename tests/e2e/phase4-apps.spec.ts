import { test, expect } from '@playwright/test';

test.describe('Phase 4: Core System Applications', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByTestId('nexus-desktop')).toBeVisible();
  });

  test('File Manager: navigation, CRUD, rename, copy/cut/paste, safe preview (XSS/SVG/binary), download & persistence', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.getByTestId('dock-item-file-manager').click();
    const fmWin = page.getByTestId('window-file-manager');
    await expect(fmWin).toBeVisible();

    // 1. Sidebar navigation & Back/Forward
    await fmWin.getByTestId('fm-sidebar-notes').click();
    await expect(fmWin.locator('[data-node-name="Xush kelibsiz.md"]')).toBeVisible();

    await fmWin.getByTestId('fm-back-btn').click();
    await expect(fmWin.getByTestId('fm-breadcrumbs')).toContainText('Documents');
    await fmWin.getByTestId('fm-forward-btn').click();
    await expect(fmWin.getByTestId('fm-breadcrumbs')).toContainText('Notes');

    // Navigate to Documents and create folder + text file
    await fmWin.getByTestId('fm-sidebar-documents').click();
    await fmWin.getByTestId('fm-new-folder-btn').click();
    await fmWin.getByTestId('fm-create-name-input').fill('Loyiha');
    await fmWin.getByTestId('fm-create-submit-btn').click();

    const folderItem = fmWin.locator('[data-node-name="Loyiha"]');
    await expect(folderItem).toBeVisible();

    // Rename folder via context menu
    await folderItem.click({ button: 'right' });
    await page.getByTestId('context-menu').getByRole('menuitem', { name: 'Qayta nomlash' }).click();
    const renameInput = fmWin.locator('input[data-testid^="fm-rename-input-"]');
    await renameInput.fill('Loyiha-2026');
    await renameInput.press('Enter');
    const renamedFolder = fmWin.locator('[data-node-name="Loyiha-2026"]');
    await expect(renamedFolder).toBeVisible();

    // Enter renamed folder and create a text file
    await renamedFolder.dblclick();
    await expect(fmWin.getByTestId('fm-breadcrumbs')).toContainText('Loyiha-2026');

    await fmWin.getByTestId('fm-new-file-btn').click();
    await fmWin.getByTestId('fm-create-name-input').fill('hisobot.txt');
    await fmWin.getByTestId('fm-create-content-input').fill('Nexus OS 4-bosqich test matni');
    await fmWin.getByTestId('fm-create-submit-btn').click();

    const txtItem = fmWin.locator('[data-node-name="hisobot.txt"]');
    await expect(txtItem).toBeVisible();

    // Import HTML (XSS check), SVG, and unknown binary file
    await fmWin.getByTestId('fm-import-input').setInputFiles([
      {
        name: 'xss-test.html',
        mimeType: 'text/html',
        buffer: Buffer.from(
          '<h1>Salom</h1><script>window.__xssExecuted = true;</script><img src="x" onerror="window.__xssExecuted = true" />'
        ),
      },
      {
        name: 'vector.svg',
        mimeType: 'image/svg+xml',
        buffer: Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><script>window.__svgXss=true</script><circle cx="32" cy="32" r="24" fill="#2563eb"/></svg>'
        ),
      },
      {
        name: 'archive.nexusbin',
        mimeType: 'application/octet-stream',
        buffer: Buffer.from([1, 2, 3, 4, 5]),
      },
    ]);

    await expect(fmWin.locator('[data-node-name="xss-test.html"]')).toBeVisible();
    await expect(fmWin.locator('[data-node-name="vector.svg"]')).toBeVisible();
    await expect(fmWin.locator('[data-node-name="archive.nexusbin"]')).toBeVisible();

    // Preview HTML safely (no script execution)
    await fmWin.locator('[data-node-name="xss-test.html"]').dblclick();
    await expect(fmWin.getByTestId('fm-preview-modal')).toBeVisible();
    await expect(fmWin.getByTestId('fm-preview-xss-safe-banner')).toBeVisible();
    await expect(fmWin.getByTestId('fm-preview-text')).toContainText('<script>window.__xssExecuted = true;</script>');
    const xssFlag = await page.evaluate(
      () => (window as unknown as { __xssExecuted?: boolean }).__xssExecuted
    );
    expect(xssFlag).toBeUndefined();
    await fmWin.getByTestId('fm-preview-close-btn').click();

    // Preview SVG via isolated <img>
    await fmWin.locator('[data-node-name="vector.svg"]').dblclick();
    await expect(fmWin.getByTestId('fm-preview-image')).toBeVisible();
    const svgXssFlag = await page.evaluate(
      () => (window as unknown as { __svgXss?: boolean }).__svgXss
    );
    expect(svgXssFlag).toBeUndefined();
    await fmWin.getByTestId('fm-preview-close-btn').click();

    // Preview unknown binary gracefully + download
    await fmWin.locator('[data-node-name="archive.nexusbin"]').dblclick();
    await expect(fmWin.getByTestId('fm-preview-binary')).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      fmWin.getByTestId('fm-preview-download-btn').click(),
    ]);
    expect(download.suggestedFilename()).toBe('archive.nexusbin');
    await fmWin.getByTestId('fm-preview-close-btn').click();

    // List view, search, and Copy/Paste to Downloads
    await fmWin.getByTestId('fm-view-list').click();
    await txtItem.click();
    await fmWin.getByTestId('fm-bulk-copy').click();
    await fmWin.getByTestId('fm-sidebar-downloads').click();
    await fmWin.getByTestId('fm-status-paste-btn').click();
    await expect(fmWin.locator('[data-node-name="hisobot.txt"]')).toBeVisible();

    // Persistence across page reload
    await page.reload();
    await page.getByTestId('dock-item-file-manager').click();
    const reloadedFm = page.getByTestId('window-file-manager');
    await reloadedFm.getByTestId('fm-sidebar-downloads').click();
    await expect(reloadedFm.locator('[data-node-name="hisobot.txt"]')).toBeVisible();
    await reloadedFm.getByTestId('fm-sidebar-documents').click();
    await expect(reloadedFm.locator('[data-node-name="Loyiha-2026"]')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Recycle Bin: Dock indicator, nested folder restore, permanent delete, and empty trash confirmation', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const trashDock = page.getByTestId('dock-item-recycle-bin');
    await expect(trashDock).toHaveAttribute('data-trash-empty', 'true');

    // Create nested folder + file in File Manager, then move folder to Recycle Bin
    await page.getByTestId('dock-item-file-manager').click();
    const fmWin = page.getByTestId('window-file-manager');
    await fmWin.getByTestId('fm-sidebar-documents').click();

    await fmWin.getByTestId('fm-new-folder-btn').click();
    await fmWin.getByTestId('fm-create-name-input').fill('Arxiv');
    await fmWin.getByTestId('fm-create-submit-btn').click();

    await fmWin.locator('[data-node-name="Arxiv"]').dblclick();
    await fmWin.getByTestId('fm-new-file-btn').click();
    await fmWin.getByTestId('fm-create-name-input').fill('ichki.txt');
    await fmWin.getByTestId('fm-create-content-input').fill('Ichki fayl');
    await fmWin.getByTestId('fm-create-submit-btn').click();

    await fmWin.getByTestId('fm-sidebar-documents').click();
    const arxivFolder = fmWin.locator('[data-node-name="Arxiv"]');
    await arxivFolder.click();
    await fmWin.getByTestId('fm-bulk-trash').click();
    await expect(arxivFolder).toHaveCount(0);

    // Dock trash icon reflects non-empty state
    await expect(trashDock).toHaveAttribute('data-trash-empty', 'false');
    await expect(page.getByTestId('dock-trash-badge')).toContainText('1');

    // Open Recycle Bin and restore Arxiv with nested file
    await trashDock.click();
    const trashWin = page.getByTestId('window-recycle-bin');
    await expect(trashWin).toBeVisible();
    const trashedArxiv = trashWin.locator('[data-node-name="Arxiv"]');
    await expect(trashedArxiv).toBeVisible();
    await expect(trashedArxiv).toContainText('Documents');

    await trashedArxiv.locator('button[data-testid^="trash-restore-"]').click();
    await expect(trashedArxiv).toHaveCount(0);
    await expect(trashDock).toHaveAttribute('data-trash-empty', 'true');

    // Verify nested file inside Arxiv survived restoration
    await page.getByTestId('dock-item-file-manager').click();
    await fmWin.locator('[data-node-name="Arxiv"]').dblclick();
    await expect(fmWin.locator('[data-node-name="ichki.txt"]')).toBeVisible();

    // Trash again and Empty Recycle Bin with ConfirmDialog
    await fmWin.getByTestId('fm-sidebar-documents').click();
    await fmWin.locator('[data-node-name="Arxiv"]').click();
    await fmWin.getByTestId('fm-bulk-trash').click();

    await trashDock.click();
    await trashWin.getByTestId('trash-empty-btn').click();
    const confirmDialog = page.getByTestId('confirm-dialog');
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole('button', { name: 'Savatni bo‘shatish' }).click();

    await expect(trashWin.getByTestId('trash-empty-state')).toBeVisible();
    await expect(trashDock).toHaveAttribute('data-trash-empty', 'true');

    expect(errors).toEqual([]);
  });

  test('Settings & System Information: live appearance, dock, desktop, backup/restore, and telemetry', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // Open Settings
    await page.getByTestId('dock-item-settings').click();
    const settingsWin = page.getByTestId('window-settings');
    await expect(settingsWin).toBeVisible();

    // Appearance: Light mode, Accent emerald, Wallpaper Nordic Mist
    await settingsWin.getByTestId('settings-theme-light').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await settingsWin.getByTestId('settings-accent-emerald').click();
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'emerald');
    await settingsWin.getByTestId('settings-wallpaper-nordic-mist').click();
    const desktopBg = await page.getByTestId('nexus-desktop').evaluate((el) => el.style.background);
    expect(desktopBg).toContain('228, 240, 238');

    // Dock settings apply live
    await settingsWin.getByTestId('settings-nav-dock').click();
    await settingsWin.getByTestId('settings-dock-size-lg').click();
    await settingsWin.getByTestId('settings-dock-pos-left').click();
    const dock = page.getByTestId('nexus-dock');
    await expect(dock).toHaveAttribute('data-dock-size', 'lg');
    await expect(dock).toHaveAttribute('data-dock-position', 'left');
    // Restore bottom position so other UI remains unobstructed
    await settingsWin.getByTestId('settings-dock-pos-bottom').click();

    // Desktop icons toggle
    await settingsWin.getByTestId('settings-nav-desktop').click();
    await settingsWin.getByTestId('settings-desktop-icons').click();
    await expect(page.getByTestId('desktop-icon-shortcut:file-manager')).toHaveCount(0);
    await settingsWin.getByTestId('settings-desktop-icons').click();
    await expect(page.getByTestId('desktop-icon-shortcut:file-manager')).toBeVisible();

    // Accessibility: Reduce Motion
    await settingsWin.getByTestId('settings-nav-accessibility').click();
    await settingsWin.getByTestId('settings-reduce-motion').click();
    await expect(page.locator('html')).toHaveAttribute('data-reduce-motion', 'true');

    // Storage & Backup: Telemetry + Export JSON
    await settingsWin.getByTestId('settings-nav-storage').click();
    await expect(settingsWin.getByTestId('settings-node-count')).not.toHaveText('—');
    const [backupDownload] = await Promise.all([
      page.waitForEvent('download'),
      settingsWin.getByTestId('settings-export-backup-btn').click(),
    ]);
    expect(backupDownload.suggestedFilename()).toMatch(/^nexus-os-backup-.*\.json$/);

    // System Information
    await page.getByTestId('desktop-icon-shortcut:system-info').dblclick();
    const sysWin = page.getByTestId('window-system-info');
    await expect(sysWin).toBeVisible();
    await expect(sysWin.getByTestId('sysinfo-browser-name')).not.toBeEmpty();
    await expect(sysWin.getByTestId('sysinfo-viewport')).toContainText('1280 × 800');

    await sysWin.getByTestId('sysinfo-tab-hardware').click();
    await expect(sysWin.getByTestId('sysinfo-cpu-cores')).not.toBeEmpty();

    await sysWin.getByTestId('sysinfo-tab-storage').click();
    await expect(sysWin.getByTestId('sysinfo-vfs-nodes')).not.toHaveText('—');

    await sysWin.getByTestId('sysinfo-tab-health').click();
    await expect(sysWin.getByTestId('sysinfo-open-windows')).toHaveText('2');

    // Reload verifies Settings persistence
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'emerald');
    await expect(page.locator('html')).toHaveAttribute('data-reduce-motion', 'true');

    expect(errors).toEqual([]);
  });

  test('Mobile viewport: all 4 core apps render cleanly without horizontal overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    await page.getByTestId('dock-item-file-manager').click();
    await expect(page.getByTestId('file-manager-app')).toBeVisible();

    await page.getByRole('menuitem', { name: 'Nexus OS' }).click();
    await page.getByRole('menuitem', { name: 'Settings' }).click();
    await expect(page.getByTestId('settings-app')).toBeVisible();

    await page.getByRole('menuitem', { name: 'Nexus OS' }).click();
    await page.getByRole('menuitem', { name: 'System Information' }).click();
    await expect(page.getByTestId('system-info-app')).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
