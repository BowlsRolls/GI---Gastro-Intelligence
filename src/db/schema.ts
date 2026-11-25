import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const workspaceConfigs = pgTable('workspace_configs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull()
    .unique(),
  businessProfile: jsonb('business_profile').notNull(),
  settings: jsonb('settings').notNull(),
  staffProfiles: jsonb('staff_profiles').notNull(),
  freeQuotas: jsonb('free_quotas').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const masterItems = pgTable('master_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  externalId: text('external_id').notNull(),
  name: text('name').notNull(),
  itemType: text('item_type').notNull(),
  baseUnit: text('base_unit').notNull(),
  category: text('category').notNull(),
  storageLocation: text('storage_location').notNull(),
  supplier: text('supplier'),
  currentStock: doublePrecision('current_stock').notNull().default(0),
  lastPurchasePrice: doublePrecision('last_purchase_price'),
  status: text('status').notNull(),
  origin: text('origin').notNull(),
  data: jsonb('data').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const stockBookings = pgTable('stock_bookings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  externalId: text('external_id').notNull(),
  itemId: text('item_id').notNull(),
  itemName: text('item_name').notNull(),
  amount: doublePrecision('amount').notNull(),
  unit: text('unit').notNull(),
  bookingType: text('booking_type').notNull(),
  source: text('source').notNull(),
  reason: text('reason'),
  status: text('status').notNull(),
  userName: text('user_name').notNull(),
  userRole: text('user_role').notNull(),
  beforeStock: doublePrecision('before_stock'),
  afterStock: doublePrecision('after_stock'),
  documentRef: text('document_ref'),
  timestamp: text('timestamp').notNull(),
});

export const inventories = pgTable('inventories', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  externalId: text('external_id').notNull(),
  name: text('name').notNull(),
  effectiveDate: text('effective_date').notNull(),
  status: text('status').notNull(),
  data: jsonb('data').notNull(),
  createdAt: text('created_at').notNull(),
});

export const wasteRecords = pgTable('waste_records', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  externalId: text('external_id').notNull(),
  wasteType: text('waste_type').notNull(),
  itemId: text('item_id').notNull(),
  itemName: text('item_name').notNull(),
  amount: doublePrecision('amount').notNull(),
  unit: text('unit').notNull(),
  reason: text('reason').notNull(),
  operator: text('operator').notNull(),
  shiftTime: text('shift_time'),
  stockBookingStatus: text('stock_booking_status').notNull(),
  notes: text('notes'),
  timestamp: text('timestamp').notNull(),
});

export const scannedDocuments = pgTable('scanned_documents', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  externalId: text('external_id').notNull(),
  documentType: text('document_type').notNull(),
  documentNumber: text('document_number').notNull(),
  supplier: text('supplier').notNull(),
  status: text('status').notNull(),
  totalGross: doublePrecision('total_gross').notNull().default(0),
  data: jsonb('data').notNull(),
  uploadDate: text('upload_date').notNull(),
});

export const haccpTemplates = pgTable('haccp_templates', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  externalId: text('external_id').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  frequency: text('frequency').notNull(),
  requiresTemperature: boolean('requires_temperature').notNull().default(false),
  storageZoneId: text('storage_zone_id'),
  targetMinTemp: doublePrecision('target_min_temp'),
  targetMaxTemp: doublePrecision('target_max_temp'),
  targetRangeText: text('target_range_text'),
  instruction: text('instruction').notNull(),
  active: boolean('active').notNull().default(true),
});

export const haccpLogs = pgTable('haccp_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  externalId: text('external_id').notNull(),
  date: text('date').notNull(),
  timestamp: text('timestamp').notNull(),
  templateId: text('template_id').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  shift: text('shift').notNull(),
  measuredTemp: doublePrecision('measured_temp'),
  targetRangeText: text('target_range_text'),
  status: text('status').notNull(),
  correctiveAction: text('corrective_action'),
  notes: text('notes'),
  checkedBy: text('checked_by').notNull(),
  checkedByRole: text('checked_by_role').notNull(),
  verifiedBy: text('verified_by'),
  verifiedAt: text('verified_at'),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  workspaceConfig: one(workspaceConfigs, {
    fields: [users.id],
    references: [workspaceConfigs.userId],
  }),
  masterItems: many(masterItems),
  stockBookings: many(stockBookings),
  inventories: many(inventories),
  wasteRecords: many(wasteRecords),
  scannedDocuments: many(scannedDocuments),
  haccpTemplates: many(haccpTemplates),
  haccpLogs: many(haccpLogs),
}));

export const workspaceConfigsRelations = relations(workspaceConfigs, ({ one }) => ({
  owner: one(users, {
    fields: [workspaceConfigs.userId],
    references: [users.id],
  }),
}));

export const masterItemsRelations = relations(masterItems, ({ one }) => ({
  owner: one(users, {
    fields: [masterItems.userId],
    references: [users.id],
  }),
}));

export const stockBookingsRelations = relations(stockBookings, ({ one }) => ({
  owner: one(users, {
    fields: [stockBookings.userId],
    references: [users.id],
  }),
}));

export const inventoriesRelations = relations(inventories, ({ one }) => ({
  owner: one(users, {
    fields: [inventories.userId],
    references: [users.id],
  }),
}));

export const wasteRecordsRelations = relations(wasteRecords, ({ one }) => ({
  owner: one(users, {
    fields: [wasteRecords.userId],
    references: [users.id],
  }),
}));

export const scannedDocumentsRelations = relations(scannedDocuments, ({ one }) => ({
  owner: one(users, {
    fields: [scannedDocuments.userId],
    references: [users.id],
  }),
}));

export const haccpTemplatesRelations = relations(haccpTemplates, ({ one }) => ({
  owner: one(users, {
    fields: [haccpTemplates.userId],
    references: [users.id],
  }),
}));

export const haccpLogsRelations = relations(haccpLogs, ({ one }) => ({
  owner: one(users, {
    fields: [haccpLogs.userId],
    references: [users.id],
  }),
}));
