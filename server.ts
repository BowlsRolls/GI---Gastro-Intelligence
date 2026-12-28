// Must stay first: src/db/index.ts creates the pg pool at import time.
import "dotenv/config";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { requireAuth, AuthRequest } from "./src/middleware/auth.ts";
import { getOrCreateUser } from "./src/db/users.ts";
import {
  loadOrSeedWorkspace,
  resetWorkspaceToDemo,
  saveWorkspaceConfig,
  replaceMasterItems,
  replaceStockBookings,
  replaceInventories,
  replaceScannedDocuments,
  replaceHaccpTemplates,
  insertHaccpLog,
  updateHaccpLog,
} from "./src/db/repository.ts";

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Middleware for JSON bodies up to 10MB (for camera image base64)
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));

  // Health check endpoint
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      name: "GI ToolBox Backend",
      timestamp: new Date().toISOString(),
      hasGeminiApiKey: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY")
    });
  });

  // OCR Endpoint with Gemini 3.8 Flash or fallback
  app.post("/api/ocr", async (req, res) => {
    try {
      const { imageBase64, mimeType = "image/jpeg", fileName = "beleg.jpg" } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;

      const isValidKey = apiKey && apiKey !== "MY_GEMINI_API_KEY" && apiKey.trim().length > 5;

      if (!isValidKey || !imageBase64) {
        // Transparent fallback: Report no live OCR credentials, return editable demo structure
        return res.json({
          success: true,
          ocrMode: "demo_extraction_fields",
          isLiveOcr: false,
          message: isValidKey
            ? "Kein Bild übermittelt. Prüfmodus mit editierbaren Demo-Extraktionsfeldern aktiv."
            : "Kein Live-OCR-Key konfiguriert. Prüfmodus mit editierbaren Demo-Extraktionsfeldern aktiv.",
          extractedData: {
            lieferant: "Transgourmet Deutschland GmbH & Co. OHG",
            empfaenger: "Bowls & Rolls Rheine",
            belegTyp: "Rechnung",
            belegNummer: "TG-2026-" + Math.floor(10000 + Math.random() * 90000),
            belegDatum: new Date().toISOString().split("T")[0],
            faelligkeitsDatum: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
            gesamtNetto: 142.50,
            gesamtBrutto: 152.48,
            confidence: "Manuelle Überprüfung empfohlen (Demo-Extraktion)",
            positionen: [
              { artikelName: "Gurken", menge: 10, einheit: "Stück", einzelpreis: 1.15, gesamtpreis: 11.50, mwstSatz: 7 },
              { artikelName: "Avocado Hass", menge: 5, einheit: "kg", einzelpreis: 6.90, gesamtpreis: 34.50, mwstSatz: 7 },
              { artikelName: "Lachsfilet Fresh Premium", menge: 4, einheit: "kg", einzelpreis: 24.50, gesamtpreis: 98.00, mwstSatz: 7 },
              { artikelName: "Bio Ingwer Fresh", menge: 2, einheit: "kg", einzelpreis: 4.24, gesamtpreis: 8.48, mwstSatz: 7 }
            ]
          }
        });
      }

      // Live OCR with @google/genai
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({ apiKey });

      // Clean base64 data if needed
      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");

      const prompt = `Analysiere diesen Gastronomie-Beleg (Rechnung oder Lieferschein). 
Extrahiere die Belegdaten und Positionen exakt als reines JSON-Objekt ohne Markdown-Backticks:
{
  "lieferant": "Name des Lieferanten",
  "empfaenger": "Name des Empfängers oder Betriebs",
  "belegTyp": "Rechnung oder Lieferschein",
  "belegNummer": "Rechnungs- oder Lieferscheinnummer",
  "belegDatum": "YYYY-MM-DD",
  "faelligkeitsDatum": "YYYY-MM-DD oder leer",
  "gesamtNetto": 0.00,
  "gesamtBrutto": 0.00,
  "positionen": [
    {
      "artikelName": "Exakter Name der Position",
      "menge": 1.0,
      "einheit": "kg, g, Stück, Packung, Liter oder Karton",
      "einzelpreis": 0.00,
      "gesamtpreis": 0.00,
      "mwstSatz": 7 oder 19
    }
  ]
}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: mimeType || "image/jpeg",
                  data: cleanBase64,
                },
              },
            ],
          },
        ],
      });

      const responseText = response.text || "";
      // Extract json from response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("Konnte kein valides JSON aus der OCR-Antwort parsen");
      }

      const parsedData = JSON.parse(jsonMatch[0]);

      return res.json({
        success: true,
        ocrMode: "gemini_live_ocr",
        isLiveOcr: true,
        extractedData: parsedData,
        message: "Belegdaten erfolgreich mit Gemini Live-OCR extrahiert.",
      });
    } catch (err: any) {
      console.error("OCR extraction error:", err);
      return res.json({
        success: true,
        ocrMode: "demo_extraction_fallback",
        isLiveOcr: false,
        error: err?.message,
        message: "Live-OCR konnte nicht abgeschlossen werden. Prüfmodus mit editierbaren Demo-Feldern aktiviert.",
        extractedData: {
          lieferant: "EDEKA Foodservice Stiftung & Co. KG",
          empfaenger: "Bowls & Rolls Rheine",
          belegTyp: "Lieferschein",
          belegNummer: "EDK-88219",
          belegDatum: new Date().toISOString().split("T")[0],
          faelligkeitsDatum: "",
          gesamtNetto: 89.20,
          gesamtBrutto: 95.44,
          confidence: "Prüfung erforderlich (Fallback)",
          positionen: [
            { artikelName: "Sushi Reis Shinode", menge: 10, einheit: "kg", einzelpreis: 2.89, gesamtpreis: 28.90, mwstSatz: 7 },
            { artikelName: "Salatgurken Kl. I", menge: 15, einheit: "Stück", einzelpreis: 0.95, gesamtpreis: 14.25, mwstSatz: 7 },
            { artikelName: "Bio Salatbox 1000ml Kraft", menge: 100, einheit: "Stück", einzelpreis: 0.32, gesamtpreis: 32.00, mwstSatz: 19 }
          ]
        }
      });
    }
  });

  // Global & In-App Gastro Chatbot Endpoint
  app.post("/api/chat", async (req, res) => {
    try {
      const { message, history = [], systemContext = {} } = req.body;

      if (!message || typeof message !== "string") {
        return res.status(400).json({ error: "Nachricht ist erforderlich" });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      const isValidKey = apiKey && apiKey !== "MY_GEMINI_API_KEY" && apiKey.trim().length > 5;

      const businessName = systemContext.businessName || "Bowls & Rolls Rheine";
      const items = systemContext.items || [];
      const businessProfile = systemContext.businessProfile || {};
      const specialRules = businessProfile.specialRules || [];
      const storageZones = businessProfile.storageZones || [];
      const suppliers = businessProfile.suppliers || [];
      const haccpSummary = systemContext.haccpSummary || null;

      // Format context for LLM
      const contextSummary = `
Betrieb: ${businessName} (${businessProfile.city || "Rheine"})
Inhaber: ${businessProfile.ownerName || "Timo Inhaber"}
Öffnungszeiten: ${businessProfile.openingHours || "Mo-Sa 11:30-21:30, So 12:00-21:00"}
Schichtzeiten: Frühschicht (${businessProfile.shiftHours?.earlyShift || "08:30-15:00"}), Spätschicht (${businessProfile.shiftHours?.lateShift || "15:00-22:30"})

Hinterlegte Lieferanten:
${suppliers.map((s: any) => `- ${s.name} (Kunden-Nr: ${s.customerNumber}, Liefert: ${s.deliveryDays} ${s.deliveryTimeWindow})`).join("\n")}

Lagerzonen & Solltemperaturen:
${storageZones.map((z: any) => `- ${z.name}: ${z.targetTemp} (${z.description})`).join("\n")}

Betriebliche Eigenheiten, HACCP & Sonderregeln:
${specialRules.map((r: any) => `- [${r.category}] ${r.title}: ${r.description}`).join("\n")}

${haccpSummary ? `Aktuelle HACCP-Checkliste (${haccpSummary.date}):
- Abgeschlossene Prüfpunkte heute: ${haccpSummary.completedToday} von ${haccpSummary.totalActiveChecks}
- Offene Abweichungen gesamt: ${haccpSummary.openDeviations}
- Jüngste Protokolle:
${(haccpSummary.recentLogs || []).map((l: any) => `  * ${l.date}: ${l.title} (${typeof l.measuredTemp === 'number' ? l.measuredTemp + ' °C, ' : ''}${l.status}, Prüfer: ${l.checkedBy})`).join("\n")}` : ""}

Aktueller Artikelstamm & Bestände (${items.length} Artikel):
${items.map((i: any) => `- ${i.name}: ${i.currentStock} ${i.baseUnit} auf Lager (Ort: ${i.storageLocation}, EK: ${i.lastPurchasePrice ? i.lastPurchasePrice + '€' : 'unbekannt'}, Art: ${i.itemType})`).join("\n")}
`;

      if (isValidKey) {
        const { GoogleGenAI } = await import("@google/genai");
        const ai = new GoogleGenAI({ apiKey });

        const systemInstruction = `Du bist der offizielle, hochkompetente Gastro-Copilot und System-Assistent der "GI ToolBox" für den Gastronomiebetrieb "${businessName}".
Deine Aufgaben:
1. Fragen zum System beantworten: Inventur-Ablauf, TYW (Track Your Waste: Rohabfall vs. Fertigabfall/Rezepturen), Beleg-Scan (Prüfmaske, Preiswarnungen), Bestandskonto, Rollen & Rechte.
2. Konkrete Betriebsdaten abrufen: Aktuelle Bestände, Artikelpreise, Lagerorte, Lieferanten-Lieferfenster, Schichten und Notfallkontakte.
3. Betriebliche Sonderregeln & Eigenheiten beachten: Nutze die hinterlegten Sonderregeln (z.B. Fischkerntemperatur < +2°C bei Wareneingang, Avocadoprüfung morgens um 08:45 Uhr, Sushireis maximal 4h Standzeit, Gemüseabschnitte für Suppen nicht als Bruch buchen).
4. Globaler Ansprechpartner für Gastronomie: Beantworte auch allgemeine Fachfragen souverän (HACCP-Vorschriften, Allergenkennzeichnung, Deklarationspflichten, Schichtplanung, Wareneinsatz-Kalkulation, Lebensmittelhygiene-Verordnung LMHV).
Antworte stets professionell, freundlich, präzise und praxisnah auf Deutsch. Halte Antworten klar strukturiert.`;

        // Format previous conversation for generateContent
        const contents = [
          ...history.map((h: any) => ({
            role: h.sender === "assistant" ? "model" : "user",
            parts: [{ text: h.text }]
          })),
          {
            role: "user",
            parts: [{ text: `Kontext des Betriebs:\n${contextSummary}\n\nBenutzerfrage: ${message}` }]
          }
        ];

        const response = await ai.models.generateContent({
          model: "gemini-3.8-flash",
          contents,
          config: {
            systemInstruction
          }
        });

        return res.json({
          success: true,
          reply: response.text,
          isLiveAi: true,
          model: "gemini-3.8-flash"
        });
      }

      // Context-aware Local Knowledge Fallback (when no GEMINI_API_KEY is configured)
      const q = message.toLowerCase();
      let reply = "";

      if (q.includes("reis") || q.includes("sushireis")) {
        const rice = items.find((i: any) => i.name.toLowerCase().includes("reis"));
        reply = `🍚 **Sushireis bei Bowls & Rolls Rheine:**\n\n` +
          `• **Aktueller Lagerbestand:** ${rice ? `${rice.currentStock} ${rice.baseUnit}` : "Ca. 45 kg"} (Lagerort: Trockenlager Regal A)\n` +
          `• **Letzter Einkaufspreis:** ${rice?.lastPurchasePrice ? `${rice.lastPurchasePrice} € / ${rice.baseUnit}` : "2,80 € / kg"} über Transgourmet\n` +
          `• **Betriebliche Sonderregel:** Gekochter und gesäuerter Sushireis darf im Hangiri maximal 4 Stunden abgedeckt bei Raumtemperatur verarbeitet werden. Abends nicht verbrauchte Mengen werden im TYW als Verderb gewogen.`;
      } else if (q.includes("lachs") || q.includes("fisch") || q.includes("kerntemperatur")) {
        const salmon = items.find((i: any) => i.name.toLowerCase().includes("lachs"));
        reply = `🐟 **Lachs & Fischannahme (HACCP-Vorgabe):**\n\n` +
          `• **Aktueller Bestand:** ${salmon ? `${salmon.currentStock} ${salmon.baseUnit}` : "12 kg"} im Kühlhaus 2 (Fischkühlung: 0°C bis +2°C)\n` +
          `• **Einkaufspreis:** ${salmon?.lastPurchasePrice ? `${salmon.lastPurchasePrice} € / ${salmon.baseUnit}` : "22,50 € / kg"} (Transgourmet, Mo & Do 07:00–09:00)\n` +
          `• **Prüfpflicht bei Wareneingang:** Frischer Lachs muss sofort per Einstichthermometer auf Kerntemperatur (< +2,0°C) geprüft und im Wareneingangsbuch abgezeichnet werden!`;
      } else if (q.includes("avocado") || q.includes("reife")) {
        const avo = items.find((i: any) => i.name.toLowerCase().includes("avocado"));
        reply = `🥑 **Avocados & Reifestufen-Management:**\n\n` +
          `• **Aktueller Bestand:** ${avo ? `${avo.currentStock} ${avo.baseUnit}` : "18 kg"}\n` +
          `• **Interne Routine:** Morgens um 08:45 Uhr Reifegradprüfung: Weiche Avocados sofort in die Tageskühlung (GN-Behälter). Feste Ware verbleibt im Reifelager bei 15°C. Unbrauchbare/braune Früchte werden direkt im TYW-Querformat als Rohabfall verbucht.`;
      } else if (q.includes("lieferant") || q.includes("transgourmet") || q.includes("edeka") || q.includes("metro")) {
        reply = `🚚 **Hinterlegte Lieferanten für Bowls & Rolls Rheine:**\n\n` +
          `1. **Transgourmet** (Kunden-Nr: TG-884192): Mo & Do 07:00–09:00 Uhr (Fisch, Reis, Asiatika)\n` +
          `2. **EDEKA Foodservice** (Kunden-Nr: ED-49102): Di & Fr 06:30–08:30 Uhr (Gemüse, Kräuter, Molkereiprodukte)\n` +
          `3. **Metro Deutschland** (Kunden-Nr: MET-19283): Vor-Ort-Kauf nach Bedarf (Kraft-Bowlschalen 1000ml, Stäbchen, Servietten)`;
      } else if (q.includes("inventur") || q.includes("zählen") || q.includes("stichtag")) {
        reply = `📋 **Inventur-Generator Leitfaden:**\n\n` +
          `1. **Vorbereitung:** Zählliste nach Lagerort generieren (Kühlhaus, Trockenlager, Bar).\n` +
          `2. **Zählung:** Mitarbeitende erfassen Ist-Bestände per Schnelleingabe (Pakete x Faktor + Einheiten).\n` +
          `3. **Soll-Ist-Abgleich:** Das System hebt Abweichungen über dem Schwellenwert farblich hervor.\n` +
          `4. **Abschluss:** Nur Schichtleitung/Inhaber dürfen den Stichtag verbindlich abschließen. Dadurch wird automatisch das audit-sichere Bestandskonto korrigiert.`;
      } else if (q.includes("tyw") || q.includes("abfall") || q.includes("verderb") || q.includes("bruch")) {
        reply = `🗑️ **TYW (Track Your Waste) Fachlogik:**\n\n` +
          `• **Rohabfall:** Betrifft einzelne Zutaten (z. B. Gurken, Lachs, Reis). Erzeugt sofort eine Abgangsbuchung im Bestandskonto!\n` +
          `• **Fertigabfall:** Betrifft ganze Gerichte (z. B. nicht verkaufte Bowls). Ist eine Rezeptur freigegeben, werden die Zutaten anteilig ausgebucht. Fehlt die Rezeptur, bleibt der Vorgang als 'ausstehend' markiert.\n` +
          `• **Querformat-Blitzmodus:** Drehen Sie das Smartphone für die 3-Sekunden-Schnellerfassung mit nur 3 Klicks!`;
      } else if (q.includes("beleg") || q.includes("scan") || q.includes("rechnung") || q.includes("ocr")) {
        reply = `🧾 **Scan-Tool für Rechnungen & Lieferscheine:**\n\n` +
          `• Beleg abfotografieren oder PDF/Bild hochladen.\n` +
          `• Positionen, Preise und Lieferantendaten in der Prüfmaske kontrollieren.\n` +
          `• **Preisalarm:** Steigt ein Einzelpreis um mehr als den eingestellten Schwellenwert (z.B. +5%), warnt das System visuell.\n` +
          `• Erst nach Klick auf **'In Bestand übernehmen'** werden Bestände und neue Einkaufspreise fest im System gebucht.`;
      } else if (q.includes("allergen") || q.includes("haccp") || q.includes("hygiene") || q.includes("temperatur") || q.includes("reinigung") || q.includes("checkliste")) {
        const statusLine = haccpSummary
          ? `• **Heutiger Status (${haccpSummary.date}):** ${haccpSummary.completedToday} von ${haccpSummary.totalActiveChecks} Prüfpunkten dokumentiert (${haccpSummary.openDeviations} offene Abweichungen).\n`
          : "";
        reply = `🛡️ **HACCP-Checkliste & Allergen-Management:**\n\n` +
          statusLine +
          `• **14 Hauptallergene:** Bei Bowls & Rolls besonders relevant: Sesam (N), Soja (F), Fisch (D), Krebstiere (B, Garnelen), Gluten (A, Weizen z.B. in Sojasauce) und Senf (M, Dressings).\n` +
          `• **Solltemperaturen:**\n` +
          `  - Fischkühlung (Kühlhaus 2): 0°C bis +2°C\n` +
          `  - Gemüsekühlung (Kühlhaus 1): +4°C bis +6°C\n` +
          `  - Tiefkühllager (Zelle): -18°C bis -22°C\n` +
          `  - Thekenkühlung: +4°C bis +7°C`;
      } else {
        reply = `Hallo! Ich bin Ihr **GI Gastro-Copilot** für Bowls & Rolls Rheine.\n\n` +
          `Ich kenne alle ${items.length} hinterlegten Artikel, aktuelle Lagerbestände, Lieferanten (Transgourmet, EDEKA, Metro), HACCP-Richtlinien und Ihre betrieblichen Sonderregeln.\n\n` +
          `**Beliebte Fragen:**\n` +
          `• *"Wie viel Reis und Lachs haben wir auf Lager?"*\n` +
          `• *"Welche HACCP-Regel gilt bei der Fischannahme?"*\n` +
          `• *"Wann liefert Transgourmet diese Woche?"*\n` +
          `• *"Wie funktioniert die Roh- vs. Fertigabfall-Buchung im TYW?"*\n` +
          `• *"Welche Allergene enthält unsere Poke-Sauce?"*`;
      }

      return res.json({
        success: true,
        reply,
        isLiveAi: false,
        model: "offline-knowledge-engine"
      });
    } catch (err: any) {
      console.error("Chat error:", err);
      return res.status(500).json({ error: "Fehler bei der Anfrage an den Chatbot", details: err?.message });
    }
  });

  // Helper to resolve PostgreSQL user from verified Firebase ID token
  const resolveDbUser = async (req: AuthRequest) => {
    if (!req.user) {
      throw new Error("Unauthorized");
    }
    return getOrCreateUser(
      req.user.uid,
      req.user.email || `${req.user.uid}@users.local`,
      req.user.name
    );
  };

  // Load or seed complete user workspace from Cloud SQL PostgreSQL
  app.get("/api/workspace", requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      const snapshot = await loadOrSeedWorkspace(dbUser.id);
      return res.json(snapshot);
    } catch (error: any) {
      console.error("Failed to load workspace:", error);
      return res.status(500).json({ error: "Fehler beim Laden der Betriebsdaten." });
    }
  });

  // Reset workspace to demo data in Cloud SQL
  app.post("/api/workspace/reset", requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      const snapshot = await resetWorkspaceToDemo(dbUser.id);
      return res.json(snapshot);
    } catch (error: any) {
      console.error("Failed to reset workspace:", error);
      return res.status(500).json({ error: "Fehler beim Zurücksetzen der Betriebsdaten." });
    }
  });

  // Save workspace config (profiles, businessProfile, settings, freeQuotas)
  app.put("/api/workspace/config", requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await saveWorkspaceConfig(dbUser.id, req.body);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Failed to save workspace config:", error);
      return res.status(500).json({ error: "Fehler beim Speichern der Konfiguration." });
    }
  });

  app.put("/api/workspace/items", requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await replaceMasterItems(dbUser.id, Array.isArray(req.body.items) ? req.body.items : []);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Failed to save items:", error);
      return res.status(500).json({ error: "Fehler beim Speichern des Artikelstamms." });
    }
  });

  app.put("/api/workspace/bookings", requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await replaceStockBookings(dbUser.id, Array.isArray(req.body.bookings) ? req.body.bookings : []);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Failed to save bookings:", error);
      return res.status(500).json({ error: "Fehler beim Speichern der Buchungen." });
    }
  });

  app.put("/api/workspace/inventories", requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await replaceInventories(dbUser.id, Array.isArray(req.body.inventories) ? req.body.inventories : []);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Failed to save inventories:", error);
      return res.status(500).json({ error: "Fehler beim Speichern der Inventuren." });
    }
  });

  // --- ERP-Hirn (TYW): schmale Whitelist-Leitung, der X-API-Key bleibt auf dem Server ---
  const erpFetch = async (res: express.Response, pathAndQuery: string, init: RequestInit = {}, transform?: (data: any) => any) => {
    const base = process.env.ERP_BASE_URL;
    const key = process.env.ERP_API_KEY;
    if (!base || !key) {
      return res.status(503).json({ error: "ERP-Hirn nicht konfiguriert (ERP_BASE_URL / ERP_API_KEY fehlen)." });
    }
    try {
      const r = await fetch(`${base.replace(/\/$/, "")}/api/v1${pathAndQuery}`, {
        ...init,
        headers: { "X-API-Key": key, "Content-Type": "application/json", ...((init.headers as Record<string, string>) || {}) },
        signal: AbortSignal.timeout(10000),
      });
      const text = await r.text();
      if (transform && r.ok) return res.status(r.status).json(transform(JSON.parse(text)));
      return res.status(r.status).type("application/json").send(text || "{}");
    } catch (error: any) {
      console.error("ERP-Hirn nicht erreichbar:", error?.message);
      return res.status(503).json({ error: "ERP-Hirn nicht erreichbar." });
    }
  };
  const pickQuery = (q: any, keys: string[]) =>
    new URLSearchParams(Object.fromEntries(keys.filter((k) => typeof q[k] === "string").map((k) => [k, q[k]]))).toString();

  // ERP_ALLOWED="a@x.de:RHE1|RHE2,b@y.de:RHE1". Ohne Eintrag kein ERP-Zugriff (fail-closed).
  // Nur verifizierte E-Mails zählen, sonst könnte jemand eine fremde Adresse unbestätigt registrieren.
  const erpLocations = (req: AuthRequest): string[] => {
    const email = req.user?.email_verified ? req.user.email?.toLowerCase() : undefined;
    if (!email) return [];
    for (const entry of (process.env.ERP_ALLOWED || "").split(",")) {
      const [mail, locs = ""] = entry.split(":");
      if (mail.trim().toLowerCase() === email) return locs.split("|").map((l) => l.trim()).filter(Boolean);
    }
    return [];
  };
  const requireErp = (req: AuthRequest, res: express.Response, next: express.NextFunction) =>
    erpLocations(req).length ? next() : res.status(403).json({ error: "Kein Zugriff auf das ERP-Hirn für dieses Konto." });
  const locationAllowed = (req: AuthRequest, loc: unknown) => typeof loc === "string" && erpLocations(req).includes(loc);
  const forbiddenLocation = (res: express.Response) => res.status(403).json({ error: "Standort nicht freigegeben." });

  // Die Standortliste wird auf die freigegebenen Standorte gekürzt, die UI zeigt also nur diese an
  app.get("/api/erp/catalog", requireAuth, requireErp, (req: AuthRequest, res) =>
    erpFetch(res, "/catalog", {}, (cat) => ({ ...cat, locations: (cat.locations || []).filter((l: any) => locationAllowed(req, l.code)) })));
  app.get("/api/erp/articles", requireAuth, requireErp, (req, res) =>
    erpFetch(res, `/articles?${pickQuery(req.query, ["search", "kind", "limit"])}`));
  app.get("/api/erp/waste", requireAuth, requireErp, (req: AuthRequest, res) => {
    if (!locationAllowed(req, req.query.location)) return forbiddenLocation(res);
    return erpFetch(res, `/waste?${pickQuery(req.query, ["location", "report_type", "since", "limit"])}`);
  });
  app.post("/api/erp/waste", requireAuth, requireErp, (req: AuthRequest, res) => {
    const b = req.body || {};
    if (!locationAllowed(req, b.location)) return forbiddenLocation(res);
    // reported_by kommt vom angemeldeten Nutzer, nie vom Client
    const body = {
      location: b.location, article_id: b.article_id, qty: b.qty, unit: b.unit,
      report_type: b.report_type, reason_code: b.reason_code || null, note: b.note || null,
      reported_by: req.user?.name || req.user?.email || req.user?.uid,
    };
    const idem = req.header("Idempotency-Key");
    return erpFetch(res, "/waste", {
      method: "POST", body: JSON.stringify(body), headers: idem ? { "Idempotency-Key": idem } : {},
    });
  });

  // --- Wareneingang mit Scanner ---
  // Hier bucht immer eine Person: Sie meldet sich mit Name und Passwort am Hirn an. Ihr Token kommt je Anfrage im
  // Kopf X-Hirn-Person mit und gilt nur zusammen mit ERP_APP_API_KEY (im Hirn: APP_API_KEYS). Rechte prüft das Hirn.
  const personFetch = async (req: AuthRequest, res: express.Response, path: string, init: RequestInit = {}) => {
    const base = process.env.ERP_BASE_URL?.replace(/\/$/, "");
    const key = process.env.ERP_APP_API_KEY;
    if (!base || !key) {
      res.status(503).json({ error: "Der Scanner ist noch nicht eingerichtet (ERP_APP_API_KEY fehlt)." });
      return null;
    }
    const headers: Record<string, string> = { "X-API-Key": key };
    const token = req.header("X-Hirn-Person");
    const idem = req.header("Idempotency-Key");
    if (token) headers["X-User-Token"] = token;
    if (idem) headers["Idempotency-Key"] = idem;
    if (typeof init.body === "string") headers["Content-Type"] = "application/json";
    try {
      return await fetch(`${base}/api/v1${path}`, { ...init, headers, signal: init.signal || AbortSignal.timeout(20000) });
    } catch (error: any) {
      console.error("ERP-Hirn nicht erreichbar:", error?.message);
      res.status(error?.name === "TimeoutError" ? 504 : 503).json({ error: error?.name === "TimeoutError"
        ? "Das Hirn braucht zu lange. Der Beleg ist vermutlich gesichert, bitte die Seite neu laden."
        : "ERP-Hirn nicht erreichbar." });
      return null;
    }
  };
  const personSend = async (req: AuthRequest, res: express.Response, path: string, init: RequestInit = {}) => {
    const r = await personFetch(req, res, path, init);
    if (!r) return;
    const text = await r.text();
    // 401 vom Hirn heißt: Person neu anmelden, nicht das Google-Konto. Eigener Code, damit die Seite das unterscheidet.
    if (r.status === 401) return res.status(401).json({ code: "person_login", error: path === "/auth/login" ? JSON.parse(text).detail : "Bitte neu anmelden." });
    if (r.status === 204) return res.json({});
    return res.status(r.status).type("application/json").send(text || "{}");
  };
  const json = (method: string, body: unknown = {}): RequestInit => ({ method, body: JSON.stringify(body) });
  const queryLocation = (req: AuthRequest, res: express.Response, next: express.NextFunction) =>
    locationAllowed(req, req.query.location) ? next() : forbiddenLocation(res);
  // Einzelne Belege: erst nachsehen, zu welchem Standort sie gehören
  const ownLocation = (kind: "goods-receipts" | "scans") => async (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
    const r = await personFetch(req, res, `/${kind}/${req.params.id}`);
    if (!r) return;
    if (r.status === 401) return res.status(401).json({ code: "person_login", error: "Bitte neu anmelden." });
    if (!r.ok) return res.status(r.status).type("application/json").send(await r.text());
    return locationAllowed(req, (await r.json()).location) ? next() : forbiddenLocation(res);
  };
  const erp = [requireAuth, requireErp];
  const gr = "/api/erp/goods-receipts";
  const sc = "/api/erp/scans";

  app.post("/api/erp/person/login", ...erp, (req: AuthRequest, res: express.Response) =>
    personSend(req, res, "/auth/login", json("POST", pickBody(req.body, ["name", "password"]))));
  app.post("/api/erp/person/logout", ...erp, (req: AuthRequest, res: express.Response) => personSend(req, res, "/auth/logout", json("POST")));
  app.get("/api/erp/suppliers", ...erp, (req: AuthRequest, res: express.Response) => personSend(req, res, "/suppliers"));

  app.get(gr, ...erp, queryLocation, (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/goods-receipts?${pickQuery(req.query, ["location", "status", "limit"])}`));
  app.get(`${gr}/:id(\\d+)`, ...erp, ownLocation("goods-receipts"), (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/goods-receipts/${req.params.id}`));
  app.patch(`${gr}/:id(\\d+)`, ...erp, ownLocation("goods-receipts"), (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/goods-receipts/${req.params.id}`,
      json("PATCH", pickBody(req.body, ["delivery_note_number", "delivery_date", "confirm_not_duplicate"]))));
  app.post(`${gr}/:id(\\d+)/lines`, ...erp, ownLocation("goods-receipts"), (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/goods-receipts/${req.params.id}/lines`, json("POST", pickBody(req.body, ["article_id", "qty", "unit"]))));
  app.patch(`${gr}/:id(\\d+)/lines/:line(\\d+)`, ...erp, ownLocation("goods-receipts"), (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/goods-receipts/${req.params.id}/lines/${req.params.line}`,
      json("PATCH", pickBody(req.body, ["action", "qty", "article_id", "base_qty_per_unit", "line_type", "manual_unit_value"]))));
  app.get(`${gr}/:id(\\d+)/lines/:line(\\d+)/candidates`, ...erp, ownLocation("goods-receipts"), (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/goods-receipts/${req.params.id}/lines/${req.params.line}/candidates?${pickQuery(req.query, ["article_id"])}`));
  app.post(`${gr}/:id(\\d+)/post`, ...erp, ownLocation("goods-receipts"), (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/goods-receipts/${req.params.id}/post`,
      json("POST", pickBody(req.body, ["counted_in_inventory", "correction_qty", "confirm_not_booked"]))));
  app.post(`${gr}/:id(\\d+)/cancel`, ...erp, ownLocation("goods-receipts"), (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/goods-receipts/${req.params.id}/cancel`, json("POST", pickBody(req.body, ["reason"]))));

  app.get(sc, ...erp, queryLocation, (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/scans?${pickQuery(req.query, ["location", "open_only", "filed_only", "kind", "q", "limit"])}`));
  // Der Standort steht in der Adresse, damit er hier geprüft wird, und wird dann ins Formular geschrieben
  app.post(sc, ...erp, queryLocation, express.raw({ type: "multipart/form-data", limit: "21mb" }), async (req: AuthRequest, res: express.Response) => {
    let form: FormData;
    try {
      const sent = await new Response(req.body as any, { headers: { "Content-Type": req.header("Content-Type") || "" } }).formData();
      form = new FormData();
      for (const f of sent.getAll("files")) form.append("files", f as any);
      form.set("location", String(req.query.location));
    } catch {
      return res.status(400).json({ error: "Bitte ein Foto oder ein PDF auswählen." });
    }
    return personSend(req, res, "/scans", { method: "POST", body: form, signal: AbortSignal.timeout(280000) });
  });
  app.post(`${sc}/:id(\\d+)/read`, ...erp, ownLocation("scans"), (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/scans/${req.params.id}/read`, { ...json("POST"), signal: AbortSignal.timeout(280000) }));
  app.post(`${sc}/:id(\\d+)/receipt`, ...erp, ownLocation("scans"), (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/scans/${req.params.id}/receipt`, json("POST",
      pickBody(req.body, ["supplier_id", "delivery_note_number", "delivery_date", "confirm_not_duplicate", "as_delivery_note"]))));
  app.post(`${sc}/:id(\\d+)/discard`, ...erp, ownLocation("scans"), (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/scans/${req.params.id}/discard`, json("POST")));
  app.get(`${sc}/:id(\\d+)/file`, ...erp, ownLocation("scans"), async (req: AuthRequest, res: express.Response) => {
    const r = await personFetch(req, res, `/scans/${req.params.id}/file`);
    if (!r) return;
    if (!r.ok) return res.status(r.status).type("application/json").send(await r.text());
    return res.type("application/pdf").send(Buffer.from(await r.arrayBuffer()));
  });
  // Post: ablegen und weiterleiten. Dass das nur Inhaber dürfen, prüft das Hirn
  app.get(`${sc}/meta/kinds`, ...erp, (req: AuthRequest, res: express.Response) => personSend(req, res, "/scans/meta/kinds"));
  app.get(`${sc}/:id(\\d+)/filing`, ...erp, ownLocation("scans"), (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/scans/${req.params.id}/filing`));
  app.post(`${sc}/:id(\\d+)/filing`, ...erp, ownLocation("scans"), (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/scans/${req.params.id}/filing`, json("POST", pickBody(req.body, ["document_kind", "sender", "document_date",
      "for_business", "title", "number", "amount_gross", "due_date", "payment", "confirm_not_duplicate"]))));
  app.post(`${sc}/:id(\\d+)/mails`, ...erp, ownLocation("scans"), (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/scans/${req.params.id}/mails`, json("POST", pickBody(req.body, ["recipient_id", "reason"]))));
  app.get("/api/erp/scan-recipients", ...erp, (req: AuthRequest, res: express.Response) => personSend(req, res, "/scan-recipients"));
  app.post("/api/erp/scan-recipients", ...erp, (req: AuthRequest, res: express.Response) =>
    personSend(req, res, "/scan-recipients", json("POST", pickBody(req.body, ["name", "email"]))));
  app.delete("/api/erp/scan-recipients/:id(\\d+)", ...erp, (req: AuthRequest, res: express.Response) =>
    personSend(req, res, `/scan-recipients/${req.params.id}`, { method: "DELETE" }));
  // Zu große Fotos meldet express als Fehler; daraus wird ein verständlicher Satz
  app.use(sc, (err: any, _req: express.Request, res: express.Response, next: express.NextFunction) =>
    err?.type === "entity.too.large" ? res.status(413).json({ error: "Die Fotos sind zusammen zu groß. Bitte weniger Seiten auf einmal." }) : next(err));

  // --- Artikelpflege im ERP-Hirn ---
  // Artikel gelten für alle Standorte. Ändern darf deshalb nur, wer zusätzlich in ERP_ARTICLE_EDITORS steht
  // (E-Mails mit Komma). Leer = niemand, lesen geht weiter.
  const canEditArticles = (req: AuthRequest) => {
    const email = req.user?.email_verified ? req.user.email?.toLowerCase() : undefined;
    return !!email && (process.env.ERP_ARTICLE_EDITORS || "").split(",").some((e) => e.trim().toLowerCase() === email);
  };
  const requireEditor = (req: AuthRequest, res: express.Response, next: express.NextFunction) =>
    canEditArticles(req) ? next() : res.status(403).json({ error: "Artikel ändern ist für dieses Konto nicht freigeschaltet." });
  const pickBody = (b: any, keys: string[]) =>
    Object.fromEntries(keys.filter((k) => b && b[k] !== undefined).map((k) => [k, b[k]]));
  // changed_by kommt vom angemeldeten Nutzer, nie vom Client
  const sendArticle = (method: string, path: string, keys: string[]) => (req: AuthRequest, res: express.Response) => {
    const target = path.replace(/:(\w+)/g, (_, k) => String(req.params[k]));
    const idem = req.header("Idempotency-Key");
    const body = { ...pickBody(req.body, keys), changed_by: req.user?.name || req.user?.email || req.user?.uid };
    return erpFetch(res, `/article-master${target}`, {
      method, body: JSON.stringify(body), headers: idem ? { "Idempotency-Key": idem } : {},
    });
  };
  const articleFields = ["name", "category", "base_unit", "storage_area", "product_group", "min_stock_qty", "notes", "units"];
  const variantFields = ["supplier_sku", "supplier_item_name", "pack_unit", "base_qty_per_pack", "is_preferred"];
  const editor = [requireAuth, requireErp, requireEditor];
  const am = "/api/erp/article-master";

  app.get(`${am}/options`, requireAuth, requireErp, (req: AuthRequest, res) =>
    erpFetch(res, "/article-master/options", {}, (o) => ({ ...o, can_edit: canEditArticles(req) })));
  app.get(am, requireAuth, requireErp, (req, res) =>
    erpFetch(res, `/article-master?${pickQuery(req.query, ["search", "status", "category"])}`));
  // Rechnungen aller Standorte: nur für Artikelpfleger
  app.get(`${am}/suggestions`, ...editor, (_req: AuthRequest, res: express.Response) => erpFetch(res, "/article-master/suggestions"));
  app.post(`${am}/suggestions/decide`, ...editor, sendArticle("POST", "/suggestions/decide",
    ["line_id", "action", "article_id", "article", "base_qty_per_invoice_unit", "line_type", "confirm"]));
  app.post(am, ...editor, sendArticle("POST", "", [...articleFields, "confirm"]));
  app.get(`${am}/:id(\\d+)`, requireAuth, requireErp, (req, res) => erpFetch(res, `/article-master/${req.params.id}`));
  app.patch(`${am}/:id(\\d+)`, ...editor, sendArticle("PATCH", "/:id", [...articleFields, "is_active", "updated_at", "confirm"]));
  app.post(`${am}/:id(\\d+)/variants`, ...editor, sendArticle("POST", "/:id/variants", ["supplier_id", ...variantFields]));
  app.patch(`${am}/:id(\\d+)/variants/:vid(\\d+)`, ...editor,
    sendArticle("PATCH", "/:id/variants/:vid", [...variantFields, "is_active", "updated_at", "confirm"]));

  app.put("/api/workspace/documents", requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await replaceScannedDocuments(dbUser.id, Array.isArray(req.body.documents) ? req.body.documents : []);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Failed to save documents:", error);
      return res.status(500).json({ error: "Fehler beim Speichern der Belege." });
    }
  });

  app.put("/api/workspace/haccp-templates", requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await replaceHaccpTemplates(dbUser.id, Array.isArray(req.body.haccpTemplates) ? req.body.haccpTemplates : []);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Failed to save HACCP templates:", error);
      return res.status(500).json({ error: "Fehler beim Speichern der HACCP-Vorlagen." });
    }
  });

  app.post("/api/haccp/logs", requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await insertHaccpLog(dbUser.id, req.body);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Failed to insert HACCP log:", error);
      return res.status(500).json({ error: "Fehler beim Speichern des HACCP-Eintrags." });
    }
  });

  app.patch("/api/haccp/logs/:externalId", requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      const externalId = String(req.params.externalId);
      await updateHaccpLog(dbUser.id, externalId, req.body);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Failed to update HACCP log:", error);
      return res.status(500).json({ error: "Fehler beim Aktualisieren des HACCP-Eintrags." });
    }
  });

  // Vite middleware in dev or static files in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`GI ToolBox Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
