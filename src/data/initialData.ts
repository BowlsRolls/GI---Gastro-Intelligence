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
  BusinessProfile,
  HaccpChecklistTemplate,
  HaccpLogEntry
} from '../types';

export const INITIAL_USER_PROFILES: UserProfile[] = [
  {
    id: 'user-inhaber',
    name: 'Timo Inhaber',
    role: 'inhaber',
    roleLabel: 'Geschäftsführer & Inhaber',
    permission: 'full_access',
    email: 'timo@bowlsandrolls.de',
    avatarColor: 'bg-emerald-700',
    active: true,
    permissions: {
      canCountInventory: true,
      canFinalizeInventory: true,
      canLogWaste: true,
      canApproveWaste: true,
      canScanDocs: true,
      canApproveDocs: true,
      canEditPrices: true,
      canManageItems: true,
      canManageUsers: true,
      canEditBusinessProfile: true,
      canExportData: true,
    }
  },
  {
    id: 'user-manager',
    name: 'Jonas Berger (Küchenchef)',
    role: 'manager',
    roleLabel: 'Betriebsleitung / Küchenchef',
    permission: 'full_access',
    email: 'jonas@bowlsandrolls.de',
    avatarColor: 'bg-indigo-700',
    active: true,
    permissions: {
      canCountInventory: true,
      canFinalizeInventory: true,
      canLogWaste: true,
      canApproveWaste: true,
      canScanDocs: true,
      canApproveDocs: true,
      canEditPrices: true,
      canManageItems: true,
      canManageUsers: false,
      canEditBusinessProfile: true,
      canExportData: true,
    }
  },
  {
    id: 'user-shift',
    name: 'Sarah Weber (Schichtleitung)',
    role: 'schichtleiter',
    roleLabel: 'Schichtleitung',
    permission: 'write_stock',
    email: 'sarah@bowlsandrolls.de',
    avatarColor: 'bg-blue-700',
    active: true,
    permissions: {
      canCountInventory: true,
      canFinalizeInventory: true,
      canLogWaste: true,
      canApproveWaste: true,
      canScanDocs: true,
      canApproveDocs: true,
      canEditPrices: false,
      canManageItems: true,
      canManageUsers: false,
      canEditBusinessProfile: false,
      canExportData: true,
    }
  },
  {
    id: 'user-staff',
    name: 'Lukas Meyer (Mitarbeitender)',
    role: 'mitarbeiter',
    roleLabel: 'Mitarbeiter Service & Vorbereitung',
    permission: 'add_items',
    email: 'lukas@bowlsandrolls.de',
    avatarColor: 'bg-amber-700',
    active: true,
    permissions: {
      canCountInventory: true,
      canFinalizeInventory: false,
      canLogWaste: true,
      canApproveWaste: false,
      canScanDocs: true,
      canApproveDocs: false,
      canEditPrices: false,
      canManageItems: false,
      canManageUsers: false,
      canEditBusinessProfile: false,
      canExportData: false,
    }
  }
];

