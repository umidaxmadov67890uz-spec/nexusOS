import { test, expect } from '@playwright/test';

test.describe('Phase 2: IndexedDB, VFS, Notes, Backup & Telemetry', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('seeds idempotently and supports VFS CRUD, arbitrary binary import, copy, move, circular block, and nested trash/restore', async ({
    page,
  }) => {
    const result = await page.evaluate(async () => {
      const { NexusDatabase } = await import('/src/core/storage/db.ts');
      const { seedDatabase, VFS_ROOT_IDS } = await import('/src/core/storage/seed.ts');
      const { createVfsService } = await import('/src/core/storage/vfsService.ts');

      const dbName = `NexusOS_Test_VFS_${crypto.randomUUID()}`;
      const db = new NexusDatabase(dbName);
      const vfs = createVfsService(db);

      try {
        // 1. Idempotent seeding
        await seedDatabase(db);
        await seedDatabase(db);
        const rootCount = (await vfs.listFolder(null)).length;
        const notesBefore = await vfs.listFolder(VFS_ROOT_IDS.NOTES);

        // 2. Create nested folders & files
        const projectFolder = await vfs.createFolder({
          parentId: VFS_ROOT_IDS.DOCUMENTS,
          name: 'Projects',
        });
        const subFolder = await vfs.createFolder({
          parentId: projectFolder.id,
          name: 'Specs',
        });

        // 3. Circular move protection (parent -> child)
        let circularErrorCode: string | null = null;
        try {
          await vfs.moveNodes([projectFolder.id], subFolder.id);
        } catch (err: unknown) {
          circularErrorCode = (err as { code?: string }).code ?? null;
        }

        // 4. Import arbitrary unknown binary format (.nexusbin) + SVG
        const binaryBytes = new Uint8Array([0xde, 0xad, 0xbe, 0xef, 0x01, 0x02]);
        const unknownFile = new File([binaryBytes], 'firmware.nexusbin', {
          type: 'application/octet-stream',
        });
        const svgFile = new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], 'icon.svg', {
          type: 'image/svg+xml',
        });
        const imported = await vfs.importFiles(subFolder.id, [unknownFile, svgFile]);
        const importedBin = imported.find((f) => f.name === 'firmware.nexusbin')!;
        const importedSvg = imported.find((f) => f.name === 'icon.svg')!;

        // Verify binary blob fidelity & preview kinds
        const exported = await vfs.exportFile(importedBin.id);
        const exportedBytes = Array.from(new Uint8Array(await exported.blob.arrayBuffer()));
        const binPreviewKind = vfs.getPreviewKind(importedBin);
        const svgPreviewKind = vfs.getPreviewKind(importedSvg);

        // 5. Copy file & verify independence after original is deleted
        const [copiedBin] = await vfs.copyNodes([importedBin.id], VFS_ROOT_IDS.DOWNLOADS);
        const renamedCopy = await vfs.renameNode(copiedBin!.id, 'firmware-backup.nexusbin');

        // 6. Trash entire nested folder and verify descendants + restore hierarchy
        await vfs.moveToTrash([projectFolder.id]);
        const trashItems = await vfs.listTrash();
        const trashedChild = await db.vfsNodes.get(importedBin.id);

        await vfs.restoreFromTrash([projectFolder.id]);
        const restoredSubChildren = await vfs.listFolder(subFolder.id);

        // 7. Trash and permanently delete copy; verify blob is also removed
        await vfs.moveToTrash([renamedCopy.id]);
        await vfs.permanentlyDelete([renamedCopy.id]);
        const orphanBlob = await db.vfsBlobs.get(renamedCopy.id);

        return {
          rootCount,
          notesSeedCount: notesBefore.length,
          circularErrorCode,
          exportedBytes,
          binPreviewKind,
          svgPreviewKind,
          trashTopCount: trashItems.length,
          trashedChildFlag: trashedChild?.isTrashed ?? false,
          trashedChildAncestorFlag: trashedChild?.trashedByAncestor ?? false,
          restoredChildNames: restoredSubChildren.map((c) => c.name),
          orphanBlobExists: Boolean(orphanBlob),
        };
      } finally {
        await db.delete();
      }
    });

    expect(result.rootCount).toBe(4); // Desktop, Documents, Downloads, Media (Notes is inside Documents)
    expect(result.notesSeedCount).toBe(2);
    expect(result.circularErrorCode).toBe('CIRCULAR_MOVE');
    expect(result.exportedBytes).toEqual([0xde, 0xad, 0xbe, 0xef, 0x01, 0x02]);
    expect(result.binPreviewKind).toBe('binary');
    expect(result.svgPreviewKind).toBe('svg');
    expect(result.trashTopCount).toBe(1);
    expect(result.trashedChildFlag).toBe(true);
    expect(result.trashedChildAncestorFlag).toBe(true);
    expect(result.restoredChildNames).toEqual(['firmware.nexusbin', 'icon.svg']);
    expect(result.orphanBlobExists).toBe(false);
  });

  test('maintains single source of truth between Notes and VFS without duplicates', async ({ page }) => {
    const result = await page.evaluate(async () => {
      const { NexusDatabase } = await import('/src/core/storage/db.ts');
      const { seedDatabase, VFS_ROOT_IDS } = await import('/src/core/storage/seed.ts');
      const { createVfsService } = await import('/src/core/storage/vfsService.ts');
      const { createNotesService } = await import('/src/core/storage/notesService.ts');

      const db = new NexusDatabase(`NexusOS_Test_Notes_${crypto.randomUUID()}`);
      const vfs = createVfsService(db);
      const notes = createNotesService(db, vfs);

      try {
        await seedDatabase(db);

        // Create via Notes -> visible in VFS
        const created = await notes.createNote({
          title: 'Reja 2026',
          content: '# Birinchi qator',
          isPinned: true,
          tags: ['ish'],
        });
        await notes.updateNoteContent(created.node.id, '# Yangilangan matn');
        await notes.updateNoteMeta(created.node.id, { tags: ['ish', 'muhim'] });

        const vfsText = await vfs.readFileText(created.node.id);
        const vfsFolderFiles = await vfs.listFolder(VFS_ROOT_IDS.NOTES);

        // Import .md via VFS -> immediately visible in Notes
        const importedMd = new File(['# Tashqi fayl'], 'tashqi.md', { type: 'text/markdown' });
        const [importedNode] = await vfs.importFiles(VFS_ROOT_IDS.DOCUMENTS, [importedMd]);
        const notesList = await notes.listNotes();

        // Rename via Notes -> reflects in VFS; Delete via VFS -> disappears from active Notes
        await notes.renameNote(importedNode!.id, 'tashqi-yangi');
        const renamedInVfs = await vfs.getNode(importedNode!.id);
        await vfs.moveToTrash([importedNode!.id]);
        const activeNotesAfterTrash = await notes.listNotes();

        return {
          vfsText,
          foundInNotesFolder: vfsFolderFiles.some((f) => f.id === created.node.id),
          foundImportedInNotes: notesList.some((n) => n.id === importedNode!.id),
          renamedName: renamedInVfs?.name,
          trashedStillInActiveNotes: activeNotesAfterTrash.some((n) => n.id === importedNode!.id),
          updatedTags: (await notes.getNote(created.node.id)).node.noteMeta?.tags,
          totalNodesWithSameId: (await db.vfsNodes.where('id').equals(created.node.id).toArray()).length,
        };
      } finally {
        await db.delete();
      }
    });

    expect(result.vfsText).toBe('# Yangilangan matn');
    expect(result.foundInNotesFolder).toBe(true);
    expect(result.foundImportedInNotes).toBe(true);
    expect(result.renamedName).toBe('tashqi-yangi.md');
    expect(result.trashedStillInActiveNotes).toBe(false);
    expect(result.updatedTags).toEqual(['ish', 'muhim']);
    expect(result.totalNodesWithSameId).toBe(1);
  });

  test('validates backups, rejects invalid payloads, rolls back on mid-import failure, and reports real telemetry', async ({
    page,
  }) => {
    const result = await page.evaluate(async () => {
      const { NexusDatabase } = await import('/src/core/storage/db.ts');
      const { seedDatabase, VFS_ROOT_IDS } = await import('/src/core/storage/seed.ts');
      const { createVfsService } = await import('/src/core/storage/vfsService.ts');
      const { createBackupService, validateBackupPayload } = await import(
        '/src/core/storage/backupService.ts'
      );
      const { getStorageTelemetry, requestPersistentStorage } = await import(
        '/src/core/storage/telemetryService.ts'
      );
      const { createDefaultSettingsSnapshot } = await import('/src/stores/useSettingsStore.ts');
      const { normalizeNexusError } = await import('/src/core/errors/nexusError.ts');

      const db = new NexusDatabase(`NexusOS_Test_Backup_${crypto.randomUUID()}`);
      const testStorageKey = `nexus-test-settings-${crypto.randomUUID()}`;
      let settingsState = createDefaultSettingsSnapshot();
      const vfs = createVfsService(db);

      const backup = createBackupService({
        db,
        storageKey: testStorageKey,
        getSettings: () => settingsState,
        applySettings: (next) => {
          settingsState = next;
        },
        resetSettings: () => {
          settingsState = createDefaultSettingsSnapshot();
        },
      });

      try {
        await seedDatabase(db);
        const initialFile = await vfs.createFile({
          parentId: VFS_ROOT_IDS.DESKTOP,
          name: 'muhim.bin',
          content: new Blob([new Uint8Array([9, 8, 7])], { type: 'application/octet-stream' }),
        });

        settingsState = { ...settingsState, theme: 'light', dockSize: 'lg' };
        localStorage.setItem(testStorageKey, JSON.stringify({ state: settingsState, version: 0 }));

        // 1. Export full backup
        const exportedJson = await backup.exportBackupJson();

        // 2. Reject invalid JSON & corrupted schema
        const invalidJsonCheck = validateBackupPayload('{not-json');
        const wrongAppCheck = validateBackupPayload(JSON.stringify({ app: 'other', schemaVersion: 1 }));
        const futureVersionCheck = validateBackupPayload(
          JSON.stringify({ app: 'nexus-os', schemaVersion: 99, exportedAt: 1, db: {}, settings: {} })
        );

        // 3. Reject unconfirmed import
        let unconfirmedCode: string | null = null;
        try {
          await backup.importBackup(exportedJson, { confirmed: false });
        } catch (err: unknown) {
          unconfirmedCode = (err as { code?: string }).code ?? null;
        }

        // 4. Modify DB, then simulate settings write failure during import -> verify ROLLBACK preserves modified state
        const extraFile = await vfs.createFile({
          parentId: VFS_ROOT_IDS.DESKTOP,
          name: 'saqlanishi-kerak.txt',
          content: 'rollback test',
        });

        let rollbackErrorThrown = false;
        try {
          await backup.importBackup(exportedJson, {
            confirmed: true,
            onBeforeApplySettings: () => {
              throw new Error('Simulated localStorage failure');
            },
          });
        } catch {
          rollbackErrorThrown = true;
        }
        const extraStillExistsAfterRollback = Boolean(await vfs.getNode(extraFile.id));
        const themeAfterRollback = settingsState.theme;

        // 5. Reset all data and then successfully import earlier backup
        await backup.resetAllData({ confirmed: true });
        const afterResetExtraExists = Boolean(await vfs.getNode(extraFile.id));
        const afterResetTheme = settingsState.theme;

        await backup.importBackup(exportedJson, { confirmed: true });
        const restoredBinary = await vfs.exportFile(initialFile.id);
        const restoredBytes = Array.from(new Uint8Array(await restoredBinary.blob.arrayBuffer()));

        // 6. Telemetry, Persistent Storage & Quota error normalization
        const telemetry = await getStorageTelemetry(db);
        const persistResult = await requestPersistentStorage();
        const quotaErr = normalizeNexusError(new DOMException('Quota hit', 'QuotaExceededError'));

        return {
          invalidJsonValid: invalidJsonCheck.valid,
          wrongAppValid: wrongAppCheck.valid,
          futureVersionValid: futureVersionCheck.valid,
          unconfirmedCode,
          rollbackErrorThrown,
          extraStillExistsAfterRollback,
          themeAfterRollback,
          afterResetExtraExists,
          afterResetTheme,
          restoredThemeAfterImport: settingsState.theme,
          restoredBytes,
          telemetryEstimated: telemetry.isEstimated,
          telemetryNodeCount: telemetry.indexedDbBreakdown.nodeCount,
          telemetryBlobBytesPositive: telemetry.indexedDbBreakdown.blobBytes > 0,
          persistSupported: typeof persistResult.supported === 'boolean',
          quotaErrorCode: quotaErr.code,
        };
      } finally {
        localStorage.removeItem(testStorageKey);
        await db.delete();
      }
    });

    expect(result.invalidJsonValid).toBe(false);
    expect(result.wrongAppValid).toBe(false);
    expect(result.futureVersionValid).toBe(false);
    expect(result.unconfirmedCode).toBe('INVALID_BACKUP');
    expect(result.rollbackErrorThrown).toBe(true);
    expect(result.extraStillExistsAfterRollback).toBe(true);
    expect(result.themeAfterRollback).toBe('light');
    expect(result.afterResetExtraExists).toBe(false);
    expect(result.afterResetTheme).toBe('dark');
    expect(result.restoredThemeAfterImport).toBe('light');
    expect(result.restoredBytes).toEqual([9, 8, 7]);
    expect(result.telemetryEstimated).toBe(true);
    expect(result.telemetryNodeCount).toBeGreaterThanOrEqual(7);
    expect(result.telemetryBlobBytesPositive).toBe(true);
    expect(result.persistSupported).toBe(true);
    expect(result.quotaErrorCode).toBe('QUOTA_EXCEEDED');
  });
});
