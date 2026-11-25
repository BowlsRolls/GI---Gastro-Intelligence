import { eq, and, desc } from 'drizzle-orm';
import { db } from './index.ts';
import {
  workspaceConfigs,
  masterItems,
  stockBookings,
  inventories,
  wasteRecords,
  scannedDocuments,
  haccpTemplates,
  haccpLogs,
} from './schema.ts';
import {
  UserProfile,
  BusinessProfile,
  BusinessSettings,
  MasterItem,
  StockBooking,
  InventorySession,
  WasteRecord,
  ScannedDocument,
  FreeQuotas,
  HaccpChecklistTemplate,
  HaccpLogEntry,
} from '../types.ts';
import {
  INITIAL_USER_PROFILES,
  INITIAL_BUSINESS_PROFILE,
  INITIAL_SETTINGS,
  INITIAL_ITEMS,
  INITIAL_BOOKINGS,
  INITIAL_INVENTORIES,
  INITIAL_WASTE_RECORDS,
  INITIAL_DOCUMENTS,
  INITIAL_FREE_QUOTAS,
  INITIAL_HACCP_TEMPLATES,
  INITIAL_HACCP_LOGS,
} from '../data/initialData.ts';

export interface WorkspaceSnapshot {
  userProfiles: UserProfile[];
  businessProfile: BusinessProfile;
  settings: BusinessSettings;
  freeQuotas: FreeQuotas;
  items: MasterItem[];
  bookings: StockBooking[];
  inventories: InventorySession[];
  wasteRecords: WasteRecord[];
  documents: ScannedDocument[];
  haccpTemplates: HaccpChecklistTemplate[];
  haccpLogs: HaccpLogEntry[];
}