export const INITIAL_BUSINESS_PROFILE: BusinessProfile = {
  businessName: 'Bowls & Rolls Rheine',
  legalForm: 'Einzelunternehmen / Gastronomiebetrieb',
  ownerName: 'Timo Inhaber',
  taxNumber: '311/5824/1922',
  vatId: 'DE349812401',
  street: 'Emsstraße 12',
  zipCode: '48429',
  city: 'Rheine',
  phone: '05971 / 899 432 10',
  email: 'bowlsandrolls.rheine@gmail.com',
  conceptDescription: 'Frische, handgefertigte Poke-Bowls, Sushi-Rolls, hausgemachte Dressings und asiatische Spezialitäten mit Schwerpunkt auf nachhaltigen Rohwaren und maximaler Frische.',
  openingHours: 'Montag – Samstag: 11:30 – 21:30 Uhr | Sonntag & Feiertage: 12:00 – 21:00 Uhr',
  shiftHours: {
    earlyShift: '08:30 – 15:00 Uhr (Wareneingang, Mise en Place, Reifegradkontrolle)',
    lateShift: '15:00 – 22:30 Uhr (Abendservice, Restemessung TYW, Zählungen)'
  },
  suppliers: [
    {
      id: 'supp-1',
      name: 'Transgourmet Deutschland GmbH & Co. OHG',
      customerNumber: 'TG-884192',
      deliveryDays: 'Montag & Donnerstag',
      deliveryTimeWindow: '07:00 – 09:00 Uhr',
      contactPerson: 'Herr Schulte (Außendienst Münsterland)',
      phone: '0251 / 9820-110',
      email: 'bestellung.muenster@transgourmet.de',
      notes: 'Schlüssel für Kühlhausanlieferung hinterlegt. Lachs muss immer auf Eis geliefert werden.'
    },
    {
      id: 'supp-2',
      name: 'EDEKA Foodservice Stiftung & Co. KG',
      customerNumber: 'ED-49102',
      deliveryDays: 'Dienstag & Freitag',
      deliveryTimeWindow: '06:30 – 08:30 Uhr',
      contactPerson: 'Frau Meier (Frischezentrum Rheine/Osnabrück)',
      phone: '0541 / 7710-40',
      email: 'service-osnabrueck@edeka-foodservice.de',
      notes: 'Gemüse- und Obstkisten sofort auf Reifegrad und Transportschäden sichten.'
    },
    {
      id: 'supp-3',
      name: 'Metro Deutschland Großmarkt',
      customerNumber: 'MET-19283',
      deliveryDays: 'Bedarf / Vor-Ort-Kauf',
      deliveryTimeWindow: 'Flexibel (Markt Osnabrück / Münster)',
      contactPerson: 'Kundenservice Großkunden',
      phone: '0211 / 6886-0',
      email: 'gastro@metro.de',
      notes: 'Hauptsächlich für Eco-Bowl-Schalen (1000ml), Servietten und Stäbchen.'
    }
  ],
  storageZones: [
    {
      id: 'zone-1',
      name: 'Kühlhaus 1 (Gemüse, Obst & Saucen)',
      targetTemp: '+4°C bis +6°C',
      description: 'Salatgurken, Karotten, Edamame, Reife-Avocados, hausgemachte Dressings.'
    },
    {
      id: 'zone-2',
      name: 'Kühlhaus 2 (Fisch & Proteine)',
      targetTemp: '0°C bis +2°C',
      description: 'Lachsfilet Fresh Superior, Thunfisch, Garnelen, Hähnchenfilet marinierte Strips.'
    },
    {
      id: 'zone-3',
      name: 'Tiefkühllager (Zelle)',
      targetTemp: '-18°C bis -22°C',
      description: 'TK-Garnelen, Edamame Vorrat, Teigtaschen, Frittierware.'
    },
    {
      id: 'zone-4',
      name: 'Trockenlager Regal A & B',
      targetTemp: '+15°C bis +20°C',
      description: 'Sushi-Reis Shinode, Reissessig, Sesam, Sojasaucen Kanister (stehend auf Wannen).'
    },
    {
      id: 'zone-5',
      name: 'Thekenkühlung & Frontkühlvitrine',
      targetTemp: '+4°C bis +7°C',
      description: 'Gastro-Norm Behälter in der Ausgabe für den laufenden Schichtbetrieb.'
    }
  ],
  specialRules: [
    {
      id: 'rule-1',
      title: 'HACCP-Fischannahme: Strikte Kerntemperaturprüfung',
      category: 'Wareneingang',
      description: 'Frischer Fisch (Lachsfilet) muss sofort bei der Entladung mittels Einstichthermometer geprüft werden. Kerntemperatur muss zwingend unter +2,0°C liegen. Wert ist im physischen und digitalen Wareneingangsbuch zu signieren.',
      appliesToArticles: ['Lachsfilet Fresh Superior', 'Thunfisch Sashimi']
    },
    {
      id: 'rule-2',
      title: 'Avocado-Sortierung & Reifestufen-Management',
      category: 'Lagerung',
      description: 'Morgens um 08:45 Uhr erfolgt die Prüfung aller Avocados: Essreife Ware geht in die Tageskühlung (GN 1/2), feste Ware bleibt im Reifelager bei 15°C. Überreife oder braune Ware wird sofort in TYW als Rohabfall gewogen.',
      appliesToArticles: ['Avocado Hass']
    },
    {
      id: 'rule-3',
      title: 'Sushireis Standzeit & Reste-Regelung',
      category: 'Zubereitung',
      description: 'Gekochter und gesäuerter Sushireis darf im Hangiri maximal 4 Stunden abgedeckt bei Raumtemperatur (20°C) verarbeitet werden. Danach muss die Qualität sensorisch geprüft werden. Nicht verbrauchter Reis wird abends grammgenau im TYW als Verderb/Tagesrest verbucht.',
      appliesToArticles: ['Sushi-Reis Shinode']
    },
    {
      id: 'rule-4',
      title: 'Gemüseabschnitte für Saucen & Fonds (Zero Waste)',
      category: 'Verderb',
      description: 'Saubere Schnittabschnitte von Salatgurken und Karotten (z. B. Anschnitte beim Julienne-Schneiden) werden in einem separaten Behälter gesammelt und für Dressings oder Gemüsebrühe verwendet. Sie dürfen NICHT als Bruch oder Verderb im TYW eingetragen werden.',
      appliesToArticles: ['Salatgurken Kl. I', 'Karotten']
    },
    {
      id: 'rule-5',
      title: 'Sojasaucen & Flüssigkeiten Großgebinde',
      category: 'Lagerung',
      description: '10-Liter Kanister Kikkoman und Reissessig dürfen im Trockenlager nur auf den Kunststoff-Auffangwannen gelagert werden, um Kontaminationen des Bodens zu verhindern.',
      appliesToArticles: ['Kikkoman Sojasauce']
    }
  ],
  emergencyContacts: [
    {
      role: 'Geschäftsführung / Inhaber',
      name: 'Timo Inhaber',
      phone: '0171 / 9928174'
    },
    {
      role: 'Kältetechnik 24h-Notdienst',
      name: 'Kälte-Klima Emsland GmbH',
      phone: '05971 / 5544-0'
    },
    {
      role: 'Schädlingsprävention & Hygiene',
      name: 'Anticimex Regionalbüro Osnabrück',
      phone: '0541 / 3322-11'
    }
  ]
};

