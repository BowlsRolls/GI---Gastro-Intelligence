/**
 * GI ToolBox - Zentrale Datenmodelle & Typdefinitionen
 */

export type UserRole = 
  | 'mitarbeiter' 
  | 'schichtleiter' 
  | 'inhaber' 
  | 'manager' 
  // Backward compatibility:
  | 'mitarbeitende' 
  | 'schichtleitung' 
  | 'administration';

export type PermissionLevel = 'read_only' | 'add_items' | 'write_stock' | 'write_prices' | 'full_access';

export interface UserPermissions {
  canCountInventory: boolean;
  canFinalizeInventory: boolean;
  canLogWaste: boolean;
  canApproveWaste: boolean;
  canScanDocs: boolean;
  canApproveDocs: boolean;
  canEditPrices: boolean;
  canManageItems: boolean;
  canManageUsers: boolean;
  canEditBusinessProfile: boolean;
  canExportData: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  roleLabel: string;
  permission: PermissionLevel;
  email?: string;
  avatarColor?: string;
  pin?: string;
  active: boolean;
  permissions?: Partial<UserPermissions>;
}

export type ItemType = 'rohware' | 'handelsware' | 'verbrauchsmaterial' | 'rezeptur';

export type ItemStatus = 'entwurf' | 'aktiv' | 'archiviert';

export type ItemOrigin = 'manuell' | 'inventur' | 'tyw' | 'dokumentenscan' | 'datei_import';

export interface PriceRecord {
  id: string;
  date: string;
  price: number;
  source: string;
  documentNumber?: string;
  supplier?: string;
}

export interface RecipeIngredient {
  itemId: string;
  itemName: string;
  amount: number;
  unit: string;
}

export interface MasterItem {
  id: string;
  name: string;
  aliases: string[];
  itemType: ItemType;
  baseUnit: string;
  allowedUnits: string[];
  category: string;
  storageLocation: string;
  supplier?: string;
  currentStock: number;
  lastPurchasePrice?: number;
  priceHistory: PriceRecord[];
  origin: ItemOrigin;
  createdAt: string;
  updatedAt: string;
  status: ItemStatus;
  recipeIngredients?: RecipeIngredient[];
}

export type BookingType = 
  | 'inventur' 
  | 'lieferschein_rechnung' 
  | 'tyw_rohabfall' 
  | 'tyw_fertigabfall' 
  | 'korrektur';

export type BookingStatus = 'verbucht' | 'ausstehend_rezeptur';

export interface StockBooking {
  id: string;
  itemId: string;
  itemName: string;
  amount: number; // positive for additions/inventur adjustments, negative for waste
  unit: string;
  bookingType: BookingType;
  source: string;
  timestamp: string;
  user: string;
  userRole: UserRole;
  reason?: string; // Pflicht bei Korrektur
  status: BookingStatus;
  documentRef?: string;
  beforeStock?: number;
  afterStock?: number;
}

export interface UnitConversionRule {
  id: string;
  itemId?: string;
  fromUnit: string;
  toUnit: string;
  factor: number; // 1 fromUnit = factor toUnit
  verified?: boolean;
}

export type InventoryScope = 'kuehlhaus' | 'trockenlager' | 'theke' | 'gesamter_betrieb' | 'benutzerdefiniert';

export interface InventoryItemCount {
  itemId: string;
  itemName: string;
  category: string;
  storageLocation: string;
  unit: string;
  expectedStock?: number;
  systemStock?: number; // alias for expectedStock
  countedStock?: number;
  countedAmount?: number; // alias for countedStock
  countedPackets?: number;
  packetFactor?: number;
  countedSingleUnits?: number;
  difference?: number;
  notes?: string;
  isCounted: boolean;
  countedAt?: string;
}

export type InventoryCountItem = InventoryItemCount;

export interface InventorySession {
  id: string;
  title?: string;
  name?: string; // alias for title
  effectiveDate: string;
  createdAt: string;
  status: 'entwurf' | 'abgeschlossen';
  scope?: InventoryScope;
  locationFilter?: string;
  categoryFilter?: string;
  storageLocations?: string[];
  categories?: string[];
  operator?: string;
  items: InventoryItemCount[];
  thresholdHighlightPercent?: number; // e.g. 10%
  finalizedAt?: string;
  finalizedBy?: string;
  completedAt?: string;
  completedBy?: string;
  notes?: string;
}

export type WasteType = 'rohabfall' | 'fertigabfall';

