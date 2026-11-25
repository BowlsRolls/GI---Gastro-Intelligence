import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { 
  MasterItem, 
  StockBooking, 
  UnitConversionRule, 
  InventorySession, 
  WasteRecord, 
  ScannedDocument, 
  FreeQuotas, 
  BusinessSettings,
  UserProfile,
  PermissionLevel,
  UserRole,
  UserPermissions,
  BusinessProfile,
  BusinessSpecialRule,
  StorageZone,
  SupplierProfile,
  ChatMessage,
  HaccpChecklistTemplate,
  HaccpLogEntry
} from '../types';
import { 
  INITIAL_USER_PROFILES, 
  INITIAL_BUSINESS_PROFILE,
  INITIAL_SETTINGS, 
  INITIAL_ITEMS, 
  INITIAL_BOOKINGS, 
  INITIAL_CONVERSIONS, 
  INITIAL_FREE_QUOTAS, 
  INITIAL_WASTE_RECORDS, 
  INITIAL_INVENTORIES, 
  INITIAL_DOCUMENTS,
  INITIAL_HACCP_TEMPLATES,
  INITIAL_HACCP_LOGS
} from '../data/initialData';

export interface ImportResult {
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
  errors: string[];
}

interface AppContextType {
  // User & Profiles
  currentUser: UserProfile;
  userProfiles: UserProfile[];
  setCurrentUser: (user: UserProfile) => void;
  switchUser: (userId: string) => void;
  addUser: (user: Omit<UserProfile, 'id'>) => UserProfile;
  updateUser: (id: string, updates: Partial<UserProfile>) => void;
  deleteUser: (id: string) => void;
  canPerform: (required: PermissionLevel | keyof UserPermissions) => boolean;

  // Settings & Detailed Business Profile
  settings: BusinessSettings;
  updateSettings: (newSettings: Partial<BusinessSettings>) => void;
  businessProfile: BusinessProfile;
  updateBusinessProfile: (updates: Partial<BusinessProfile>) => void;
  addSpecialRule: (rule: Omit<BusinessSpecialRule, 'id'>) => void;
  deleteSpecialRule: (id: string) => void;
  addStorageZone: (zone: Omit<StorageZone, 'id'>) => void;
  deleteStorageZone: (id: string) => void;
  updateSupplier: (supplier: SupplierProfile) => void;
  addSupplier: (supplier: Omit<SupplierProfile, 'id'>) => void;

  // Master Items
  items: MasterItem[];
  addItem: (item: Partial<MasterItem> & { name: string; itemType: MasterItem['itemType']; baseUnit: string }) => MasterItem;
  updateItem: (id: string, updates: Partial<MasterItem>) => void;
  searchItems: (query: string) => MasterItem[];

  // Stock Ledger
  bookings: StockBooking[];
  conversions: UnitConversionRule[];
  addStockBooking: (
    booking: {
      itemId: string;
      itemName: string;
      amount: number;
      unit: string;
      bookingType: StockBooking['bookingType'];
      source: string;
      reason?: string;
      status?: StockBooking['status'];
      documentRef?: string;
    }
  ) => { success: boolean; error?: string; booking?: StockBooking };
  checkUnitConversion: (itemId: string, fromUnit: string, toUnit: string) => { compatible: boolean; factor: number; error?: string };

  // Inventory
  inventories: InventorySession[];
  createInventory: (inventory: Omit<InventorySession, 'id' | 'createdAt'>) => InventorySession;
  updateInventory: (id: string, updates: Partial<InventorySession>) => void;
  finalizeInventory: (id: string, effectiveDate: string) => { success: boolean; error?: string };

  // TYW - Track Your Waste
  wasteRecords: WasteRecord[];
  addWasteRecord: (
    record: {
      wasteType: WasteRecord['wasteType'];
      itemId: string;
      itemName: string;
      amount: number;
      unit: string;
      reason: string;
      shiftTime?: string;
      notes?: string;
    }
  ) => { success: boolean; error?: string; record?: WasteRecord };

  // Scan-Tool
  documents: ScannedDocument[];
  addDocument: (doc: ScannedDocument) => void;
  updateDocument: (id: string, updates: Partial<ScannedDocument>) => void;
  confirmDocumentTakeover: (docId: string) => { success: boolean; error?: string; appliedItemsCount?: number };

  // Universal CSV/Data Importers
  importItemsFromCsv: (csvText: string) => ImportResult;
  importWasteFromCsv: (csvText: string) => ImportResult;
  importInventoryCountsFromCsv: (inventoryId: string, csvText: string) => ImportResult;

  // HACCP-Checklist
  haccpTemplates: HaccpChecklistTemplate[];
  haccpLogs: HaccpLogEntry[];
  logHaccpCheck: (input: {
    templateId: string;
    date: string;
    shift: 'Frühschicht' | 'Spätschicht';
    measuredTemp?: number;
    manualDeviation?: boolean;
    correctiveAction?: string;
    notes?: string;
  }) => { success: boolean; error?: string; entry?: HaccpLogEntry };
  resolveHaccpDeviation: (logId: string, correctiveAction: string) => { success: boolean; error?: string };
  verifyHaccpLog: (logId: string) => { success: boolean; error?: string };
  addHaccpTemplate: (template: Omit<HaccpChecklistTemplate, 'id'>) => HaccpChecklistTemplate;
  toggleHaccpTemplate: (id: string) => void;

  // Chatbot Service
  chatMessages: ChatMessage[];
  sendChatMessage: (text: string) => Promise<ChatMessage>;
  clearChatHistory: () => void;
  isChatLoading: boolean;

  // Free Quotas
  freeQuotas: FreeQuotas;
  deductQuota: (type: 'stockSync' | 'invoiceReconcile' | 'priceAlert', details: string) => { allowed: boolean; remaining: number };
  togglePremium: (activate?: boolean) => void;

  // Utility & Sync Status
  isWorkspaceLoading: boolean;
  workspaceError: string | null;
  dismissWorkspaceError: () => void;
  reloadWorkspace: () => Promise<void>;
  resetToDemoData: () => void;
}