async function seedUserWorkspaceTx(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], userId: number) {
  await tx.insert(workspaceConfigs).values({
    userId,
    businessProfile: INITIAL_BUSINESS_PROFILE,
    settings: INITIAL_SETTINGS,
    staffProfiles: INITIAL_USER_PROFILES,
    freeQuotas: INITIAL_FREE_QUOTAS,
  });

  if (INITIAL_ITEMS.length > 0) {
    await tx.insert(masterItems).values(
      INITIAL_ITEMS.map((item) => ({
        userId,
        externalId: item.id,
        name: item.name,
        itemType: item.itemType,
        baseUnit: item.baseUnit,
        category: item.category,
        storageLocation: item.storageLocation,
        supplier: item.supplier || null,
        currentStock: item.currentStock,
        lastPurchasePrice: item.lastPurchasePrice ?? null,
        status: item.status,
        origin: item.origin,
        data: item,
      }))
    );
  }

  if (INITIAL_BOOKINGS.length > 0) {
    await tx.insert(stockBookings).values(
      INITIAL_BOOKINGS.map((b) => ({
        userId,
        externalId: b.id,
        itemId: b.itemId,
        itemName: b.itemName,
        amount: b.amount,
        unit: b.unit,
        bookingType: b.bookingType,
        source: b.source,
        reason: b.reason || null,
        status: b.status,
        userName: b.user,
        userRole: b.userRole,
        beforeStock: b.beforeStock ?? null,
        afterStock: b.afterStock ?? null,
        documentRef: b.documentRef || null,
        timestamp: b.timestamp,
      }))
    );
  }

  if (INITIAL_INVENTORIES.length > 0) {
    await tx.insert(inventories).values(
      INITIAL_INVENTORIES.map((inv) => ({
        userId,
        externalId: inv.id,
        name: inv.name || inv.title || 'Inventur',
        effectiveDate: inv.effectiveDate,
        status: inv.status,
        data: inv,
        createdAt: inv.createdAt,
      }))
    );
  }

  if (INITIAL_WASTE_RECORDS.length > 0) {
    await tx.insert(wasteRecords).values(
      INITIAL_WASTE_RECORDS.map((w) => ({
        userId,
        externalId: w.id,
        wasteType: w.wasteType,
        itemId: w.itemId,
        itemName: w.itemName,
        amount: w.amount,
        unit: w.unit,
        reason: w.reason,
        operator: w.operator,
        shiftTime: w.shiftTime || null,
        stockBookingStatus: w.stockBookingStatus,
        notes: w.notes || null,
        timestamp: w.timestamp,
      }))
    );
  }

  if (INITIAL_DOCUMENTS.length > 0) {
    await tx.insert(scannedDocuments).values(
      INITIAL_DOCUMENTS.map((doc) => ({
        userId,
        externalId: doc.id,
        documentType: doc.documentType,
        documentNumber: doc.documentNumber,
        supplier: doc.supplier,
        status: doc.status,
        totalGross: doc.totalGross,
        data: doc,
        uploadDate: doc.uploadDate,
      }))
    );
  }

  if (INITIAL_HACCP_TEMPLATES.length > 0) {
    await tx.insert(haccpTemplates).values(
      INITIAL_HACCP_TEMPLATES.map((tpl) => ({
        userId,
        externalId: tpl.id,
        title: tpl.title,
        category: tpl.category,
        frequency: tpl.frequency,
        requiresTemperature: tpl.requiresTemperature,
        storageZoneId: tpl.storageZoneId || null,
        targetMinTemp: tpl.targetMinTemp ?? null,
        targetMaxTemp: tpl.targetMaxTemp ?? null,
        targetRangeText: tpl.targetRangeText || null,
        instruction: tpl.instruction,
        active: tpl.active,
      }))
    );
  }

  if (INITIAL_HACCP_LOGS.length > 0) {
    await tx.insert(haccpLogs).values(
      INITIAL_HACCP_LOGS.map((l) => ({
        userId,
        externalId: l.id,
        date: l.date,
        timestamp: l.timestamp,
        templateId: l.templateId,
        title: l.title,
        category: l.category,
        shift: l.shift,
        measuredTemp: l.measuredTemp ?? null,
        targetRangeText: l.targetRangeText || null,
        status: l.status,
        correctiveAction: l.correctiveAction || null,
        notes: l.notes || null,
        checkedBy: l.checkedBy,
        checkedByRole: l.checkedByRole,
        verifiedBy: l.verifiedBy || null,
        verifiedAt: l.verifiedAt || null,
      }))
    );
  }
}

