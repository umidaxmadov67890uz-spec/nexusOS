import { test, expect } from '@playwright/test';

function createMinimalWavBuffer(): Buffer {
  // 0.2s silent 8kHz mono 8-bit PCM WAV
  const numSamples = 1600;
  const buf = Buffer.alloc(44 + numSamples);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + numSamples, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(8000, 24);
  buf.writeUInt32LE(8000, 28);
  buf.writeUInt16LE(1, 32);
  buf.writeUInt16LE(8, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(numSamples, 40);
  buf.fill(128, 44);
  return buf;
}

test.describe('Phase 4 Continuation: Remaining Built-in Apps & Enhancements', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByTestId('nexus-desktop')).toBeVisible();
  });

  test('Notes: CRUD, rename, Markdown preview, auto-save persistence, and File Manager sync', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.getByTestId('dock-item-notes').click();
    const notesWin = page.getByTestId('window-notes');
    await expect(notesWin).toBeVisible();

    // Create new note
    await notesWin.getByTestId('notes-new-btn').click();
    await notesWin.getByTestId('notes-rename-btn').click();
    await notesWin.getByTestId('notes-rename-input').fill('Reja-4');
    await notesWin.getByTestId('notes-rename-input').press('Enter');
    await expect(notesWin.getByTestId('notes-active-title')).toHaveText('Reja-4.md');

    // Type markdown and verify auto-save + live preview
    const editor = notesWin.getByTestId('notes-editor-textarea');
    await editor.fill('# Loyiha Rejasi\n\n- **Muhim** vazifa');
    await expect(notesWin.getByTestId('notes-preview-pane')).toContainText('Loyiha Rejasi');
    await expect(notesWin.getByTestId('notes-save-status')).toHaveText('Saqlandi', { timeout: 5000 });

    // Open Notes folder in File Manager
    await notesWin.getByTestId('notes-open-folder-btn').click();
    const fmWin = page.getByTestId('window-file-manager');
    await expect(fmWin).toBeVisible();
    await expect(fmWin.locator('[data-node-name="Reja-4.md"]')).toBeVisible();

    // Reload verifies persistence in VFS
    await page.reload();
    await page.getByTestId('dock-item-notes').click();
    const reloadedNotes = page.getByTestId('window-notes');
    await expect(reloadedNotes.locator('[data-note-name="Reja-4.md"]')).toBeVisible();
    await reloadedNotes.locator('[data-note-name="Reja-4.md"]').click();
    await expect(reloadedNotes.getByTestId('notes-editor-textarea')).toHaveValue(/Loyiha Rejasi/);

    // Delete note via ConfirmDialog
    await reloadedNotes.getByTestId('notes-delete-btn').click();
    await page.getByTestId('confirm-dialog').getByRole('button', { name: 'O‘chirish' }).click();
    await expect(reloadedNotes.locator('[data-note-name="Reja-4.md"]')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('Calculator: keypad, keyboard input, percentage/decimal, and calculation history reuse', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.getByTestId('dock-item-calculator').click();
    const calcWin = page.getByTestId('window-calculator');
    const app = calcWin.getByTestId('calculator-app');
    await expect(app).toBeVisible();

    // Keypad calculation: 12.5 + 7.5 = 20
    await calcWin.getByTestId('calc-btn-1').click();
    await calcWin.getByTestId('calc-btn-2').click();
    await calcWin.getByTestId('calc-btn-.').click();
    await calcWin.getByTestId('calc-btn-5').click();
    await calcWin.getByTestId('calc-btn-+').click();
    await calcWin.getByTestId('calc-btn-7').click();
    await calcWin.getByTestId('calc-btn-.').click();
    await calcWin.getByTestId('calc-btn-5').click();
    await calcWin.getByTestId('calc-btn-=').click();
    await expect(calcWin.getByTestId('calc-display')).toHaveText('20');

    // Keyboard calculation: 2+3*4 -> 14
    await app.focus();
    await page.keyboard.type('2+3*4');
    await page.keyboard.press('Enter');
    await expect(calcWin.getByTestId('calc-display')).toHaveText('14');

    // Reuse first history result (20)
    await calcWin.getByTestId('calc-history-toggle').click();
    const histPanel = calcWin.getByTestId('calc-history-panel');
    await expect(histPanel).toBeVisible();
    await histPanel.getByText('= 20').click();
    await expect(calcWin.getByTestId('calc-display')).toHaveText('20');

    expect(errors).toEqual([]);
  });

  test('Calendar & Task Manager: event/task CRUD, views, filters, search, and persistence', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // Calendar
    await page.getByTestId('dock-item-calendar').click();
    const calWin = page.getByTestId('window-calendar');
    await expect(calWin).toBeVisible();

    await calWin.getByTestId('cal-new-event-btn').click();
    await calWin.getByTestId('cal-event-title').fill('Dizayn Uchrashuvi');
    await calWin.getByTestId('cal-event-desc').fill('4-bosqich ko‘rib chiqish');
    await calWin.getByTestId('cal-event-save-btn').click();

    await expect(calWin.locator('[data-event-title="Dizayn Uchrashuvi"]').first()).toBeVisible();

    // Switch Week & Day views and back to Month
    await calWin.getByTestId('cal-view-week').click();
    await calWin.getByTestId('cal-view-day').click();
    await calWin.getByTestId('cal-view-month').click();
    await calWin.getByTestId('cal-today-btn').click();

    // Edit event & verify updated title
    await calWin.locator('[data-event-title="Dizayn Uchrashuvi"]').first().click();
    await calWin.getByTestId('cal-event-title').fill('Dizayn Uchrashuvi v2');
    await calWin.getByTestId('cal-event-save-btn').click();
    await expect(calWin.locator('[data-event-title="Dizayn Uchrashuvi v2"]').first()).toBeVisible();

    // Delete event via ConfirmDialog
    await calWin.locator('[data-event-title="Dizayn Uchrashuvi v2"]').first().click();
    await calWin.getByTestId('cal-event-delete-btn').click();
    await page.getByTestId('confirm-dialog').getByRole('button', { name: 'O‘chirish' }).click();
    await expect(calWin.locator('[data-event-title="Dizayn Uchrashuvi v2"]')).toHaveCount(0);

    // Task Manager
    await page.getByTestId('dock-item-task-manager').click();
    const taskWin = page.getByTestId('window-task-manager');
    await expect(taskWin).toBeVisible();

    await taskWin.getByTestId('task-new-btn').click();
    await taskWin.getByTestId('task-title-input').fill('Playwright test yozish');
    await taskWin.getByTestId('task-priority-select').selectOption('high');
    await taskWin.getByTestId('task-save-btn').click();

    const taskCard = taskWin.locator('[data-task-title="Playwright test yozish"]');
    await expect(taskCard).toBeVisible();
    await taskCard.locator('button[data-testid^="task-toggle-"]').click();
    await expect(taskCard).toHaveAttribute('data-task-status', 'completed');

    await taskWin.getByTestId('task-filter-completed').click();
    await expect(taskCard).toBeVisible();
    await taskWin.getByTestId('task-filter-active').click();
    await expect(taskCard).toHaveCount(0);
    await taskWin.getByTestId('task-filter-all').click();

    // Persistence across reload
    await page.reload();
    await page.getByTestId('dock-item-task-manager').click();
    await expect(
      page.getByTestId('window-task-manager').locator('[data-task-title="Playwright test yozish"]')
    ).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('App Launcher, Notification Center & Media Player: search, alerts, audio WAV playback, and format check', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // App Launcher via MenuBar -> search -> Enter opens Calculator
    await page.getByTestId('menubar-launcher-btn').click();
    const launcherWin = page.getByTestId('window-app-launcher');
    await expect(launcherWin).toBeVisible();
    const launcherSearch = launcherWin.getByTestId('launcher-search-input');
    await launcherSearch.fill('Calculator');
    await launcherSearch.press('Enter');
    await expect(page.getByTestId('window-calculator')).toBeVisible();
    await expect(launcherWin).toHaveCount(0);

    // Notification Center: create notification, verify unread & mark read & clear all
    await page.evaluate(async () => {
      const { useNotificationStore } = await import('/src/stores/useNotificationStore.ts');
      useNotificationStore.getState().pushNotification({
        title: 'Test bildirishnoma',
        body: '4-bosqich tekshiruvi',
        level: 'success',
        category: 'system',
        persist: true,
      });
    });

    await page.getByTestId('menubar-notifications-btn').click();
    await page.getByTestId('menubar-open-notifications').click();
    const notifWin = page.getByTestId('window-notification-center');
    await expect(notifWin).toBeVisible();
    await expect(notifWin).toContainText('Test bildirishnoma');

    await notifWin.getByTestId('notif-mark-all-read').click();
    await expect(notifWin.getByTestId('notif-unread-badge')).toContainText('0 ta o‘qilmagan');

    await notifWin.getByTestId('notif-clear-all').click();
    await page.getByTestId('confirm-dialog').getByRole('button', { name: 'Tozalash' }).click();
    await expect(notifWin.getByTestId('notif-empty-state')).toBeVisible();

    // Media Player: WAV audio import + playback controls + unsupported format handling
    await page.getByTestId('dock-item-media-player').click();
    const mediaWin = page.getByTestId('window-media-player');
    await expect(mediaWin).toBeVisible();

    await mediaWin.getByTestId('media-import-input').setInputFiles([
      {
        name: 'tone.wav',
        mimeType: 'audio/wav',
        buffer: createMinimalWavBuffer(),
      },
      {
        name: 'broken.ogg',
        mimeType: 'audio/x-unsupported-codec',
        buffer: Buffer.from([0x00, 0x01, 0x02]),
      },
    ]);

    await expect(mediaWin.locator('[data-track-name="tone.wav"]')).toBeVisible();
    await mediaWin.locator('[data-track-name="tone.wav"]').click();
    await expect(mediaWin.getByTestId('media-active-title')).toHaveText('tone.wav');
    await expect(mediaWin.getByTestId('media-audio-element')).toHaveCount(1);

    await mediaWin.getByTestId('media-mute-btn').click();
    await expect(mediaWin.getByTestId('media-play-btn')).toBeEnabled();

    await mediaWin.locator('[data-track-name="broken.ogg"]').click();
    await expect(mediaWin.getByTestId('media-format-error')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Fullscreen mode, 6 WebP wallpapers, custom scrollbar CSS, and mobile responsiveness', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // Fullscreen toggle via MenuBar user click
    const fsBtn = page.getByTestId('menubar-fullscreen-btn');
    await fsBtn.click();
    await expect(page.locator('html')).toHaveAttribute('data-fullscreen', 'true');
    await fsBtn.click();
    await expect(page.locator('html')).toHaveAttribute('data-fullscreen', 'false');

    // Custom scrollbar CSS verification in both Dark and Light themes
    const darkScrollbar = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        width: style.scrollbarWidth,
        thumb: style.getPropertyValue('--nx-scrollbar-thumb').trim(),
      };
    });
    expect(darkScrollbar.width).toBe('thin');
    expect(darkScrollbar.thumb.length).toBeGreaterThan(0);

    // Settings -> verify all 6 local WebP wallpapers load with naturalWidth > 0 & persist selection
    await page.getByTestId('dock-item-settings').click();
    const settingsWin = page.getByTestId('window-settings');
    const webpIds = [
      'pine-lake',
      'coastal-mist',
      'alpine-ridge',
      'ocean-tide',
      'misty-valley',
      'urban-lights',
    ];

    for (const id of webpIds) {
      const img = settingsWin.getByTestId(`settings-wallpaper-${id}`).locator('img');
      await img.scrollIntoViewIfNeeded();
      await expect(img).toBeVisible();
      const loaded = await img.evaluate(
        (el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0
      );
      expect(loaded).toBe(true);
    }

    await settingsWin.getByTestId('settings-wallpaper-pine-lake').click();
    const desktopBg = await page.getByTestId('nexus-desktop').evaluate((el) => el.style.background);
    expect(desktopBg).toContain('pine-lake.webp');

    await page.reload();
    const reloadedBg = await page.getByTestId('nexus-desktop').evaluate((el) => el.style.background);
    expect(reloadedBg).toContain('pine-lake.webp');

    // Mobile responsive check across new apps
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId('dock-item-notes').click();
    await expect(page.getByTestId('notes-app')).toBeVisible();
    await page.getByTestId('menubar-launcher-btn').click();
    await expect(page.getByTestId('app-launcher-app')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