export const INITIAL_SETTINGS: BusinessSettings = {
  businessName: 'Bowls & Rolls Rheine',
  taxNumber: 'DE314892019',
  priceWarningThresholdPercent: 5.0,
  defaultStorageLocations: [
    'Kühlung',
    'Tiefkühlung',
    'Trockenlager',
    'Bar',
    'Küche',
    'Verpackungslager'
  ],
  defaultCategories: [
    'Gemüse & Obst',
    'Fisch & Fleisch',
    'Trockenware',
    'Verpackung',
    'Getränke',
    'Zubereitung / Rezeptur'
  ],
  defaultUnits: [
    'kg',
    'g',
    'Stück',
    'Liter',
    'ml',
    'Portion',
    'Packung',
    'Karton'
  ]
};

export const INITIAL_ITEMS: MasterItem[] = [
  {
    id: 'art-reis-01',
    name: 'Sushi-Reis Shinode',
    aliases: ['Reis', 'Sushireis', 'Reis roh'],
    itemType: 'rohware',
    baseUnit: 'kg',
    allowedUnits: ['kg', 'g', 'Sack (10kg)'],
    category: 'Trockenware',
    storageLocation: 'Trockenlager',
    supplier: 'Transgourmet Deutschland',
    currentStock: 25.0,
    lastPurchasePrice: 2.80,
    priceHistory: [
      { id: 'p-1', date: '2026-08-15', price: 2.75, source: 'Rechnung TG-81920', supplier: 'Transgourmet Deutschland' },
      { id: 'p-2', date: '2026-09-02', price: 2.80, source: 'Rechnung TG-89101', supplier: 'Transgourmet Deutschland' },
    ],
    origin: 'manuell',
    createdAt: '2026-08-01T08:00:00.000Z',
    updatedAt: '2026-09-02T10:30:00.000Z',
    status: 'aktiv',
  },
  {
    id: 'art-avocado-02',
    name: 'Avocado Hass (essreif)',
    aliases: ['Avocado', 'Hass Avocado', 'Avocados'],
    itemType: 'rohware',
    baseUnit: 'kg',
    allowedUnits: ['kg', 'Stück'],
    category: 'Gemüse & Obst',
    storageLocation: 'Kühlung',
    supplier: 'EDEKA Foodservice',
    currentStock: 8.5,
    lastPurchasePrice: 6.20,
    priceHistory: [
      { id: 'p-3', date: '2026-08-20', price: 6.10, source: 'Rechnung ED-44102', supplier: 'EDEKA Foodservice' },
      { id: 'p-4', date: '2026-09-10', price: 6.20, source: 'Rechnung ED-49021', supplier: 'EDEKA Foodservice' },
    ],
    origin: 'manuell',
    createdAt: '2026-08-01T08:00:00.000Z',
    updatedAt: '2026-09-10T09:15:00.000Z',
    status: 'aktiv',
  },
  {
    id: 'art-gurke-03',
    name: 'Salatgurken Kl. I',
    aliases: ['Gurke', 'Gurken', 'Salatgurke'],
    itemType: 'rohware',
    baseUnit: 'Stück',
    allowedUnits: ['Stück', 'Karton (12 Stk.)'],
    category: 'Gemüse & Obst',
    storageLocation: 'Kühlung',
    supplier: 'EDEKA Foodservice',
    currentStock: 18.0,
    lastPurchasePrice: 0.95,
    priceHistory: [
      { id: 'p-5', date: '2026-08-28', price: 0.89, source: 'Rechnung ED-47812', supplier: 'EDEKA Foodservice' },
      { id: 'p-6', date: '2026-09-12', price: 0.95, source: 'Rechnung ED-50119', supplier: 'EDEKA Foodservice' },
    ],
    origin: 'manuell',
    createdAt: '2026-08-01T08:00:00.000Z',
    updatedAt: '2026-09-12T11:00:00.000Z',
    status: 'aktiv',
  },
  {
    id: 'art-lachs-04',
    name: 'Lachsfilet Fresh Superior (Norwegen)',
    aliases: ['Lachs', 'Lachsfilet', 'Salmon'],
    itemType: 'rohware',
    baseUnit: 'kg',
    allowedUnits: ['kg', 'g', 'Portion'],
    category: 'Fisch & Fleisch',
    storageLocation: 'Kühlung',
    supplier: 'Transgourmet Deutschland',
    currentStock: 6.0,
    lastPurchasePrice: 22.50,
    priceHistory: [
      { id: 'p-7', date: '2026-08-25', price: 21.80, source: 'Rechnung TG-83110', supplier: 'Transgourmet Deutschland' },
      { id: 'p-8', date: '2026-09-15', price: 22.50, source: 'Rechnung TG-89912', supplier: 'Transgourmet Deutschland' },
    ],
    origin: 'manuell',
    createdAt: '2026-08-01T08:00:00.000Z',
    updatedAt: '2026-09-15T07:45:00.000Z',
    status: 'aktiv',
  },
  {
    id: 'art-bowl-05',
    name: 'Lachs Avocado Bowl (Signature)',
    aliases: ['Bowl', 'Lachs Bowl', 'Salmon Bowl'],
    itemType: 'rezeptur',
    baseUnit: 'Portion',
    allowedUnits: ['Portion'],
    category: 'Zubereitung / Rezeptur',
    storageLocation: 'Küche',
    currentStock: 0,
    lastPurchasePrice: 4.85, // Kalkulierter Wareneinsatz
    priceHistory: [
      { id: 'p-9', date: '2026-09-01', price: 4.85, source: 'Rezeptur-Kalkulation', supplier: 'Eigenproduktion' },
    ],
    origin: 'manuell',
    createdAt: '2026-08-05T12:00:00.000Z',
    updatedAt: '2026-09-01T14:00:00.000Z',
    status: 'aktiv',
    recipeIngredients: [
      { itemId: 'art-reis-01', itemName: 'Sushi-Reis Shinode', amount: 0.15, unit: 'kg' },
      { itemId: 'art-lachs-04', itemName: 'Lachsfilet Fresh Superior (Norwegen)', amount: 0.08, unit: 'kg' },
      { itemId: 'art-avocado-02', itemName: 'Avocado Hass (essreif)', amount: 0.05, unit: 'kg' },
      { itemId: 'art-gurke-03', itemName: 'Salatgurken Kl. I', amount: 0.25, unit: 'Stück' }, // 1/4 Gurke
      { itemId: 'art-verp-06', itemName: 'Bio Kraft Bowl-Schale 1000ml', amount: 1.0, unit: 'Stück' }
    ]
  },
  {
    id: 'art-verp-06',
    name: 'Bio Kraft Bowl-Schale 1000ml',
    aliases: ['Verpackung', 'Bowl Schale', 'Takeaway Schale', 'Box 1000ml'],
    itemType: 'verbrauchsmaterial',
    baseUnit: 'Stück',
    allowedUnits: ['Stück', 'Karton (300 Stk.)'],
    category: 'Verpackung',
    storageLocation: 'Verpackungslager',
    supplier: 'Metro Deutschland',
    currentStock: 150.0,
    lastPurchasePrice: 0.35,
    priceHistory: [
      { id: 'p-10', date: '2026-08-10', price: 0.35, source: 'Rechnung MET-1029', supplier: 'Metro Deutschland' },
    ],
    origin: 'manuell',
    createdAt: '2026-08-01T08:00:00.000Z',
    updatedAt: '2026-08-10T11:20:00.000Z',
    status: 'aktiv',
  },
  {
    id: 'art-getr-07',
    name: 'Fritz-Kola 0,33l Glas',
    aliases: ['Getränk', 'Fritz Kola', 'Kola', 'Cola'],
    itemType: 'handelsware',
    baseUnit: 'Stück',
    allowedUnits: ['Stück', 'Kasten (24 Stk.)'],
    category: 'Getränke',
    storageLocation: 'Bar',
    supplier: 'Transgourmet Deutschland',
    currentStock: 48.0,
    lastPurchasePrice: 1.10,
    priceHistory: [
      { id: 'p-11', date: '2026-08-15', price: 1.05, source: 'Rechnung TG-81920', supplier: 'Transgourmet Deutschland' },
      { id: 'p-12', date: '2026-09-02', price: 1.10, source: 'Rechnung TG-89101', supplier: 'Transgourmet Deutschland' },
    ],
    origin: 'manuell',
    createdAt: '2026-08-01T08:00:00.000Z',
    updatedAt: '2026-09-02T10:30:00.000Z',
    status: 'aktiv',
  }
];