export async function loadOrSeedWorkspace(userId: number): Promise<WorkspaceSnapshot> {
  try {
    const existingConfigs = await db
      .select()
      .from(workspaceConfigs)
      .where(eq(workspaceConfigs.userId, userId));

    if (existingConfigs.length === 0) {
      await db.transaction(async (tx) => {
        await seedUserWorkspaceTx(tx, userId);
      });
    }

    const [
      configRows,
      itemRows,
      bookingRows,
      inventoryRows,
      wasteRows,
      docRows,
      tplRows,
      logRows,
    ] = await Promise.all([
      db.select().from(workspaceConfigs).where(eq(workspaceConfigs.userId, userId)),
      db.select().from(masterItems).where(eq(masterItems.userId, userId)),
      db.select().from(stockBookings).where(eq(stockBookings.userId, userId)).orderBy(desc(stockBookings.timestamp)),
      db.select().from(inventories).where(eq(inventories.userId, userId)),
      db.select().from(wasteRecords).where(eq(wasteRecords.userId, userId)).orderBy(desc(wasteRecords.timestamp)),
      db.select().from(scannedDocuments).where(eq(scannedDocuments.userId, userId)),
      db.select().from(haccpTemplates).where(eq(haccpTemplates.userId, userId)),
      db.select().from(haccpLogs).where(eq(haccpLogs.userId, userId)).orderBy(desc(haccpLogs.timestamp)),
    ]);

    const cfg = configRows[0];

    return {
      userProfiles: (cfg?.staffProfiles as UserProfile[]) || INITIAL_USER_PROFILES,
      businessProfile: (cfg?.businessProfile as BusinessProfile) || INITIAL_BUSINESS_PROFILE,
      settings: (cfg?.settings as BusinessSettings) || INITIAL_SETTINGS,
      freeQuotas: (cfg?.freeQuotas as FreeQuotas) || INITIAL_FREE_QUOTAS,
      items: itemRows.map((r) => r.data as MasterItem),
      bookings: bookingRows.map((r) => ({
        id: r.externalId,
        itemId: r.itemId,
        itemName: r.itemName,
        amount: r.amount,
        unit: r.unit,
        bookingType: r.bookingType as StockBooking['bookingType'],
        source: r.source,
        reason: r.reason || undefined,
        status: r.status as StockBooking['status'],
        user: r.userName,
        userRole: r.userRole as StockBooking['userRole'],
        beforeStock: r.beforeStock ?? undefined,
        afterStock: r.afterStock ?? undefined,
        documentRef: r.documentRef || undefined,
        timestamp: r.timestamp,
      })),
      inventories: inventoryRows.map((r) => r.data as InventorySession),
      wasteRecords: wasteRows.map((r) => ({
        id: r.externalId,
        wasteType: r.wasteType as WasteRecord['wasteType'],
        itemId: r.itemId,
        itemName: r.itemName,
        amount: r.amount,
        unit: r.unit,
        reason: r.reason,
        operator: r.operator,
        shiftTime: r.shiftTime || undefined,
        stockBookingStatus: r.stockBookingStatus as WasteRecord['stockBookingStatus'],
        notes: r.notes || undefined,
        timestamp: r.timestamp,
      })),
      documents: docRows.map((r) => r.data as ScannedDocument),
      haccpTemplates: tplRows.map((r) => ({
        id: r.externalId,
        title: r.title,
        category: r.category as HaccpChecklistTemplate['category'],
        frequency: r.frequency as HaccpChecklistTemplate['frequency'],
        requiresTemperature: r.requiresTemperature,
        storageZoneId: r.storageZoneId || undefined,
        targetMinTemp: r.targetMinTemp ?? undefined,
        targetMaxTemp: r.targetMaxTemp ?? undefined,
        targetRangeText: r.targetRangeText || undefined,
        instruction: r.instruction,
        active: r.active,
      })),
      haccpLogs: logRows.map((r) => ({
        id: r.externalId,
        date: r.date,
        timestamp: r.timestamp,
        templateId: r.templateId,
        title: r.title,
        category: r.category as HaccpLogEntry['category'],
        shift: r.shift as HaccpLogEntry['shift'],
        measuredTemp: r.measuredTemp ?? undefined,
        targetRangeText: r.targetRangeText || undefined,
        status: r.status as HaccpLogEntry['status'],
        correctiveAction: r.correctiveAction || undefined,
        notes: r.notes || undefined,
        checkedBy: r.checkedBy,
        checkedByRole: r.checkedByRole as HaccpLogEntry['checkedByRole'],
        verifiedBy: r.verifiedBy || undefined,
        verifiedAt: r.verifiedAt || undefined,
      })),
    };
  } catch (error) {
    console.error('Database query failed in loadOrSeedWorkspace:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function resetWorkspaceToDemo(userId: number): Promise<WorkspaceSnapshot> {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(haccpLogs).where(eq(haccpLogs.userId, userId));
      await tx.delete(haccpTemplates).where(eq(haccpTemplates.userId, userId));
      await tx.delete(scannedDocuments).where(eq(scannedDocuments.userId, userId));
      await tx.delete(wasteRecords).where(eq(wasteRecords.userId, userId));
      await tx.delete(inventories).where(eq(inventories.userId, userId));
      await tx.delete(stockBookings).where(eq(stockBookings.userId, userId));
      await tx.delete(masterItems).where(eq(masterItems.userId, userId));
      await tx.delete(workspaceConfigs).where(eq(workspaceConfigs.userId, userId));

      await seedUserWorkspaceTx(tx, userId);
    });

    return await loadOrSeedWorkspace(userId);
  } catch (error) {
    console.error('Database query failed in resetWorkspaceToDemo:', error);
    throw new Error('Database reset failed. Please try again later.', { cause: error });
  }
}