export interface WasteRecord {
  id: string;
  timestamp: string;
  wasteType: WasteType;
  itemId: string;
  itemName: string;
  amount: number;
  unit: string;
  reason: string;
  operator: string;
  shiftTime?: string;
  stockBookingStatus: 'verbucht' | 'ausstehend_rezeptur';
  notes?: string;
}

export interface ScannedLineItem {
  id: string;
  rawName: string;
  matchedItemId?: string;
  matchedItemName?: string;
  isNewItemDraft?: boolean;
  amount: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  vatRate: number;
  previousPrice?: number;
  priceDifferencePercent?: number;
  priceWarning?: boolean;
}

export interface ScannedDocument {
  id: string;
  fileName: string;
  fileUrl?: string;
  uploadDate: string;
  status: 'hochgeladen' | 'in_pruefung' | 'uebernommen' | 'verworfen';
  ocrMode: 'gemini_live_ocr' | 'demo_extraction_fields' | 'manuell';
  isLiveOcr: boolean;
  supplier: string;
  recipient: string;
  documentType: 'Rechnung' | 'Lieferschein';
  documentNumber: string;
  documentDate: string;
  dueDate?: string;
  totalNet: number;
  totalGross: number;
  items: ScannedLineItem[];
  duplicateWarning?: string;
  reviewedBy?: string;
  confirmedAt?: string;
}

export interface FreeQuotas {
  stockSyncsRemaining: number;       // initial 3
  invoiceReconcilesRemaining: number;// initial 3
  priceAlertsRemaining: number;      // initial 3
  isPremiumActive: boolean;
  history: Array<{
    id: string;
    feature: string;
    timestamp: string;
    description: string;
  }>;
}

export interface BusinessSettings {
  businessName: string;
  taxNumber?: string;
  priceWarningThresholdPercent: number; // default 5%
  defaultStorageLocations: string[];
  defaultCategories: string[];
  defaultUnits: string[];
}

export interface SupplierProfile {
  id: string;
  name: string;
  customerNumber: string;
  deliveryDays: string;
  deliveryTimeWindow: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  notes?: string;
}

export interface StorageZone {
  id: string;
  name: string;
  targetTemp: string;
  description: string;
}

export interface BusinessSpecialRule {
  id: string;
  title: string;
  category: 'Wareneingang' | 'Lagerung' | 'Hygienestandard' | 'Zubereitung' | 'Verderb' | 'Schichtübergabe';
  description: string;
  appliesToArticles?: string[];
}

export interface EmergencyContact {
  role: string;
  name: string;
  phone: string;
}

export interface BusinessProfile {
  businessName: string;
  legalForm: string;
  ownerName: string;
  taxNumber: string;
  vatId: string;
  street: string;
  zipCode: string;
  city: string;
  phone: string;
  email: string;
  conceptDescription: string;
  openingHours: string;
  shiftHours: {
    earlyShift: string;
    lateShift: string;
  };
  suppliers: SupplierProfile[];
  storageZones: StorageZone[];
  specialRules: BusinessSpecialRule[];
  emergencyContacts: EmergencyContact[];
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  category?: 'system' | 'artikel' | 'mengen' | 'haccp' | 'allgemein';
  suggestedActions?: Array<{
    label: string;
    actionType: 'navigate' | 'query';
    target?: string;
  }>;
}

export type HaccpCategory = 'temperatur' | 'reinigung' | 'wareneingang' | 'hygiene';

export type HaccpFrequency = 'fruehschicht' | 'spaetschicht' | 'taeglich';

export type HaccpCheckStatus = 'konform' | 'abweichung' | 'korrigiert';

export interface HaccpChecklistTemplate {
  id: string;
  title: string;
  category: HaccpCategory;
  frequency: HaccpFrequency;
  requiresTemperature: boolean;
  storageZoneId?: string;
  targetMinTemp?: number;
  targetMaxTemp?: number;
  targetRangeText?: string;
  instruction: string;
  active: boolean;
}

export interface HaccpLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: string;
  templateId: string;
  title: string;
  category: HaccpCategory;
  shift: 'Frühschicht' | 'Spätschicht';
  measuredTemp?: number;
  targetRangeText?: string;
  status: HaccpCheckStatus;
  correctiveAction?: string;
  notes?: string;
  checkedBy: string;
  checkedByRole: UserRole;
  verifiedBy?: string;
  verifiedAt?: string;
}