export const INITIAL_BOOKINGS: StockBooking[] = [
  {
    id: 'book-init-01',
    itemId: 'art-reis-01',
    itemName: 'Sushi-Reis Shinode',
    amount: 25.0,
    unit: 'kg',
    bookingType: 'inventur',
    source: 'Eröffnungs-Inventur Q3/2026',
    timestamp: '2026-09-01T06:00:00.000Z',
    user: 'Jonas Berger (Küchenchef)',
    userRole: 'manager',
    status: 'verbucht',
    beforeStock: 0,
    afterStock: 25.0,
  },
  {
    id: 'book-init-02',
    itemId: 'art-avocado-02',
    itemName: 'Avocado Hass (essreif)',
    amount: 8.5,
    unit: 'kg',
    bookingType: 'inventur',
    source: 'Eröffnungs-Inventur Q3/2026',
    timestamp: '2026-09-01T06:00:00.000Z',
    user: 'Jonas Berger (Küchenchef)',
    userRole: 'manager',
    status: 'verbucht',
    beforeStock: 0,
    afterStock: 8.5,
  },
  {
    id: 'book-init-03',
    itemId: 'art-gurke-03',
    itemName: 'Salatgurken Kl. I',
    amount: 18.0,
    unit: 'Stück',
    bookingType: 'inventur',
    source: 'Eröffnungs-Inventur Q3/2026',
    timestamp: '2026-09-01T06:00:00.000Z',
    user: 'Jonas Berger (Küchenchef)',
    userRole: 'manager',
    status: 'verbucht',
    beforeStock: 0,
    afterStock: 18.0,
  },
  {
    id: 'book-init-04',
    itemId: 'art-lachs-04',
    itemName: 'Lachsfilet Fresh Superior (Norwegen)',
    amount: 6.0,
    unit: 'kg',
    bookingType: 'inventur',
    source: 'Eröffnungs-Inventur Q3/2026',
    timestamp: '2026-09-01T06:00:00.000Z',
    user: 'Jonas Berger (Küchenchef)',
    userRole: 'manager',
    status: 'verbucht',
    beforeStock: 0,
    afterStock: 6.0,
  },
  {
    id: 'book-init-05',
    itemId: 'art-verp-06',
    itemName: 'Bio Kraft Bowl-Schale 1000ml',
    amount: 150.0,
    unit: 'Stück',
    bookingType: 'inventur',
    source: 'Eröffnungs-Inventur Q3/2026',
    timestamp: '2026-09-01T06:00:00.000Z',
    user: 'Jonas Berger (Küchenchef)',
    userRole: 'manager',
    status: 'verbucht',
    beforeStock: 0,
    afterStock: 150.0,
  },
  {
    id: 'book-init-06',
    itemId: 'art-getr-07',
    itemName: 'Fritz-Kola 0,33l Glas',
    amount: 48.0,
    unit: 'Stück',
    bookingType: 'inventur',
    source: 'Eröffnungs-Inventur Q3/2026',
    timestamp: '2026-09-01T06:00:00.000Z',
    user: 'Jonas Berger (Küchenchef)',
    userRole: 'manager',
    status: 'verbucht',
    beforeStock: 0,
    afterStock: 48.0,
  }
];