const STORAGE_KEY = 'gi_toolbox_data_v2';

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, getFreshToken } = useAuth();
  const [isWorkspaceLoading, setIsWorkspaceLoading] = useState<boolean>(() => Boolean(firebaseUser));
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [hydratedUid, setHydratedUid] = useState<string | null>(null);

  const lastPersistedRef = useRef<Record<string, string>>({});

  // 1. User Profiles & RBAC
  const [userProfiles, setUserProfiles] = useState<UserProfile[]>(INITIAL_USER_PROFILES);
  const [currentUser, setCurrentUser] = useState<UserProfile>(INITIAL_USER_PROFILES[0]);

  // 2. Settings & Business Profile
  const [settings, setSettings] = useState<BusinessSettings>(INITIAL_SETTINGS);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(INITIAL_BUSINESS_PROFILE);

  // 3. Domain Items, Bookings, Waste, Inventory, Documents, Quotas
  const [items, setItems] = useState<MasterItem[]>(INITIAL_ITEMS);
  const [bookings, setBookings] = useState<StockBooking[]>(INITIAL_BOOKINGS);
  const [conversions] = useState<UnitConversionRule[]>(INITIAL_CONVERSIONS);
  const [inventories, setInventories] = useState<InventorySession[]>(INITIAL_INVENTORIES);
  const [wasteRecords, setWasteRecords] = useState<WasteRecord[]>(INITIAL_WASTE_RECORDS);
  const [documents, setDocuments] = useState<ScannedDocument[]>(INITIAL_DOCUMENTS);
  const [freeQuotas, setFreeQuotas] = useState<FreeQuotas>(INITIAL_FREE_QUOTAS);

  // 3b. HACCP Checklist State
  const [haccpTemplates, setHaccpTemplates] = useState<HaccpChecklistTemplate[]>(INITIAL_HACCP_TEMPLATES);
  const [haccpLogs, setHaccpLogs] = useState<HaccpLogEntry[]>(INITIAL_HACCP_LOGS);

  // 4. Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'msg-welcome',
      sender: 'assistant',
      text: 'Hallo! Ich bin Ihr **GI Gastro-Assistent** für **Bowls & Rolls Rheine**.\n\nIch helfe Ihnen bei allen Fragen zum System (Inventur, TYW, Beleg-Scan, HACCP-Checkliste, Artikelstamm), zu aktuellen Beständen, Lieferanten-Lieferfenstern sowie zu allgemeinen HACCP- & Gastro-Regeln.\n\nWie kann ich Sie heute unterstützen?',
      timestamp: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
      category: 'system'
    }
  ]);
  const [isChatLoading, setIsChatLoading] = useState(false);

  const authFetch = useCallback(async (url: string, options: RequestInit = {}) => {
    const token = await getFreshToken();
    if (!token) {
      throw new Error('Nicht angemeldet');
    }
    const headers = new Headers(options.headers || {});
    headers.set('Authorization', `Bearer ${token}`);
    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const res = await fetch(url, { ...options, headers });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || `Request failed (${res.status})`);
    }
    return res.json();
  }, [getFreshToken]);

  const applyWorkspaceSnapshot = useCallback((snapshot: any, uid: string) => {
    const nextProfiles = snapshot.userProfiles || INITIAL_USER_PROFILES;
    const nextSettings = snapshot.settings || INITIAL_SETTINGS;
    const nextBusiness = snapshot.businessProfile || INITIAL_BUSINESS_PROFILE;
    const nextQuotas = snapshot.freeQuotas || INITIAL_FREE_QUOTAS;
    const nextItems = snapshot.items || INITIAL_ITEMS;
    const nextBookings = snapshot.bookings || INITIAL_BOOKINGS;
    const nextInventories = snapshot.inventories || INITIAL_INVENTORIES;
    const nextWaste = snapshot.wasteRecords || INITIAL_WASTE_RECORDS;
    const nextDocs = snapshot.documents || INITIAL_DOCUMENTS;
    const nextTemplates = snapshot.haccpTemplates || INITIAL_HACCP_TEMPLATES;
    const nextLogs = snapshot.haccpLogs || INITIAL_HACCP_LOGS;

    lastPersistedRef.current = {
      config: JSON.stringify({
        userProfiles: nextProfiles,
        businessProfile: nextBusiness,
        settings: nextSettings,
        freeQuotas: nextQuotas,
      }),
      items: JSON.stringify(nextItems),
      bookings: JSON.stringify(nextBookings),
      inventories: JSON.stringify(nextInventories),
      waste: JSON.stringify(nextWaste),
      documents: JSON.stringify(nextDocs),
      haccpTemplates: JSON.stringify(nextTemplates),
    };

    setUserProfiles(nextProfiles);
    const savedActiveStaffId = localStorage.getItem(`${STORAGE_KEY}_active_user_id`);
    const matchedStaff = nextProfiles.find((u: UserProfile) => u.id === savedActiveStaffId);
    setCurrentUser(matchedStaff || nextProfiles[0] || INITIAL_USER_PROFILES[0]);
    setSettings(nextSettings);
    setBusinessProfile(nextBusiness);
    setFreeQuotas(nextQuotas);
    setItems(nextItems);
    setBookings(nextBookings);
    setInventories(nextInventories);
    setWasteRecords(nextWaste);
    setDocuments(nextDocs);
    setHaccpTemplates(nextTemplates);
    setHaccpLogs(nextLogs);
    setHydratedUid(uid);
  }, []);

  const reloadWorkspace = useCallback(async () => {
    if (!firebaseUser) return;
    setIsWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const snapshot = await authFetch('/api/workspace');
      applyWorkspaceSnapshot(snapshot, firebaseUser.uid);
    } catch (err: any) {
      console.error('Workspace load error:', err);
      setWorkspaceError(err?.message || 'Betriebsdaten konnten nicht geladen werden.');
    } finally {
      setIsWorkspaceLoading(false);
    }
  }, [firebaseUser, authFetch, applyWorkspaceSnapshot]);

  useEffect(() => {
    if (!firebaseUser) {
      setHydratedUid(null);
      return;
    }
    if (hydratedUid !== firebaseUser.uid) {
      reloadWorkspace();
    }
  }, [firebaseUser, hydratedUid, reloadWorkspace]);

  // Persist active staff selection locally for convenience
  useEffect(() => {
    if (currentUser?.id) {
      localStorage.setItem(`${STORAGE_KEY}_active_user_id`, currentUser.id);
    }
  }, [currentUser]);

  // Sync slices to Cloud SQL when mutated after hydration
  useEffect(() => {
    if (!firebaseUser || hydratedUid !== firebaseUser.uid) return;
    const payload = { userProfiles, businessProfile, settings, freeQuotas };
    const serialized = JSON.stringify(payload);
    if (serialized === lastPersistedRef.current.config) return;
    lastPersistedRef.current.config = serialized;
    authFetch('/api/workspace/config', { method: 'PUT', body: serialized }).catch((err) => {
      console.error('Sync config failed:', err);
      setWorkspaceError('Änderungen an den Einstellungen konnten nicht gespeichert werden.');
    });
  }, [firebaseUser, hydratedUid, userProfiles, businessProfile, settings, freeQuotas, authFetch]);

  useEffect(() => {
    if (!firebaseUser || hydratedUid !== firebaseUser.uid) return;
    const serialized = JSON.stringify(items);
    if (serialized === lastPersistedRef.current.items) return;
    lastPersistedRef.current.items = serialized;
    authFetch('/api/workspace/items', { method: 'PUT', body: JSON.stringify({ items }) }).catch((err) => {
      console.error('Sync items failed:', err);
      setWorkspaceError('Artikelstamm konnte nicht gespeichert werden.');
    });
  }, [firebaseUser, hydratedUid, items, authFetch]);

  useEffect(() => {
    if (!firebaseUser || hydratedUid !== firebaseUser.uid) return;
    const serialized = JSON.stringify(bookings);
    if (serialized === lastPersistedRef.current.bookings) return;
    lastPersistedRef.current.bookings = serialized;
    authFetch('/api/workspace/bookings', { method: 'PUT', body: JSON.stringify({ bookings }) }).catch((err) => {
      console.error('Sync bookings failed:', err);
      setWorkspaceError('Bestandsbuchungen konnten nicht gespeichert werden.');
    });
  }, [firebaseUser, hydratedUid, bookings, authFetch]);

  useEffect(() => {
    if (!firebaseUser || hydratedUid !== firebaseUser.uid) return;
    const serialized = JSON.stringify(inventories);
    if (serialized === lastPersistedRef.current.inventories) return;
    lastPersistedRef.current.inventories = serialized;
    authFetch('/api/workspace/inventories', { method: 'PUT', body: JSON.stringify({ inventories }) }).catch((err) => {
      console.error('Sync inventories failed:', err);
      setWorkspaceError('Inventursitzungen konnten nicht gespeichert werden.');
    });
  }, [firebaseUser, hydratedUid, inventories, authFetch]);

  useEffect(() => {
    if (!firebaseUser || hydratedUid !== firebaseUser.uid) return;
    const serialized = JSON.stringify(wasteRecords);
    if (serialized === lastPersistedRef.current.waste) return;
    lastPersistedRef.current.waste = serialized;
    authFetch('/api/workspace/waste', { method: 'PUT', body: JSON.stringify({ wasteRecords }) }).catch((err) => {
      console.error('Sync waste failed:', err);
      setWorkspaceError('TYW-Protokolle konnten nicht gespeichert werden.');
    });
  }, [firebaseUser, hydratedUid, wasteRecords, authFetch]);

  useEffect(() => {
    if (!firebaseUser || hydratedUid !== firebaseUser.uid) return;
    const serialized = JSON.stringify(documents);
    if (serialized === lastPersistedRef.current.documents) return;
    lastPersistedRef.current.documents = serialized;
    authFetch('/api/workspace/documents', { method: 'PUT', body: JSON.stringify({ documents }) }).catch((err) => {
      console.error('Sync documents failed:', err);
      setWorkspaceError('Belege konnten nicht gespeichert werden.');
    });
  }, [firebaseUser, hydratedUid, documents, authFetch]);

  useEffect(() => {
    if (!firebaseUser || hydratedUid !== firebaseUser.uid) return;
    const serialized = JSON.stringify(haccpTemplates);
    if (serialized === lastPersistedRef.current.haccpTemplates) return;
    lastPersistedRef.current.haccpTemplates = serialized;
    authFetch('/api/workspace/haccp-templates', {
      method: 'PUT',
      body: JSON.stringify({ haccpTemplates }),
    }).catch((err) => {
      console.error('Sync HACCP templates failed:', err);
      setWorkspaceError('HACCP-Vorlagen konnten nicht gespeichert werden.');
    });
  }, [firebaseUser, hydratedUid, haccpTemplates, authFetch]);

  // Permission check
  const canPerform = (required: PermissionLevel | keyof UserPermissions): boolean => {
    // Inhaber / Admin has full access to everything
    if (currentUser.role === 'inhaber' || currentUser.role === 'administration' || currentUser.permission === 'full_access') {
      return true;
    }

    // Check specific UserPermissions flag if provided
    if (typeof required === 'string' && currentUser.permissions && required in currentUser.permissions) {
      const permKey = required as keyof UserPermissions;
      return Boolean(currentUser.permissions[permKey]);
    }

    // Check legacy PermissionLevel
    const userPerm = currentUser.permission;
    if (required === 'read_only') return true;
    if (required === 'add_items') {
      return ['add_items', 'write_stock', 'write_prices', 'full_access'].includes(userPerm);
    }
    if (required === 'write_stock') {
      return ['write_stock', 'full_access'].includes(userPerm);
    }
    if (required === 'write_prices') {
      return ['write_prices', 'full_access'].includes(userPerm);
    }
    return false;
  };

  // Switch User
  const switchUser = (userId: string) => {
    const user = userProfiles.find(u => u.id === userId);
    if (user) {
      setCurrentUser(user);
    }
  };

  // User Profile Management
  const addUser = (userData: Omit<UserProfile, 'id'>): UserProfile => {
    const newUser: UserProfile = {
      ...userData,
      id: `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    };
    setUserProfiles(prev => [...prev, newUser]);
    return newUser;
  };

  const updateUser = (id: string, updates: Partial<UserProfile>) => {
    setUserProfiles(prev => prev.map(u => u.id === id ? { ...u, ...updates } : u));
    if (currentUser.id === id) {
      setCurrentUser(prev => ({ ...prev, ...updates }));
    }
  };

  const deleteUser = (id: string) => {
    if (userProfiles.length <= 1) return;
    setUserProfiles(prev => prev.filter(u => u.id !== id));
    if (currentUser.id === id) {
      const remaining = userProfiles.filter(u => u.id !== id);
      if (remaining.length > 0) setCurrentUser(remaining[0]);
    }
  };

  // Settings & Detailed Business Profile Management
  const updateSettings = (newSettings: Partial<BusinessSettings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
  };

  const updateBusinessProfile = (updates: Partial<BusinessProfile>) => {
    setBusinessProfile(prev => ({ ...prev, ...updates }));
  };

  const addSpecialRule = (ruleData: Omit<BusinessSpecialRule, 'id'>) => {
    const newRule: BusinessSpecialRule = {
      ...ruleData,
      id: `rule-${Date.now()}`
    };
    setBusinessProfile(prev => ({
      ...prev,
      specialRules: [newRule, ...prev.specialRules]
    }));
  };

  const deleteSpecialRule = (id: string) => {
    setBusinessProfile(prev => ({
      ...prev,
      specialRules: prev.specialRules.filter(r => r.id !== id)
    }));
  };

  const addStorageZone = (zoneData: Omit<StorageZone, 'id'>) => {
    const newZone: StorageZone = {
      ...zoneData,
      id: `zone-${Date.now()}`
    };
    setBusinessProfile(prev => ({
      ...prev,
      storageZones: [...prev.storageZones, newZone]
    }));
  };

  const deleteStorageZone = (id: string) => {
    setBusinessProfile(prev => ({
      ...prev,
      storageZones: prev.storageZones.filter(z => z.id !== id)
    }));
  };

  const updateSupplier = (supplier: SupplierProfile) => {
    setBusinessProfile(prev => ({
      ...prev,
      suppliers: prev.suppliers.map(s => s.id === supplier.id ? supplier : s)
    }));
  };

  const addSupplier = (supplierData: Omit<SupplierProfile, 'id'>) => {
    const newSupplier: SupplierProfile = {
      ...supplierData,
      id: `supp-${Date.now()}`
    };
    setBusinessProfile(prev => ({
      ...prev,
      suppliers: [...prev.suppliers, newSupplier]
    }));
  };

  // Master Items Management
  const searchItems = (query: string): MasterItem[] => {
    const clean = query.trim().toLowerCase();
    if (clean.length < 3) return [];
    return items.filter(item => {
      const matchName = item.name.toLowerCase().includes(clean);
      const matchAliases = item.aliases?.some(a => a.toLowerCase().includes(clean)) || false;
      const matchCategory = item.category?.toLowerCase().includes(clean) || false;
      const matchSupplier = item.supplier?.toLowerCase().includes(clean) || false;
      return matchName || matchAliases || matchCategory || matchSupplier;
    });
  };

  const addItem = (itemData: Partial<MasterItem> & { name: string; itemType: MasterItem['itemType']; baseUnit: string }): MasterItem => {
    const newItem: MasterItem = {
      id: `art-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: itemData.name.trim(),
      aliases: itemData.aliases || [],
      itemType: itemData.itemType,
      baseUnit: itemData.baseUnit,
      allowedUnits: itemData.allowedUnits || [itemData.baseUnit],
      category: itemData.category || 'Trockenware',
      storageLocation: itemData.storageLocation || 'Trockenlager',
      supplier: itemData.supplier || '',
      currentStock: itemData.currentStock || 0,
      lastPurchasePrice: itemData.lastPurchasePrice,
      priceHistory: itemData.lastPurchasePrice ? [{
        id: `p-${Date.now()}`,
        date: new Date().toISOString().split('T')[0],
        price: itemData.lastPurchasePrice,
        source: 'Erstanlage'
      }] : [],
      origin: itemData.origin || 'manuell',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: itemData.status || 'entwurf',
      recipeIngredients: itemData.recipeIngredients
    };

    setItems(prev => [newItem, ...prev]);
    return newItem;
  };

  const updateItem = (id: string, updates: Partial<MasterItem>) => {
    setItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      return {
        ...item,
        ...updates,
        updatedAt: new Date().toISOString()
      };
    }));
  };

  // Unit conversion helper
  const checkUnitConversion = (itemId: string, fromUnit: string, toUnit: string): { compatible: boolean; factor: number; error?: string } => {
    if (fromUnit.toLowerCase() === toUnit.toLowerCase()) {
      return { compatible: true, factor: 1 };
    }

    const rule = conversions.find(c => 
      (!c.itemId || c.itemId === itemId) &&
      c.fromUnit.toLowerCase() === fromUnit.toLowerCase() &&
      c.toUnit.toLowerCase() === toUnit.toLowerCase()
    );

    if (rule) {
      return { compatible: true, factor: rule.factor };
    }

    const inverse = conversions.find(c => 
      (!c.itemId || c.itemId === itemId) &&
      c.fromUnit.toLowerCase() === toUnit.toLowerCase() &&
      c.toUnit.toLowerCase() === fromUnit.toLowerCase()
    );

    if (inverse && inverse.factor > 0) {
      return { compatible: true, factor: 1 / inverse.factor };
    }

    return {
      compatible: false,
      factor: 1,
      error: `Keine Einheitenumrechnung von ${fromUnit} nach ${toUnit} hinterlegt.`
    };
  };

  // Add Stock Booking (Ledger entry & inventory stock sync)
  const addStockBooking = (bookingData: {
    itemId: string;
    itemName: string;
    amount: number;
    unit: string;
    bookingType: StockBooking['bookingType'];
    source: string;
    reason?: string;
    status?: StockBooking['status'];
    documentRef?: string;
  }): { success: boolean; error?: string; booking?: StockBooking } => {
    const item = items.find(i => i.id === bookingData.itemId);
    if (!item) {
      return { success: false, error: `Artikel nicht gefunden: ${bookingData.itemName}` };
    }

    const conversion = checkUnitConversion(item.id, bookingData.unit, item.baseUnit);
    if (!conversion.compatible) {
      return { success: false, error: conversion.error };
    }

    const deltaBase = bookingData.amount * conversion.factor;
    const beforeStock = item.currentStock;
    const afterStock = Math.round((beforeStock + deltaBase) * 1000) / 1000;

    const newBooking: StockBooking = {
      id: `book-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      itemId: item.id,
      itemName: item.name,
      amount: bookingData.amount,
      unit: bookingData.unit,
      bookingType: bookingData.bookingType,
      source: bookingData.source,
      timestamp: new Date().toISOString(),
      user: currentUser.name,
      userRole: currentUser.role,
      reason: bookingData.reason,
      status: bookingData.status || 'verbucht',
      documentRef: bookingData.documentRef,
      beforeStock,
      afterStock
    };

    setBookings(prev => [newBooking, ...prev]);

    if (newBooking.status === 'verbucht') {
      updateItem(item.id, { currentStock: afterStock });
    }

    return { success: true, booking: newBooking };
  };

  // Inventory Session Management
  const createInventory = (inventoryData: Omit<InventorySession, 'id' | 'createdAt'>): InventorySession => {
    const newSession: InventorySession = {
      ...inventoryData,
      id: `inv-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: 'entwurf'
    };
    setInventories(prev => [newSession, ...prev]);
    return newSession;
  };

  const updateInventory = (id: string, updates: Partial<InventorySession>) => {
    setInventories(prev => prev.map(inv => inv.id === id ? { ...inv, ...updates } : inv));
  };

  const finalizeInventory = (id: string, effectiveDate: string): { success: boolean; error?: string } => {
    const session = inventories.find(i => i.id === id);
    if (!session) return { success: false, error: 'Inventursitzung nicht gefunden' };

    session.items.forEach(count => {
      const counted = count.countedStock ?? count.countedAmount;
      if (count.isCounted && typeof counted === 'number') {
        const exp = count.expectedStock ?? count.systemStock ?? 0;
        const diff = counted - exp;
        if (diff !== 0) {
          addStockBooking({
            itemId: count.itemId,
            itemName: count.itemName,
            amount: diff,
            unit: count.unit,
            bookingType: 'inventur',
            source: `Inventurabschluss ${session.title || session.name || ''} (${effectiveDate})`,
            reason: `Inventurdifferenz Stichtag: ${diff > 0 ? '+' : ''}${diff} ${count.unit}`,
            status: 'verbucht'
          });
        }
      }
    });

    updateInventory(id, {
      status: 'abgeschlossen',
      effectiveDate,
      finalizedAt: new Date().toISOString(),
      finalizedBy: currentUser.name
    });

    return { success: true };
  };

  // TYW - Track Your Waste Record Management
  const addWasteRecord = (recordData: {
    wasteType: WasteRecord['wasteType'];
    itemId: string;
    itemName: string;
    amount: number;
    unit: string;
    reason: string;
    shiftTime?: string;
    notes?: string;
  }): { success: boolean; error?: string; record?: WasteRecord } => {
    const targetItem = items.find(i => i.id === recordData.itemId);
    let bookingStatus: WasteRecord['stockBookingStatus'] = 'verbucht';

    if (recordData.wasteType === 'rohabfall') {
      if (targetItem) {
        addStockBooking({
          itemId: targetItem.id,
          itemName: targetItem.name,
          amount: -Math.abs(recordData.amount),
          unit: recordData.unit,
          bookingType: 'tyw_rohabfall',
          source: `TYW Rohabfall: ${recordData.reason}`,
          reason: recordData.reason,
          status: 'verbucht'
        });
      }
    } else {
      // Fertigabfall
      if (targetItem && targetItem.recipeIngredients && targetItem.recipeIngredients.length > 0) {
        targetItem.recipeIngredients.forEach(ing => {
          const rawItem = items.find(i => i.id === ing.itemId);
          if (rawItem) {
            const ingTotal = ing.amount * recordData.amount;
            addStockBooking({
              itemId: rawItem.id,
              itemName: rawItem.name,
              amount: -Math.abs(ingTotal),
              unit: ing.unit,
              bookingType: 'tyw_fertigabfall',
              source: `TYW Rezepturabgang (${targetItem.name}): ${recordData.reason}`,
              reason: `Anteilige Zutaten für ${recordData.amount}x ${targetItem.name}`,
              status: 'verbucht'
            });
          }
        });
      } else {
        bookingStatus = 'ausstehend_rezeptur';
      }
    }

    const newRecord: WasteRecord = {
      id: `waste-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      wasteType: recordData.wasteType,
      itemId: recordData.itemId,
      itemName: recordData.itemName,
      amount: recordData.amount,
      unit: recordData.unit,
      reason: recordData.reason,
      operator: currentUser.name,
      shiftTime: recordData.shiftTime || 'Spätschicht',
      stockBookingStatus: bookingStatus,
      notes: recordData.notes
    };

    setWasteRecords(prev => [newRecord, ...prev]);
    return { success: true, record: newRecord };
  };

  // Scan-Tool Documents Management
  const addDocument = (doc: ScannedDocument) => {
    setDocuments(prev => [doc, ...prev]);
  };

  const updateDocument = (id: string, updates: Partial<ScannedDocument>) => {
    setDocuments(prev => prev.map(d => d.id === id ? { ...d, ...updates } : d));
  };

  const confirmDocumentTakeover = (docId: string): { success: boolean; error?: string; appliedItemsCount?: number } => {
    const doc = documents.find(d => d.id === docId);
    if (!doc) return { success: false, error: 'Dokument nicht gefunden' };

    let appliedCount = 0;

    doc.items.forEach(li => {
      let targetItemId = li.matchedItemId;

      if (!targetItemId || li.isNewItemDraft) {
        const created = addItem({
          name: li.rawName,
          itemType: 'rohware',
          baseUnit: li.unit || 'kg',
          category: 'Gemüse & Obst',
          storageLocation: 'Kühlung',
          supplier: doc.supplier,
          lastPurchasePrice: li.unitPrice,
          origin: 'dokumentenscan',
          status: 'entwurf',
        });
        targetItemId = created.id;
      } else {
        const existingItem = items.find(i => i.id === targetItemId);
        if (existingItem) {
          if (li.unitPrice > 0 && li.unitPrice !== existingItem.lastPurchasePrice) {
            const newHistory = [
              {
                id: `p-${Date.now()}-${Math.random()}`,
                date: doc.documentDate || new Date().toISOString().split('T')[0],
                price: li.unitPrice,
                source: `${doc.documentType} ${doc.documentNumber}`,
                supplier: doc.supplier
              },
              ...existingItem.priceHistory
            ];
            updateItem(existingItem.id, {
              lastPurchasePrice: li.unitPrice,
              priceHistory: newHistory
            });
          }
        }
      }

      const targetItem = items.find(i => i.id === targetItemId);
      if (targetItem) {
        addStockBooking({
          itemId: targetItem.id,
          itemName: targetItem.name,
          amount: Math.abs(li.amount),
          unit: li.unit,
          bookingType: 'lieferschein_rechnung',
          source: `${doc.documentType} ${doc.documentNumber} (${doc.supplier})`,
          documentRef: doc.id,
          status: 'verbucht',
        });
        appliedCount++;
      }
    });

    updateDocument(docId, {
      status: 'uebernommen',
      reviewedBy: currentUser.name,
      confirmedAt: new Date().toISOString(),
    });

    return { success: true, appliedItemsCount: appliedCount };
  };

  // Universal CSV Importers
  const importItemsFromCsv = (csvText: string): ImportResult => {
    const lines = csvText.trim().split(/\r?\n/);
    if (lines.length < 2) {
      return { importedCount: 0, updatedCount: 0, skippedCount: 0, errors: ['Die CSV-Datei enthält keine Datenzeilen.'] };
    }

    const headers = lines[0].split(/[;,]/).map(h => h.trim().toLowerCase().replace(/"/g, ''));
    let imported = 0;
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];

    const nameIdx = headers.findIndex(h => h.includes('name') || h.includes('artikel') || h.includes('bezeichnung'));
    const unitIdx = headers.findIndex(h => h.includes('einheit') || h.includes('unit'));
    const catIdx = headers.findIndex(h => h.includes('kategorie') || h.includes('cat'));
    const locIdx = headers.findIndex(h => h.includes('ort') || h.includes('lagerort') || h.includes('location'));
    const stockIdx = headers.findIndex(h => h.includes('bestand') || h.includes('menge') || h.includes('stock'));
    const priceIdx = headers.findIndex(h => h.includes('preis') || h.includes('ek') || h.includes('price'));
    const typeIdx = headers.findIndex(h => h.includes('typ') || h.includes('art') || h.includes('type'));
    const suppIdx = headers.findIndex(h => h.includes('lieferant') || h.includes('supplier'));

    if (nameIdx === -1) {
      return { importedCount: 0, updatedCount: 0, skippedCount: 0, errors: ['Keine Spalte für Artikelname/Bezeichnung gefunden.'] };
    }

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const cols = line.split(/[;,]/).map(c => c.trim().replace(/^["']|["']$/g, ''));
      const name = cols[nameIdx];
      if (!name) {
        skipped++;
        continue;
      }

      const unit = (unitIdx !== -1 && cols[unitIdx]) ? cols[unitIdx] : 'Stück';
      const category = (catIdx !== -1 && cols[catIdx]) ? cols[catIdx] : 'Gemüse & Obst';
      const storageLocation = (locIdx !== -1 && cols[locIdx]) ? cols[locIdx] : 'Kühlung';
      const currentStock = stockIdx !== -1 ? parseFloat(cols[stockIdx].replace(',', '.')) || 0 : 0;
      const lastPurchasePrice = priceIdx !== -1 ? parseFloat(cols[priceIdx].replace(',', '.')) : undefined;
      const supplier = (suppIdx !== -1 && cols[suppIdx]) ? cols[suppIdx] : undefined;
      const rawType = (typeIdx !== -1 && cols[typeIdx]) ? cols[typeIdx].toLowerCase() : 'rohware';
      
      const itemType = (['rohware', 'handelsware', 'verbrauchsmaterial', 'rezeptur'].includes(rawType) 
        ? rawType 
        : 'rohware') as MasterItem['itemType'];

      const existing = items.find(it => it.name.toLowerCase() === name.toLowerCase());

      if (existing) {
        updateItem(existing.id, {
          category,
          storageLocation,
          ...(lastPurchasePrice ? { lastPurchasePrice } : {}),
          ...(supplier ? { supplier } : {})
        });
        updated++;
      } else {
        addItem({
          name,
          itemType,
          baseUnit: unit,
          category,
          storageLocation,
          currentStock,
          lastPurchasePrice,
          supplier,
          origin: 'datei_import',
          status: 'aktiv'
        });
        imported++;
      }
    }

    return { importedCount: imported, updatedCount: updated, skippedCount: skipped, errors };
  };

  const importWasteFromCsv = (csvText: string): ImportResult => {
    const lines = csvText.trim().split(/\r?\n/);
    if (lines.length < 2) {
      return { importedCount: 0, updatedCount: 0, skippedCount: 0, errors: ['Die CSV-Datei enthält keine Datenzeilen.'] };
    }

    const headers = lines[0].split(/[;,]/).map(h => h.trim().toLowerCase().replace(/"/g, ''));
    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    const itemIdx = headers.findIndex(h => h.includes('artikel') || h.includes('name'));
    const amountIdx = headers.findIndex(h => h.includes('menge') || h.includes('amount'));
    const unitIdx = headers.findIndex(h => h.includes('einheit') || h.includes('unit'));
    const reasonIdx = headers.findIndex(h => h.includes('grund') || h.includes('reason'));
    const typeIdx = headers.findIndex(h => h.includes('art') || h.includes('typ'));

    if (itemIdx === -1 || amountIdx === -1) {
      return { importedCount: 0, updatedCount: 0, skippedCount: 0, errors: ['Erforderliche Spalten (Artikel und Menge) fehlen.'] };
    }

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const cols = line.split(/[;,]/).map(c => c.trim().replace(/^["']|["']$/g, ''));
      const itemName = cols[itemIdx];
      const amount = parseFloat(cols[amountIdx]?.replace(',', '.') || '0');

      if (!itemName || isNaN(amount) || amount <= 0) {
        skipped++;
        continue;
      }

      const matchedItem = items.find(it => it.name.toLowerCase().includes(itemName.toLowerCase()));
      const unit = unitIdx !== -1 && cols[unitIdx] ? cols[unitIdx] : (matchedItem?.baseUnit || 'kg');
      const reason = reasonIdx !== -1 && cols[reasonIdx] ? cols[reasonIdx] : 'Verderb / Schichtabfall';
      const wasteType: WasteRecord['wasteType'] = (typeIdx !== -1 && cols[typeIdx]?.toLowerCase().includes('fertig')) 
        ? 'fertigabfall' 
        : 'rohabfall';

      addWasteRecord({
        wasteType,
        itemId: matchedItem ? matchedItem.id : `art-temp-${Date.now()}`,
        itemName: matchedItem ? matchedItem.name : itemName,
        amount,
        unit,
        reason
      });
      imported++;
    }

    return { importedCount: imported, updatedCount: 0, skippedCount: skipped, errors };
  };

  const importInventoryCountsFromCsv = (inventoryId: string, csvText: string): ImportResult => {
    const session = inventories.find(i => i.id === inventoryId);
    if (!session) {
      return { importedCount: 0, updatedCount: 0, skippedCount: 0, errors: ['Inventursitzung nicht gefunden.'] };
    }

    const lines = csvText.trim().split(/\r?\n/);
    if (lines.length < 2) {
      return { importedCount: 0, updatedCount: 0, skippedCount: 0, errors: ['Die CSV-Datei enthält keine Datenzeilen.'] };
    }

    const headers = lines[0].split(/[;,]/).map(h => h.trim().toLowerCase().replace(/"/g, ''));
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];

    const itemIdx = headers.findIndex(h => h.includes('artikel') || h.includes('name') || h.includes('id'));
    const countIdx = headers.findIndex(h => h.includes('gezählt') || h.includes('ist') || h.includes('menge') || h.includes('count'));

    if (itemIdx === -1 || countIdx === -1) {
      return { importedCount: 0, updatedCount: 0, skippedCount: 0, errors: ['Spalten für Artikel und Gezählte Menge fehlen.'] };
    }

    const updatedItems = [...session.items];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const cols = line.split(/[;,]/).map(c => c.trim().replace(/^["']|["']$/g, ''));
      const rawItem = cols[itemIdx];
      const countVal = parseFloat(cols[countIdx]?.replace(',', '.') || '0');

      if (!rawItem || isNaN(countVal)) {
        skipped++;
        continue;
      }

      const itemIdxInSession = updatedItems.findIndex(
        it => it.itemId === rawItem || it.itemName.toLowerCase().includes(rawItem.toLowerCase())
      );

      if (itemIdxInSession !== -1) {
        const itemObj = updatedItems[itemIdxInSession];
        itemObj.countedStock = countVal;
        itemObj.countedAmount = countVal;
        const exp = itemObj.expectedStock ?? itemObj.systemStock ?? 0;
        itemObj.difference = Math.round((countVal - exp) * 1000) / 1000;
        itemObj.isCounted = true;
        updated++;
      } else {
        skipped++;
      }
    }

    updateInventory(inventoryId, { items: updatedItems });
    return { importedCount: 0, updatedCount: updated, skippedCount: skipped, errors };
  };

  // HACCP Checklist Management
  const logHaccpCheck = (input: {
    templateId: string;
    date: string;
    shift: 'Frühschicht' | 'Spätschicht';
    measuredTemp?: number;
    manualDeviation?: boolean;
    correctiveAction?: string;
    notes?: string;
  }): { success: boolean; error?: string; entry?: HaccpLogEntry } => {
    const tpl = haccpTemplates.find((t) => t.id === input.templateId);
    if (!tpl) {
      return { success: false, error: 'HACCP-Prüfpunkt nicht gefunden.' };
    }

    if (tpl.requiresTemperature && (input.measuredTemp === undefined || isNaN(input.measuredTemp))) {
      return { success: false, error: 'Bitte eine gültige Temperatur in °C eingeben.' };
    }

    let isOutOfRange = Boolean(input.manualDeviation);
    if (tpl.requiresTemperature && typeof input.measuredTemp === 'number') {
      if (typeof tpl.targetMinTemp === 'number' && input.measuredTemp < tpl.targetMinTemp) {
        isOutOfRange = true;
      }
      if (typeof tpl.targetMaxTemp === 'number' && input.measuredTemp > tpl.targetMaxTemp) {
        isOutOfRange = true;
      }
    }

    const trimmedCorrective = input.correctiveAction?.trim();
    const status: HaccpLogEntry['status'] = isOutOfRange
      ? trimmedCorrective
        ? 'korrigiert'
        : 'abweichung'
      : 'konform';

    const newEntry: HaccpLogEntry = {
      id: `haccp-log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      date: input.date,
      timestamp: new Date().toISOString(),
      templateId: tpl.id,
      title: tpl.title,
      category: tpl.category,
      shift: input.shift,
      measuredTemp: tpl.requiresTemperature ? input.measuredTemp : undefined,
      targetRangeText: tpl.targetRangeText,
      status,
      correctiveAction: trimmedCorrective || undefined,
      notes: input.notes?.trim() || undefined,
      checkedBy: currentUser.name,
      checkedByRole: currentUser.role,
    };

    setHaccpLogs((prev) => [newEntry, ...prev]);
    if (firebaseUser) {
      authFetch('/api/haccp/logs', {
        method: 'POST',
        body: JSON.stringify(newEntry),
      }).catch((err) => {
        console.error('Insert HACCP log failed:', err);
        setWorkspaceError('HACCP-Messwert konnte nicht dauerhaft gespeichert werden.');
      });
    }
    return { success: true, entry: newEntry };
  };

  const resolveHaccpDeviation = (
    logId: string,
    correctiveAction: string
  ): { success: boolean; error?: string } => {
    const clean = correctiveAction.trim();
    if (!clean) {
      return { success: false, error: 'Bitte eine Korrekturmaßnahme dokumentieren.' };
    }
    const verifiedAt = new Date().toISOString();
    setHaccpLogs((prev) =>
      prev.map((log) =>
        log.id === logId
          ? {
              ...log,
              status: 'korrigiert',
              correctiveAction: clean,
              verifiedBy: currentUser.name,
              verifiedAt,
            }
          : log
      )
    );
    if (firebaseUser) {
      authFetch(`/api/haccp/logs/${encodeURIComponent(logId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'korrigiert',
          correctiveAction: clean,
          verifiedBy: currentUser.name,
          verifiedAt,
        }),
      }).catch((err) => {
        console.error('Update HACCP deviation failed:', err);
        setWorkspaceError('Korrekturmaßnahme konnte nicht gespeichert werden.');
      });
    }
    return { success: true };
  };

  const verifyHaccpLog = (logId: string): { success: boolean; error?: string } => {
    if (!canPerform('write_stock') && !canPerform('canApproveWaste')) {
      return {
        success: false,
        error: 'Nur Schichtleitung, Küchenchef oder Inhaber dürfen HACCP-Protokolle gegenzeichnen.',
      };
    }
    const verifiedAt = new Date().toISOString();
    setHaccpLogs((prev) =>
      prev.map((log) =>
        log.id === logId
          ? {
              ...log,
              verifiedBy: currentUser.name,
              verifiedAt,
            }
          : log
      )
    );
    if (firebaseUser) {
      authFetch(`/api/haccp/logs/${encodeURIComponent(logId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          verifiedBy: currentUser.name,
          verifiedAt,
        }),
      }).catch((err) => {
        console.error('Verify HACCP log failed:', err);
        setWorkspaceError('Gegenzeichnung konnte nicht gespeichert werden.');
      });
    }
    return { success: true };
  };

  const addHaccpTemplate = (templateData: Omit<HaccpChecklistTemplate, 'id'>): HaccpChecklistTemplate => {
    const created: HaccpChecklistTemplate = {
      ...templateData,
      id: `haccp-tpl-${Date.now()}`,
    };
    setHaccpTemplates((prev) => [...prev, created]);
    return created;
  };

  const toggleHaccpTemplate = (id: string) => {
    setHaccpTemplates((prev) =>
      prev.map((tpl) => (tpl.id === id ? { ...tpl, active: !tpl.active } : tpl))
    );
  };

  // Chatbot Service
  const sendChatMessage = async (text: string): Promise<ChatMessage> => {
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
    };

    setChatMessages(prev => [...prev, userMsg]);
    setIsChatLoading(true);

    try {
      const todayIso = new Date().toISOString().split('T')[0];
      const todayLogs = haccpLogs.filter((l) => l.date === todayIso);
      const activeTemplates = haccpTemplates.filter((t) => t.active);

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: chatMessages.slice(-6),
          systemContext: {
            businessName: settings.businessName,
            items: items.map(i => ({
              id: i.id,
              name: i.name,
              currentStock: i.currentStock,
              baseUnit: i.baseUnit,
              storageLocation: i.storageLocation,
              category: i.category,
              lastPurchasePrice: i.lastPurchasePrice,
              itemType: i.itemType
            })),
            businessProfile: businessProfile,
            haccpSummary: {
              date: todayIso,
              totalActiveChecks: activeTemplates.length,
              completedToday: new Set(todayLogs.map((l) => l.templateId)).size,
              openDeviations: haccpLogs.filter((l) => l.status === 'abweichung').length,
              recentLogs: haccpLogs.slice(0, 6).map((l) => ({
                title: l.title,
                date: l.date,
                measuredTemp: l.measuredTemp,
                status: l.status,
                checkedBy: l.checkedBy,
              })),
            }
          }
        })
      });

      const data = await res.json();
      const replyText = data.reply || 'Entschuldigung, ich konnte keine Antwort generieren.';

      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now() + 1}`,
        sender: 'assistant',
        text: replyText,
        timestamp: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
        category: 'allgemein'
      };

      setChatMessages(prev => [...prev, assistantMsg]);
      setIsChatLoading(false);
      return assistantMsg;
    } catch (err) {
      console.error('Chat request error:', err);
      const errorMsg: ChatMessage = {
        id: `msg-${Date.now() + 1}`,
        sender: 'assistant',
        text: 'Es gab ein Verbindungsproblem beim Abrufen der Antwort. Bitte überprüfen Sie Ihre Internetverbindung.',
        timestamp: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
        category: 'system'
      };
      setChatMessages(prev => [...prev, errorMsg]);
      setIsChatLoading(false);
      return errorMsg;
    }
  };

  const clearChatHistory = () => {
    setChatMessages([
      {
        id: `msg-${Date.now()}`,
        sender: 'assistant',
        text: 'Chatverlauf wurde zurückgesetzt. Wie kann ich Ihnen bei **Bowls & Rolls Rheine** weiterhelfen?',
        timestamp: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
        category: 'system'
      }
    ]);
  };

  // Quota and Freemium Management
  const deductQuota = (type: 'stockSync' | 'invoiceReconcile' | 'priceAlert', details: string) => {
    if (freeQuotas.isPremiumActive) {
      return { allowed: true, remaining: 999 };
    }

    const keyMap = {
      stockSync: 'stockSyncsRemaining' as const,
      invoiceReconcile: 'invoiceReconcilesRemaining' as const,
      priceAlert: 'priceAlertsRemaining' as const,
    };

    const remainingKey = keyMap[type];
    const current = freeQuotas[remainingKey];

    if (current <= 0) {
      return { allowed: false, remaining: 0 };
    }

    const newQuotas = {
      ...freeQuotas,
      [remainingKey]: current - 1,
      history: [
        {
          id: `q-${Date.now()}`,
          feature: type,
          timestamp: new Date().toISOString(),
          description: details
        },
        ...freeQuotas.history
      ]
    };

    setFreeQuotas(newQuotas);
    return { allowed: true, remaining: current - 1 };
  };

  const togglePremium = (activate?: boolean) => {
    setFreeQuotas(prev => ({
      ...prev,
      isPremiumActive: typeof activate === 'boolean' ? activate : !prev.isPremiumActive
    }));
  };

  // Reset demo data
  const resetToDemoData = () => {
    if (firebaseUser) {
      setIsWorkspaceLoading(true);
      authFetch('/api/workspace/reset', { method: 'POST' })
        .then((snapshot) => {
          applyWorkspaceSnapshot(snapshot, firebaseUser.uid);
        })
        .catch((err) => {
          console.error('Reset failed:', err);
          setWorkspaceError('Zurücksetzen der Demo-Daten fehlgeschlagen.');
        })
        .finally(() => {
          setIsWorkspaceLoading(false);
        });
      return;
    }

    setUserProfiles(INITIAL_USER_PROFILES);
    setCurrentUser(INITIAL_USER_PROFILES[0]);
    setSettings(INITIAL_SETTINGS);
    setBusinessProfile(INITIAL_BUSINESS_PROFILE);
    setItems(INITIAL_ITEMS);
    setBookings(INITIAL_BOOKINGS);
    setInventories(INITIAL_INVENTORIES);
    setWasteRecords(INITIAL_WASTE_RECORDS);
    setDocuments(INITIAL_DOCUMENTS);
    setFreeQuotas(INITIAL_FREE_QUOTAS);
    setHaccpTemplates(INITIAL_HACCP_TEMPLATES);
    setHaccpLogs(INITIAL_HACCP_LOGS);
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        userProfiles,
        setCurrentUser,
        switchUser,
        addUser,
        updateUser,
        deleteUser,
        canPerform,
        settings,
        updateSettings,
        businessProfile,
        updateBusinessProfile,
        addSpecialRule,
        deleteSpecialRule,
        addStorageZone,
        deleteStorageZone,
        updateSupplier,
        addSupplier,
        items,
        addItem,
        updateItem,
        searchItems,
        bookings,
        conversions,
        addStockBooking,
        checkUnitConversion,
        inventories,
        createInventory,
        updateInventory,
        finalizeInventory,
        wasteRecords,
        addWasteRecord,
        documents,
        addDocument,
        updateDocument,
        confirmDocumentTakeover,
        importItemsFromCsv,
        importWasteFromCsv,
        importInventoryCountsFromCsv,
        haccpTemplates,
        haccpLogs,
        logHaccpCheck,
        resolveHaccpDeviation,
        verifyHaccpLog,
        addHaccpTemplate,
        toggleHaccpTemplate,
        chatMessages,
        sendChatMessage,
        clearChatHistory,
        isChatLoading,
        freeQuotas,
        deductQuota,
        togglePremium,
        isWorkspaceLoading,
        workspaceError,
        dismissWorkspaceError: () => setWorkspaceError(null),
        reloadWorkspace,
        resetToDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