export async function saveWorkspaceConfig(
  userId: number,
  config: {
    userProfiles: UserProfile[];
    businessProfile: BusinessProfile;
    settings: BusinessSettings;
    freeQuotas: FreeQuotas;
  }
) {
  try {
    await db
      .insert(workspaceConfigs)
      .values({
        userId,
        businessProfile: config.businessProfile,
        settings: config.settings,
        staffProfiles: config.userProfiles,
        freeQuotas: config.freeQuotas,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: workspaceConfigs.userId,
        set: {
          businessProfile: config.businessProfile,
          settings: config.settings,
          staffProfiles: config.userProfiles,
          freeQuotas: config.freeQuotas,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    console.error('Database query failed in saveWorkspaceConfig:', error);
    throw new Error('Failed to save workspace configuration.', { cause: error });
  }
}

export async function replaceMasterItems(userId: number, items: MasterItem[]) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(masterItems).where(eq(masterItems.userId, userId));
      if (items.length > 0) {
        await tx.insert(masterItems).values(
          items.map((item) => ({
            userId,
            externalId: item.id,
            name: item.name,
            itemType: item.itemType,
            baseUnit: item.baseUnit,
            category: item.category,
            storageLocation: item.storageLocation,
            supplier: item.supplier || null,
            currentStock: item.currentStock,
            lastPurchasePrice: item.lastPurchasePrice ?? null,
            status: item.status,
            origin: item.origin,
            data: item,
          }))
        );
      }
    });
  } catch (error) {
    console.error('Database query failed in replaceMasterItems:', error);
    throw new Error('Failed to save master items.', { cause: error });
  }
}

export async function replaceStockBookings(userId: number, bookings: StockBooking[]) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(stockBookings).where(eq(stockBookings.userId, userId));
      if (bookings.length > 0) {
        await tx.insert(stockBookings).values(
          bookings.map((b) => ({
            userId,
            externalId: b.id,
            itemId: b.itemId,
            itemName: b.itemName,
            amount: b.amount,
            unit: b.unit,
            bookingType: b.bookingType,
            source: b.source,
            reason: b.reason || null,
            status: b.status,
            userName: b.user,
            userRole: b.userRole,
            beforeStock: b.beforeStock ?? null,
            afterStock: b.afterStock ?? null,
            documentRef: b.documentRef || null,
            timestamp: b.timestamp,
          }))
        );
      }
    });
  } catch (error) {
    console.error('Database query failed in replaceStockBookings:', error);
    throw new Error('Failed to save stock bookings.', { cause: error });
  }
}

export async function replaceInventories(userId: number, sessions: InventorySession[]) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(inventories).where(eq(inventories.userId, userId));
      if (sessions.length > 0) {
        await tx.insert(inventories).values(
          sessions.map((inv) => ({
            userId,
            externalId: inv.id,
            name: inv.name || inv.title || 'Inventur',
            effectiveDate: inv.effectiveDate,
            status: inv.status,
            data: inv,
            createdAt: inv.createdAt,
          }))
        );
      }
    });
  } catch (error) {
    console.error('Database query failed in replaceInventories:', error);
    throw new Error('Failed to save inventories.', { cause: error });
  }
}

export async function replaceWasteRecords(userId: number, records: WasteRecord[]) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(wasteRecords).where(eq(wasteRecords.userId, userId));
      if (records.length > 0) {
        await tx.insert(wasteRecords).values(
          records.map((w) => ({
            userId,
            externalId: w.id,
            wasteType: w.wasteType,
            itemId: w.itemId,
            itemName: w.itemName,
            amount: w.amount,
            unit: w.unit,
            reason: w.reason,
            operator: w.operator,
            shiftTime: w.shiftTime || null,
            stockBookingStatus: w.stockBookingStatus,
            notes: w.notes || null,
            timestamp: w.timestamp,
          }))
        );
      }
    });
  } catch (error) {
    console.error('Database query failed in replaceWasteRecords:', error);
    throw new Error('Failed to save waste records.', { cause: error });
  }
}