export const INITIAL_CONVERSIONS: UnitConversionRule[] = [
  { id: 'c-1', fromUnit: 'kg', toUnit: 'g', factor: 1000, verified: true },
  { id: 'c-2', fromUnit: 'g', toUnit: 'kg', factor: 0.001, verified: true },
  { id: 'c-3', fromUnit: 'Liter', toUnit: 'ml', factor: 1000, verified: true },
  { id: 'c-4', fromUnit: 'ml', toUnit: 'Liter', factor: 0.001, verified: true },
  { id: 'c-5', itemId: 'art-gurke-03', fromUnit: 'Karton (12 Stk.)', toUnit: 'Stück', factor: 12, verified: true },
  { id: 'c-6', itemId: 'art-getr-07', fromUnit: 'Kasten (24 Stk.)', toUnit: 'Stück', factor: 24, verified: true },
];

export const INITIAL_FREE_QUOTAS: FreeQuotas = {
  stockSyncsRemaining: 3,
  invoiceReconcilesRemaining: 3,
  priceAlertsRemaining: 3,
  isPremiumActive: false,
  history: []
};

export const INITIAL_WASTE_RECORDS: WasteRecord[] = [
  {
    id: 'waste-demo-01',
    timestamp: '2026-09-18T14:30:00.000Z',
    wasteType: 'rohabfall',
    itemId: 'art-avocado-02',
    itemName: 'Avocado Hass (essreif)',
    amount: 0.5,
    unit: 'kg',
    reason: 'Überreif / Braune Druckstellen',
    operator: 'Sarah Weber (Schichtleitung)',
    stockBookingStatus: 'verbucht',
    notes: '2 Stück verdorben bei Schnittprüfung'
  }
];

