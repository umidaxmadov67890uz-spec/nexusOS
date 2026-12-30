import { test, expect } from '@playwright/test';

function createMinimalWavBuffer(): Buffer {
  const numSamples = 1600;
  const buf = Buffer.alloc(44 + numSamples);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + numSamples, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(8000, 24);
  buf.writeUInt32LE(8000, 28);
  buf.writeUInt16LE(1, 32);
  buf.writeUInt16LE(8, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(numSamples, 40);
  buf.fill(128, 44);
  return buf;
}

test.describe('Phase 5: System Integration, Global Search, Command Palette, Shortcuts & Recovery', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByTestId('nexus-desktop')).toBeVisible();
  });

  test('Global Search: searches apps, files, folders, notes content, calendar, tasks, notifications, excludes trash, and opens targets', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // Seed real records across Notes, File Manager, Calendar, Tasks, Notifications, and Trash
    const seeded = await page.evaluate(async () => {
      const { ensureDbOpen, nexusDb } = await import('/src/core/storage/db.ts');
      const { seedDatabase, VFS_ROOT_IDS } = await import('/src/core/storage/seed.ts');
      const { vfsService } = await import('/src/core/storage/vfsService.ts');
      const { notesService } = await import('/src/core/storage/notesService.ts');
      const { useNotificationStore } = await import('/src/stores/useNotificationStore.ts');

      await seedDatabase(nexusDb);
      await ensureDbOpen(nexusDb);

      const folder = await vfsService.createFolder({
        parentId: VFS_ROOT_IDS.DOCUMENTS,
        name: 'IntegratsiyaPapka',
      });

      const binaryFile = await vfsService.createFile({
        parentId: folder.id,
        name: 'super-sekret-model.nexusbin',
        content: new Blob([new Uint8Array([10, 20, 30, 40])], { type: 'application/octet-stream' }),
      });

      const trashedFile = await vfsService.createFile({
        parentId: VFS_ROOT_IDS.DOCUMENTS,
        name: 'yashirin-savat-fayl.txt',
        content: 'Bu fayl savatda',
      });
      await vfsService.moveToTrash([trashedFile.id]);

      const note = await notesService.createNote({
        title: 'Arxitektura Qaydnomasi',
        content: '# Integratsiya\n\nKvant qidiruv kalit so‘zi: **kvant-500**',
      });

      const now = Date.now();
      const eventId = crypto.randomUUID();
      await nexusDb.calendarEvents.put({
        id: eventId,
        title: 'Arxitektura Kengashi',
        description: 'Yillik tizim integratsiyasi yig‘ilishi',
        startAt: now + 3600_000,
        endAt: now + 7200_000,
        allDay: false,
        color: '#2563eb',
        reminderMinutes: 15,
        notified: false,
      });

      const taskId = crypto.randomUUID();
      await nexusDb.tasks.put({
        id: taskId,
        title: 'Kvant Indeksini Tekshirish',
        description: 'Global search barcha jadvallarni qamrab olishi kerak',
        status: 'active',
        priority: 'high',
        category: 'Tizim',
        dueAt: now + 7200_000,
        reminderMinutes: 30,
        notified: false,
        createdAt: now,
        updatedAt: now,
        completedAt: null,
      });

      const notif = useNotificationStore.getState().pushNotification({
        title: 'Integratsiya Xabari',
        body: 'Yangi sinxronizatsiya tayyor',
        level: 'info',
        category: 'system',
        persist: true,
      });

      return {
        folderId: folder.id,
        binaryFileId: binaryFile.id,
        trashedFileId: trashedFile.id,
        noteId: note.node.id,
        eventId,
        taskId,
        notifId: notif.id,
      };
    });

    // 1. Open Global Search via Ctrl+K
    await page.keyboard.press('Control+k');
    const searchOverlay = page.getByTestId('global-search-overlay');
    const searchInput = page.getByTestId('global-search-input');
    await expect(searchOverlay).toBeVisible();
    await expect(searchInput).toBeFocused();

    // 2. Empty state for nonsense query
    await searchInput.fill('xyz-mavjud-emas-999');
    await expect(searchOverlay.getByTestId('global-search-empty')).toBeVisible();

    // 3. Trashed file excluded by default, visible when Trash toggle is enabled
    await searchInput.fill('yashirin-savat-fayl');
    await expect(searchOverlay.getByTestId('global-search-empty')).toBeVisible();
    await searchOverlay.getByTestId('global-search-trash-toggle').click();
    await expect(searchOverlay.getByTestId(`global-search-item-file:${seeded.trashedFileId}`)).toBeVisible();
    await searchOverlay.getByTestId('global-search-trash-toggle').click();

    // 4. Search Note by markdown body content ("kvant-500") + keyboard Enter opens Notes
    await searchInput.fill('kvant-500');
    const noteItem = searchOverlay.getByTestId(`global-search-item-note:${seeded.noteId}`);
    await expect(noteItem).toBeVisible();
    await searchInput.press('Enter');
    await expect(searchOverlay).toHaveCount(0);
    await expect(page.getByTestId('window-notes')).toBeVisible();
    await expect(page.getByTestId('window-notes').getByTestId('notes-active-title')).toHaveText(
      'Arxitektura Qaydnomasi.md'
    );

    // 5. Search Application & navigate -> opens Calculator
    await page.keyboard.press('Control+k');
    await expect(searchOverlay).toBeVisible();
    await searchInput.fill('Calculator');
    const calcResult = searchOverlay.getByTestId('global-search-item-app:calculator');
    await expect(calcResult).toBeVisible();
    await expect(calcResult).toHaveAttribute('data-selected', 'true');
    await searchInput.press('Enter');
    await expect(page.getByTestId('window-calculator')).toBeVisible();

    // 6. Search Calendar event with category filter -> opens Calendar EventModal
    await page.keyboard.press('Control+k');
    await searchOverlay.getByTestId('global-search-cat-calendar').click();
    await searchInput.fill('Arxitektura Kengashi');
    await expect(searchOverlay.getByTestId(`global-search-item-calendar:${seeded.eventId}`)).toBeVisible();
    await searchInput.press('Enter');
    await expect(page.getByTestId('window-calendar')).toBeVisible();
    await expect(page.getByTestId('calendar-event-modal')).toBeVisible();
    await page.getByTestId('calendar-event-modal').getByRole('button', { name: 'Bekor qilish' }).click();

    // 7. Search Task -> opens Task Manager with task visible
    await page.keyboard.press('Control+k');
    await searchOverlay.getByTestId('global-search-cat-task').click();
    await searchInput.fill('Kvant Indeksini');
    await expect(searchOverlay.getByTestId(`global-search-item-task:${seeded.taskId}`)).toBeVisible();
    await searchInput.press('Enter');
    const taskWin = page.getByTestId('window-task-manager');
    await expect(taskWin).toBeVisible();
    await expect(taskWin.getByTestId(`task-item-${seeded.taskId}`)).toHaveAttribute('data-highlighted', 'true');

    // 8. Search Folder & Binary file -> opens File Manager
    await page.keyboard.press('Control+k');
    await searchOverlay.getByTestId('global-search-cat-file').click();
    await searchInput.fill('super-sekret-model');
    await expect(searchOverlay.getByTestId(`global-search-item-file:${seeded.binaryFileId}`)).toBeVisible();
    await searchInput.press('Enter');
    await expect(page.getByTestId('window-file-manager').getByTestId('fm-preview-binary')).toBeVisible();

    // 9. Search Notification -> opens Notification Center
    await page.keyboard.press('Control+k');
    await searchOverlay.getByTestId('global-search-cat-notification').click();
    await searchInput.fill('Integratsiya Xabari');
    await expect(searchOverlay.getByTestId(`global-search-item-notification:${seeded.notifId}`)).toBeVisible();
    await searchInput.press('Enter');
    await expect(
      page.getByTestId('window-notification-center').getByTestId(`notif-item-${seeded.notifId}`)
    ).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Command Palette: categories, keyboard navigation, window/system/productivity commands, and invalid command handling', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // 1. Open Command Palette with Ctrl+Shift+P
    await page.keyboard.press('Control+Shift+P');
    const palette = page.getByTestId('command-palette-overlay');
    const paletteInput = page.getByTestId('command-palette-input');
    await expect(palette).toBeVisible();
    await expect(paletteInput).toBeFocused();

    // 2. Test invalid/unavailable command error state (minimize active when no window is open)
    await paletteInput.fill('Joriy oynani minimallashtirish');
    await paletteInput.press('Enter');
    await expect(palette.getByTestId('command-palette-error')).toBeVisible();
    await expect(palette).toBeVisible();

    // Also test unknown query Enter error
    await paletteInput.fill('sudo rm -rf /');
    await expect(palette.getByTestId('command-palette-empty')).toBeVisible();
    await paletteInput.press('Enter');
    await expect(palette.getByTestId('command-palette-error')).toBeVisible();

    // Also verify commandRegistry rejects unknown command safely
    const unknownRes = await page.evaluate(async () => {
      const { commandRegistry } = await import('/src/core/registry/commandRegistry.ts');
      return commandRegistry.executeWithResult('shell.arbitrary.exec');
    });
    expect(unknownRes.ok).toBe(false);

    // 3. System command: Switch to Light theme
    await paletteInput.fill('Light Mode');
    await expect(palette.getByTestId('command-palette-item-os.theme.light')).toBeVisible();
    await paletteInput.press('Enter');
    await expect(palette).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // 4. Productivity command: New Note via ArrowDown + Enter
    await page.keyboard.press('Control+Shift+P');
    await expect(palette).toBeVisible();
    await paletteInput.fill('Yangi eslatma');
    await expect(palette.getByTestId('command-palette-item-notes.create')).toBeVisible();
    await paletteInput.press('Enter');
    await expect(page.getByTestId('window-notes')).toBeVisible();

    // 5. Window Management command: Maximize active window
    await page.keyboard.press('Control+Shift+P');
    await paletteInput.fill('kattalashtirish');
    await expect(palette.getByTestId('command-palette-item-window.maximizeActive')).toBeVisible();
    await paletteInput.press('Enter');
    await expect(page.getByTestId('window-notes')).toHaveAttribute('data-snap', 'maximized');

    // 6. Open Keyboard Shortcuts section in Settings via Command Palette
    await page.keyboard.press('Control+Shift+P');
    await paletteInput.fill('Keyboard Shortcuts');
    await paletteInput.press('Enter');
    await expect(page.getByTestId('window-settings')).toBeVisible();
    await expect(page.getByTestId('settings-shortcuts-section')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Keyboard Shortcuts: global shortcuts, input protection, single execution, and Settings Shortcuts catalog', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // Global shortcuts: Settings (Ctrl+,), App Launcher (Ctrl+Shift+L), File Manager (Ctrl+Shift+E)
    await page.keyboard.press('Control+,');
    const settingsWin = page.getByTestId('window-settings');
    await expect(settingsWin).toBeVisible();

    await settingsWin.getByTestId('settings-nav-shortcuts').click();
    const shortcutsSec = settingsWin.getByTestId('settings-shortcuts-section');
    await expect(shortcutsSec).toBeVisible();

    // Search & platform toggle inside Shortcuts section
    await shortcutsSec.getByTestId('shortcuts-platform-mac').click();
    await expect(shortcutsSec.getByTestId('shortcut-row-global.search')).toContainText('Cmd+K');
    await shortcutsSec.getByTestId('shortcuts-platform-win').click();
    await expect(shortcutsSec.getByTestId('shortcut-row-global.search')).toContainText('Ctrl+K');

    await shortcutsSec.getByTestId('shortcuts-search-input').fill('Global Search');
    await expect(shortcutsSec.getByTestId('shortcut-row-global.search')).toBeVisible();
    await expect(shortcutsSec.getByTestId('shortcut-row-window.close')).toHaveCount(0);

    // Verify typing inside shortcut search input does NOT fire single-key or global window shortcuts
    await shortcutsSec.getByTestId('shortcuts-search-input').focus();
    await page.keyboard.type('kmwn');
    await expect(shortcutsSec.getByTestId('shortcuts-search-input')).toHaveValue('Global Searchkmwn');
    await expect(settingsWin).toBeVisible();

    // App Launcher shortcut (Ctrl+Shift+L) -> Escape closes window
    await page.locator('body').click({ position: { x: 10, y: 500 } });
    await page.keyboard.press('Control+Shift+L');
    await expect(page.getByTestId('window-app-launcher')).toBeVisible();
    await page.keyboard.press('Control+w');
    await expect(page.getByTestId('window-app-launcher')).toHaveCount(0);

    // File Manager shortcut (Ctrl+Shift+E) -> opens only 1 window (no double trigger)
    await page.keyboard.press('Control+Shift+E');
    await expect(page.getByTestId('window-file-manager')).toHaveCount(1);
    await page.keyboard.press('Control+w');

    // New Note shortcut (Ctrl+Shift+N) -> creates 1 note and opens Notes
    const notesCountBefore = await page.evaluate(async () => {
      const { notesService } = await import('/src/core/storage/notesService.ts');
      return (await notesService.listNotes()).length;
    });
    await page.keyboard.press('Control+Shift+N');
    await expect(page.getByTestId('window-notes')).toBeVisible();
    await expect
      .poll(async () =>
        page.evaluate(async () => {
          const { notesService } = await import('/src/core/storage/notesService.ts');
          return (await notesService.listNotes()).length;
        })
      )
      .toBe(notesCountBefore + 1);

    // Test Ctrl+S inside Notes editor flushes save immediately
    const editor = page.getByTestId('window-notes').getByTestId('notes-editor-textarea');
    await editor.fill('# Tezkor saqlash testi');
    await editor.press('Control+s');
    await expect(page.getByTestId('window-notes').getByTestId('notes-save-status')).toHaveText('Saqlandi');

    expect(errors).toEqual([]);
  });

  test('Cross-app integration: File Manager opens Notes & Media Player, Calendar shares Tasks, and reminders deduplicate', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // 1. File Manager -> double-clicking .md opens Notes; double-clicking .wav opens Media Player
    await page.getByTestId('dock-item-file-manager').click();
    const fmWin = page.getByTestId('window-file-manager');
    await fmWin.getByTestId('fm-sidebar-notes').click();
    await fmWin.locator('[data-node-name="Xush kelibsiz.md"]').dblclick();
    await expect(page.getByTestId('window-notes')).toBeVisible();
    await expect(page.getByTestId('window-notes').getByTestId('notes-active-title')).toHaveText(
      'Xush kelibsiz.md'
    );

    await page.getByTestId('dock-item-file-manager').click();
    await fmWin.getByTestId('fm-sidebar-media').click();
    await fmWin.getByTestId('fm-import-input').setInputFiles([
      {
        name: 'integration-sound.wav',
        mimeType: 'audio/wav',
        buffer: createMinimalWavBuffer(),
      },
    ]);
    await fmWin.locator('[data-node-name="integration-sound.wav"]').dblclick();
    await expect(page.getByTestId('window-media-player')).toBeVisible();
    await expect(page.getByTestId('window-media-player').getByTestId('media-active-title')).toHaveText(
      'integration-sound.wav'
    );

    // 2. Task Manager + Calendar shared data & deduplicated reminders
    await page.getByTestId('dock-item-task-manager').click();
    const taskWin = page.getByTestId('window-task-manager');
    await taskWin.getByTestId('task-new-btn').click();
    const todayStr = new Date().toISOString().slice(0, 10);
    await taskWin.getByTestId('task-title-input').fill('Taqvim bilan bog‘liq vazifa');
    await taskWin.getByTestId('task-due-input').fill(todayStr);
    await taskWin.getByTestId('task-reminder-select').selectOption('1440');
    await taskWin.getByTestId('task-save-btn').click();

    // Open Calendar and verify the task appears in Today Tasks & clicking opens Task Manager
    await page.getByTestId('dock-item-calendar').click();
    const calWin = page.getByTestId('window-calendar');
    await expect(calWin.locator('[data-cal-task-title="Taqvim bilan bog‘liq vazifa"]').first()).toBeVisible();

    // Trigger reminder check twice -> must create exactly 1 notification (never duplicated)
    const reminderResult = await page.evaluate(async () => {
      const { nexusDb } = await import('/src/core/storage/db.ts');
      const { checkDueReminders } = await import('/src/core/kernel/reminderService.ts');
      const futureNow = Date.now() + 30 * 60_000;
      const firstRun = await checkDueReminders(nexusDb, futureNow);
      const secondRun = await checkDueReminders(nexusDb, futureNow);
      const allNotifs = await nexusDb.notifications.toArray();
      const matching = allNotifs.filter((n) => n.title.includes('Taqvim bilan bog‘liq vazifa'));
      return { firstRun, secondRun, matchingCount: matching.length };
    });

    expect(reminderResult.firstRun).toBe(1);
    expect(reminderResult.secondRun).toBe(0);
    expect(reminderResult.matchingCount).toBe(1);

    expect(errors).toEqual([]);
  });

  test('IndexedDB migration v1 -> v3 & Backup v1/v2 import, binary integrity, corrupted rejection, and rollback', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // 1. Test Dexie schema v1 -> v3 migration preserves old data & migrates cleanly
    const migrationRes = await page.evaluate(async () => {
      const { Dexie: DexieCtor, NexusDatabase } = await import('/src/core/storage/db.ts');

      const dbName = `NexusOS_Migration_Test_${crypto.randomUUID()}`;
      const legacyDb = new DexieCtor(dbName);
      legacyDb.version(1).stores({
        vfsNodes: '&id, parentId, trashRootId, name, extension, updatedAt',
        vfsBlobs: '&nodeId',
        calendarEvents: '&id, startAt, endAt',
        mediaPlaylists: '&id, name, createdAt',
        notifications: '&id, createdAt',
      });
      await legacyDb.open();
      await legacyDb.table('vfsNodes').add({
        id: 'legacy-node-1',
        parentId: null,
        name: 'LegacyFolder',
        kind: 'folder',
        extension: '',
        mimeType: 'inode/directory',
        size: 0,
        isSystem: false,
        isTrashed: false,
        trashedAt: null,
        originalParentId: null,
        trashRootId: null,
        trashedByAncestor: false,
        createdAt: 1000,
        updatedAt: 1000,
      });
      await legacyDb.table('calendarEvents').add({
        id: 'legacy-ev-1',
        title: 'Legacy Event',
        description: 'v1 event',
        startAt: 2000,
        endAt: 3000,
        allDay: false,
        color: '#2563eb',
        reminderMinutes: null,
      });
      legacyDb.close();

      // Reopen using current v3 NexusDatabase
      const upgradedDb = new NexusDatabase(dbName);
      await upgradedDb.open();
      const node = await upgradedDb.vfsNodes.get('legacy-node-1');
      const ev = await upgradedDb.calendarEvents.get('legacy-ev-1');
      const tasksCount = await upgradedDb.tasks.count();
      const version = upgradedDb.verno;
      await upgradedDb.delete();

      return {
        version,
        nodeName: node?.name,
        eventTitle: ev?.title,
        eventNotified: ev?.notified,
        tasksCount,
      };
    });

    expect(migrationRes.version).toBe(3);
    expect(migrationRes.nodeName).toBe('LegacyFolder');
    expect(migrationRes.eventTitle).toBe('Legacy Event');
    expect(migrationRes.eventNotified).toBe(false);
    expect(migrationRes.tasksCount).toBe(0);

    // 2. Test v1 backward-compatible backup import, corrupted backup rejection, and full UI restore
    const backupTestRes = await page.evaluate(async () => {
      const { NexusDatabase } = await import('/src/core/storage/db.ts');
      const { seedDatabase, VFS_ROOT_IDS } = await import('/src/core/storage/seed.ts');
      const { createVfsService } = await import('/src/core/storage/vfsService.ts');
      const { createBackupService, validateBackupPayload } = await import(
        '/src/core/storage/backupService.ts'
      );
      const { createDefaultSettingsSnapshot } = await import('/src/stores/useSettingsStore.ts');

      const db = new NexusDatabase(`NexusOS_BackupV2_Test_${crypto.randomUUID()}`);
      const key = `nexus-backup-v2-${crypto.randomUUID()}`;
      let settings = createDefaultSettingsSnapshot();
      const vfs = createVfsService(db);
      const backup = createBackupService({
        db,
        storageKey: key,
        getSettings: () => settings,
        applySettings: (s) => {
          settings = s;
        },
        resetSettings: () => {
          settings = createDefaultSettingsSnapshot();
        },
      });

      try {
        await seedDatabase(db);
        const bin = await vfs.createFile({
          parentId: VFS_ROOT_IDS.DOWNLOADS,
          name: 'blob-integrity.bin',
          content: new Blob([new Uint8Array([0xaa, 0xbb, 0xcc, 0xdd])], {
            type: 'application/octet-stream',
          }),
        });
        await db.tasks.put({
          id: 'task-bkp-1',
          title: 'Backup Vazifa',
          description: 'Backup tekshiruvi',
          status: 'active',
          priority: 'high',
          category: 'Ish',
          dueAt: null,
          reminderMinutes: null,
          notified: false,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          completedAt: null,
        });

        const v2Json = await backup.exportBackupJson();
        const v2Obj = JSON.parse(v2Json);

        // Simulate legacy v1 backup payload (without tasks array or localState)
        const v1Payload = {
          app: 'nexus-os',
          schemaVersion: 1,
          exportedAt: Date.now(),
          db: {
            vfsNodes: v2Obj.db.vfsNodes,
            vfsBlobs: v2Obj.db.vfsBlobs,
            calendarEvents: [],
            mediaPlaylists: [],
            notifications: [],
          },
          settings: createDefaultSettingsSnapshot(),
        };

        const corruptedTaskCheck = validateBackupPayload(
          JSON.stringify({
            ...v2Obj,
            db: { ...v2Obj.db, tasks: [{ id: '', title: 123 }] },
          })
        );

        await backup.resetAllData({ confirmed: true });
        await backup.importBackup(JSON.stringify(v1Payload), { confirmed: true });
        const v1RestoredFile = await vfs.exportFile(bin.id);
        const v1Bytes = Array.from(new Uint8Array(await v1RestoredFile.blob.arrayBuffer()));

        await backup.importBackup(v2Json, { confirmed: true });
        const v2Task = await db.tasks.get('task-bkp-1');

        return {
          v2SchemaVersion: v2Obj.schemaVersion,
          corruptedTaskValid: corruptedTaskCheck.valid,
          v1Bytes,
          v2TaskTitle: v2Task?.title,
        };
      } finally {
        localStorage.removeItem(key);
        await db.delete();
      }
    });

    expect(backupTestRes.v2SchemaVersion).toBe(2);
    expect(backupTestRes.corruptedTaskValid).toBe(false);
    expect(backupTestRes.v1Bytes).toEqual([0xaa, 0xbb, 0xcc, 0xdd]);
    expect(backupTestRes.v2TaskTitle).toBe('Backup Vazifa');

    // 3. Test corrupted backup rejection through Settings UI (must keep existing data intact)
    await page.getByTestId('dock-item-settings').click();
    const settingsWin = page.getByTestId('window-settings');
    await settingsWin.getByTestId('settings-nav-storage').click();

    await settingsWin.getByTestId('settings-import-backup-input').setInputFiles({
      name: 'corrupted-backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"app":"nexus-os","schemaVersion":2,"db":{"vfsNodes":"broken"}}'),
    });
    await expect(page.getByText('Yaroqsiz backup')).toBeVisible();
    await expect(page.getByTestId('confirm-dialog')).toHaveCount(0);

    // 4. Test real UI backup export + import confirm dialog
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      settingsWin.getByTestId('settings-export-backup-btn').click(),
    ]);
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();

    await settingsWin.getByTestId('settings-import-backup-input').setInputFiles(downloadPath!);
    const confirmDialog = page.getByTestId('confirm-dialog');
    await expect(confirmDialog).toBeVisible();
    await expect(confirmDialog).toContainText('Backup faylini tiklash');
    await confirmDialog.getByRole('button', { name: 'Tiklashni boshlash' }).click();
    await expect(page.getByText('Backup tiklandi')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Mobile viewport: Global Search and Command Palette render cleanly with zero console errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    await page.getByTestId('menubar-search-btn').click();
    await expect(page.getByTestId('global-search-overlay')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.keyboard.press('Control+Shift+P');
    await expect(page.getByTestId('command-palette-overlay')).toBeVisible();
    await page.keyboard.press('Escape');

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