export async function replaceScannedDocuments(userId: number, docs: ScannedDocument[]) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(scannedDocuments).where(eq(scannedDocuments.userId, userId));
      if (docs.length > 0) {
        await tx.insert(scannedDocuments).values(
          docs.map((doc) => ({
            userId,
            externalId: doc.id,
            documentType: doc.documentType,
            documentNumber: doc.documentNumber,
            supplier: doc.supplier,
            status: doc.status,
            totalGross: doc.totalGross,
            data: doc,
            uploadDate: doc.uploadDate,
          }))
        );
      }
    });
  } catch (error) {
    console.error('Database query failed in replaceScannedDocuments:', error);
    throw new Error('Failed to save scanned documents.', { cause: error });
  }
}

export async function replaceHaccpTemplates(userId: number, templates: HaccpChecklistTemplate[]) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(haccpTemplates).where(eq(haccpTemplates.userId, userId));
      if (templates.length > 0) {
        await tx.insert(haccpTemplates).values(
          templates.map((tpl) => ({
            userId,
            externalId: tpl.id,
            title: tpl.title,
            category: tpl.category,
            frequency: tpl.frequency,
            requiresTemperature: tpl.requiresTemperature,
            storageZoneId: tpl.storageZoneId || null,
            targetMinTemp: tpl.targetMinTemp ?? null,
            targetMaxTemp: tpl.targetMaxTemp ?? null,
            targetRangeText: tpl.targetRangeText || null,
            instruction: tpl.instruction,
            active: tpl.active,
          }))
        );
      }
    });
  } catch (error) {
    console.error('Database query failed in replaceHaccpTemplates:', error);
    throw new Error('Failed to save HACCP templates.', { cause: error });
  }
}

export async function insertHaccpLog(userId: number, entry: HaccpLogEntry) {
  try {
    await db.insert(haccpLogs).values({
      userId,
      externalId: entry.id,
      date: entry.date,
      timestamp: entry.timestamp,
      templateId: entry.templateId,
      title: entry.title,
      category: entry.category,
      shift: entry.shift,
      measuredTemp: entry.measuredTemp ?? null,
      targetRangeText: entry.targetRangeText || null,
      status: entry.status,
      correctiveAction: entry.correctiveAction || null,
      notes: entry.notes || null,
      checkedBy: entry.checkedBy,
      checkedByRole: entry.checkedByRole,
      verifiedBy: entry.verifiedBy || null,
      verifiedAt: entry.verifiedAt || null,
    });
  } catch (error) {
    console.error('Database query failed in insertHaccpLog:', error);
    throw new Error('Failed to log HACCP check.', { cause: error });
  }
}

export async function updateHaccpLog(
  userId: number,
  externalId: string,
  updates: Partial<Pick<HaccpLogEntry, 'status' | 'correctiveAction' | 'verifiedBy' | 'verifiedAt'>>
) {
  try {
    await db
      .update(haccpLogs)
      .set({
        ...(updates.status !== undefined ? { status: updates.status } : {}),
        ...(updates.correctiveAction !== undefined ? { correctiveAction: updates.correctiveAction } : {}),
        ...(updates.verifiedBy !== undefined ? { verifiedBy: updates.verifiedBy } : {}),
        ...(updates.verifiedAt !== undefined ? { verifiedAt: updates.verifiedAt } : {}),
      })
      .where(and(eq(haccpLogs.userId, userId), eq(haccpLogs.externalId, externalId)));
  } catch (error) {
    console.error('Database query failed in updateHaccpLog:', error);
    throw new Error('Failed to update HACCP log.', { cause: error });
  }
}