export const INITIAL_INVENTORIES: InventorySession[] = [
  {
    id: 'inv-demo-completed',
    name: 'Monatsinventur August 2026',
    effectiveDate: '2026-08-31',
    status: 'abgeschlossen',
    storageLocations: ['Kühlung', 'Trockenlager', 'Bar', 'Verpackungslager'],
    categories: ['Gemüse & Obst', 'Fisch & Fleisch', 'Trockenware', 'Verpackung', 'Getränke'],
    createdAt: '2026-08-31T06:30:00.000Z',
    completedAt: '2026-08-31T18:45:00.000Z',
    completedBy: 'Timo Inhaber',
    notes: 'Verbindlich abgeschlossene Monatsabschluss-Zählung',
    items: [
      { itemId: 'art-reis-01', itemName: 'Sushi-Reis Shinode', category: 'Trockenware', storageLocation: 'Trockenlager', unit: 'kg', systemStock: 20.0, countedAmount: 25.0, isCounted: true, countedAt: '2026-08-31T10:00:00Z' },
      { itemId: 'art-avocado-02', itemName: 'Avocado Hass (essreif)', category: 'Gemüse & Obst', storageLocation: 'Kühlung', unit: 'kg', systemStock: 9.0, countedAmount: 8.5, isCounted: true, countedAt: '2026-08-31T10:15:00Z' },
      { itemId: 'art-gurke-03', itemName: 'Salatgurken Kl. I', category: 'Gemüse & Obst', storageLocation: 'Kühlung', unit: 'Stück', systemStock: 20.0, countedAmount: 18.0, isCounted: true, countedAt: '2026-08-31T10:20:00Z' },
      { itemId: 'art-lachs-04', itemName: 'Lachsfilet Fresh Superior (Norwegen)', category: 'Fisch & Fleisch', storageLocation: 'Kühlung', unit: 'kg', systemStock: 6.5, countedAmount: 6.0, isCounted: true, countedAt: '2026-08-31T10:30:00Z' },
      { itemId: 'art-verp-06', itemName: 'Bio Kraft Bowl-Schale 1000ml', category: 'Verpackung', storageLocation: 'Verpackungslager', unit: 'Stück', systemStock: 160.0, countedAmount: 150.0, isCounted: true, countedAt: '2026-08-31T11:00:00Z' },
      { itemId: 'art-getr-07', itemName: 'Fritz-Kola 0,33l Glas', category: 'Getränke', storageLocation: 'Bar', unit: 'Stück', systemStock: 48.0, countedAmount: 48.0, isCounted: true, countedAt: '2026-08-31T11:15:00Z' }
    ]
  }
];

export const INITIAL_DOCUMENTS: ScannedDocument[] = [
  {
    id: 'doc-demo-01',
    fileName: 'Lieferschein_EDEKA_50119.pdf',
    uploadDate: '2026-09-12T10:45:00.000Z',
    status: 'uebernommen',
    ocrMode: 'demo_extraction_fields',
    isLiveOcr: false,
    supplier: 'EDEKA Foodservice',
    recipient: 'Bowls & Rolls Rheine',
    documentType: 'Lieferschein',
    documentNumber: 'ED-50119',
    documentDate: '2026-09-12',
    totalNet: 45.10,
    totalGross: 48.26,
    reviewedBy: 'Jonas Berger (Küchenchef)',
    confirmedAt: '2026-09-12T11:00:00.000Z',
    items: [
      {
        id: 'li-1',
        rawName: 'Salatgurken Kl. I',
        matchedItemId: 'art-gurke-03',
        matchedItemName: 'Salatgurken Kl. I',
        amount: 20,
        unit: 'Stück',
        unitPrice: 0.95,
        totalPrice: 19.00,
        vatRate: 7,
        previousPrice: 0.89,
        priceDifferencePercent: 6.74,
        priceWarning: true,
      }
    ]
  }
];

export const INITIAL_HACCP_TEMPLATES: HaccpChecklistTemplate[] = [
  {
    id: 'haccp-tpl-tk',
    title: 'Tiefkühllager (Zelle) – Kerntemperatur',
    category: 'temperatur',
    frequency: 'fruehschicht',
    requiresTemperature: true,
    storageZoneId: 'zone-3',
    targetMinTemp: -22,
    targetMaxTemp: -18,
    targetRangeText: '-18°C bis -22°C',
    instruction: 'Anzeige und Innenraumfühler vor Öffnung prüfen. Bei > -16°C sofort Kälte-Klima Emsland informieren.',
    active: true,
  },
  {
    id: 'haccp-tpl-fisch',
    title: 'Kühlhaus 2 (Fisch & Proteine) – Temperatur',
    category: 'temperatur',
    frequency: 'fruehschicht',
    requiresTemperature: true,
    storageZoneId: 'zone-2',
    targetMinTemp: 0,
    targetMaxTemp: 2,
    targetRangeText: '0°C bis +2°C',
    instruction: 'Lachsfilet Fresh Superior & Garnelen: Lager- und Eisbett-Temperatur zwingend unter +2,0°C halten.',
    active: true,
  },
  {
    id: 'haccp-tpl-gemuese',
    title: 'Kühlhaus 1 (Gemüse, Obst & Saucen) – Temperatur',
    category: 'temperatur',
    frequency: 'fruehschicht',
    requiresTemperature: true,
    storageZoneId: 'zone-1',
    targetMinTemp: 4,
    targetMaxTemp: 6,
    targetRangeText: '+4°C bis +6°C',
    instruction: 'Kontrolle von Kühlhaus 1 sowie Sichtung der GN-Behälter auf Abdeckung und MHD-Etiketten.',
    active: true,
  },
  {
    id: 'haccp-tpl-theke',
    title: 'Thekenkühlung & Frontkühlvitrine – Nachmittagsprüfung',
    category: 'temperatur',
    frequency: 'spaetschicht',
    requiresTemperature: true,
    storageZoneId: 'zone-5',
    targetMinTemp: 4,
    targetMaxTemp: 7,
    targetRangeText: '+4°C bis +7°C',
    instruction: 'Vitrinentemperatur während des Hauptgeschäfts messen und Kondenswasser-Auffangschale kontrollieren.',
    active: true,
  },
  {
    id: 'haccp-tpl-wareneingang',
    title: 'Wareneingang & Fisch-Kerntemperaturkontrolle',
    category: 'wareneingang',
    frequency: 'fruehschicht',
    requiresTemperature: true,
    targetMinTemp: 0,
    targetMaxTemp: 2,
    targetRangeText: '≤ +2,0°C (Fisch / Frische)',
    instruction: 'Einstichthermometer vor und nach der Messung desinfizieren. Anlieferung auf geschlossene Kühlkette prüfen.',
    active: true,
  },
  {
    id: 'haccp-tpl-schneidebretter',
    title: 'Schneidebretter & Fischmesser Desinfektion',
    category: 'reinigung',
    frequency: 'taeglich',
    requiresTemperature: false,
    instruction: 'Farbcodierte Bretter (Blau = Fisch, Grün = Gemüse) heiß reinigen, desinfizieren und lufttrocknen.',
    active: true,
  },
  {
    id: 'haccp-tpl-hangiri',
    title: 'Hangiri, Reiskocher & Zubereitungsflächen',
    category: 'reinigung',
    frequency: 'spaetschicht',
    requiresTemperature: false,
    instruction: 'Nach Schichtende Reiskocher-Einsätze auswaschen, Holz-Hangiri nur mit heißem Wasser ohne Seife abbürsten und trocknen.',
    active: true,
  },
  {
    id: 'haccp-tpl-vitrine-reinigung',
    title: 'Thekenvitrine, GN-Schienen & Bodenabläufe',
    category: 'reinigung',
    frequency: 'spaetschicht',
    requiresTemperature: false,
    instruction: 'Glasscheiben, Dichtungen und Edelstahlschienen mit lebensmittelechtem Flächendesinfektionsmittel abwischen.',
    active: true,
  },
  {
    id: 'haccp-tpl-hygiene',
    title: 'Personalhygiene, Handwaschbecken & Seifenspender',
    category: 'hygiene',
    frequency: 'fruehschicht',
    requiresTemperature: false,
    instruction: 'Warmwasser, Einmalhandtücher, Desinfektionsmittel und saubere Arbeitskleidung vor Schichtbeginn prüfen.',
    active: true,
  },
];

const TODAY_ISO = new Date().toISOString().split('T')[0];

function buildHistoricalHaccpLogs(): HaccpLogEntry[] {
  const logs: HaccpLogEntry[] = [
    {
      id: 'haccp-log-01',
      date: TODAY_ISO,
      timestamp: `${TODAY_ISO}T08:35:00.000Z`,
      templateId: 'haccp-tpl-tk',
      title: 'Tiefkühllager (Zelle) – Kerntemperatur',
      category: 'temperatur',
      shift: 'Frühschicht',
      measuredTemp: -19.4,
      targetRangeText: '-18°C bis -22°C',
      status: 'konform',
      checkedBy: 'Sarah Weber (Schichtleitung)',
      checkedByRole: 'schichtleiter',
      verifiedBy: 'Jonas Berger (Küchenchef)',
      verifiedAt: `${TODAY_ISO}T09:05:00.000Z`,
    },
    {
      id: 'haccp-log-02',
      date: TODAY_ISO,
      timestamp: `${TODAY_ISO}T08:40:00.000Z`,
      templateId: 'haccp-tpl-fisch',
      title: 'Kühlhaus 2 (Fisch & Proteine) – Temperatur',
      category: 'temperatur',
      shift: 'Frühschicht',
      measuredTemp: 1.6,
      targetRangeText: '0°C bis +2°C',
      status: 'konform',
      checkedBy: 'Sarah Weber (Schichtleitung)',
      checkedByRole: 'schichtleiter',
    },
    {
      id: 'haccp-log-03',
      date: TODAY_ISO,
      timestamp: `${TODAY_ISO}T08:45:00.000Z`,
      templateId: 'haccp-tpl-hygiene',
      title: 'Personalhygiene, Handwaschbecken & Seifenspender',
      category: 'hygiene',
      shift: 'Frühschicht',
      status: 'konform',
      notes: 'Spender aufgefüllt, Arbeitskleidung komplett.',
      checkedBy: 'Lukas Meyer (Mitarbeitender)',
      checkedByRole: 'mitarbeiter',
    },
  ];

  // Generate 29 prior days of realistic temperature logs so the 30-day compliance chart is fully populated
  for (let daysAgo = 1; daysAgo <= 29; daysAgo++) {
    const d = new Date(Date.now() - daysAgo * 86400000);
    const dateStr = d.toISOString().split('T')[0];

    // Deterministic slight variations per day
    const wave = Math.sin(daysAgo * 0.7);
    const tkTemp = Math.round((-19.6 + wave * 0.9) * 10) / 10;
    const fischTemp =
      daysAgo === 15
        ? 2.6 // mild deviation resolved on day -15
        : Math.round((1.3 + Math.cos(daysAgo * 0.6) * 0.5) * 10) / 10;
    const gemueseTemp =
      daysAgo === 8
        ? 6.8 // mild deviation resolved on day -8
        : Math.round((4.9 + Math.sin(daysAgo * 0.5) * 0.7) * 10) / 10;
    const thekeTemp =
      daysAgo === 1 || daysAgo === 22
        ? 8.2 // deviation on yesterday and day -22
        : Math.round((5.4 + Math.cos(daysAgo * 0.8) * 0.9) * 10) / 10;

    logs.push(
      {
        id: `haccp-hist-tk-${daysAgo}`,
        date: dateStr,
        timestamp: `${dateStr}T08:30:00.000Z`,
        templateId: 'haccp-tpl-tk',
        title: 'Tiefkühllager (Zelle) – Kerntemperatur',
        category: 'temperatur',
        shift: 'Frühschicht',
        measuredTemp: tkTemp,
        targetRangeText: '-18°C bis -22°C',
        status: 'konform',
        checkedBy: daysAgo % 2 === 0 ? 'Sarah Weber (Schichtleitung)' : 'Jonas Berger (Küchenchef)',
        checkedByRole: daysAgo % 2 === 0 ? 'schichtleiter' : 'manager',
        verifiedBy: 'Timo Inhaber',
        verifiedAt: `${dateStr}T10:00:00.000Z`,
      },
      {
        id: `haccp-hist-fisch-${daysAgo}`,
        date: dateStr,
        timestamp: `${dateStr}T08:35:00.000Z`,
        templateId: 'haccp-tpl-fisch',
        title: 'Kühlhaus 2 (Fisch & Proteine) – Temperatur',
        category: 'temperatur',
        shift: 'Frühschicht',
        measuredTemp: fischTemp,
        targetRangeText: '0°C bis +2°C',
        status: fischTemp > 2 ? 'korrigiert' : 'konform',
        correctiveAction:
          fischTemp > 2
            ? 'Eisbett im Lachsbehälter erneuert; Kontrollmessung nach 15 Min: +1,4°C.'
            : undefined,
        checkedBy: 'Sarah Weber (Schichtleitung)',
        checkedByRole: 'schichtleiter',
        verifiedBy: 'Jonas Berger (Küchenchef)',
        verifiedAt: `${dateStr}T09:15:00.000Z`,
      },
      {
        id: `haccp-hist-gem-${daysAgo}`,
        date: dateStr,
        timestamp: `${dateStr}T08:40:00.000Z`,
        templateId: 'haccp-tpl-gemuese',
        title: 'Kühlhaus 1 (Gemüse, Obst & Saucen) – Temperatur',
        category: 'temperatur',
        shift: 'Frühschicht',
        measuredTemp: gemueseTemp,
        targetRangeText: '+4°C bis +6°C',
        status: gemueseTemp > 6 ? 'korrigiert' : 'konform',
        correctiveAction:
          gemueseTemp > 6
            ? 'Wareneingangstür geschlossen, Verdampfer geprüft; nach 30 Min: +5,1°C.'
            : undefined,
        checkedBy: 'Lukas Meyer (Mitarbeitender)',
        checkedByRole: 'mitarbeiter',
        verifiedBy: 'Sarah Weber (Schichtleitung)',
        verifiedAt: `${dateStr}T09:30:00.000Z`,
      },
      {
        id: `haccp-hist-theke-${daysAgo}`,
        date: dateStr,
        timestamp: `${dateStr}T15:20:00.000Z`,
        templateId: 'haccp-tpl-theke',
        title: 'Thekenkühlung & Frontkühlvitrine – Nachmittagsprüfung',
        category: 'temperatur',
        shift: 'Spätschicht',
        measuredTemp: thekeTemp,
        targetRangeText: '+4°C bis +7°C',
        status: thekeTemp > 7 ? 'korrigiert' : 'konform',
        correctiveAction:
          thekeTemp > 7
            ? 'Türdichtung gereinigt, Luftzirkulation freigeräumt; Nachmessung nach 20 Min: +5,4°C.'
            : undefined,
        checkedBy: 'Lukas Meyer (Mitarbeitender)',
        checkedByRole: 'mitarbeiter',
        verifiedBy: 'Sarah Weber (Schichtleitung)',
        verifiedAt: `${dateStr}T16:00:00.000Z`,
      }
    );

    if (daysAgo === 1) {
      logs.push({
        id: 'haccp-log-05',
        date: dateStr,
        timestamp: `${dateStr}T22:10:00.000Z`,
        templateId: 'haccp-tpl-hangiri',
        title: 'Hangiri, Reiskocher & Zubereitungsflächen',
        category: 'reinigung',
        shift: 'Spätschicht',
        status: 'konform',
        checkedBy: 'Sarah Weber (Schichtleitung)',
        checkedByRole: 'schichtleiter',
        verifiedBy: 'Timo Inhaber',
        verifiedAt: `${dateStr}T22:30:00.000Z`,
      });
    }
  }

  return logs;
}

export const INITIAL_HACCP_LOGS: HaccpLogEntry[] = buildHistoricalHaccpLogs();


