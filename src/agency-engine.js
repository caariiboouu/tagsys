/**
 * Broadway Tag Agency — Core Operations Engine (Faithful Port of ../tags-src)
 *
 * Implements the exact protocols, templates, hardware state machines, and
 * Box ↔ Edge privacy boundary from ../tags-src:
 *   - CrowPanel 1.28" ESP32-S3 Wall Dial (firmware/crowpanel-dial-preview/src/main.cpp + src/line/wait.ts)
 *   - Outdoor LED Sign (src/line/wait.ts: signLines)
 *   - Waveshare 4" Clerk Station ESP-NOW API (src/server/routes-device.ts: next/recall/skip/pause/call)
 *   - LilyGO T5 E-Paper S3 Pro ESP-NOW USB Gateway (src/espnow/: LMK/PMK + HMAC-SHA256 + COBS/CRC32)
 *   - Box ↔ Edge strict Zod link messages (src/link/messages.ts) — ZERO forms PII crosses to Edge
 *   - Exact SMS wording & templates (src/link/words.ts: DEFAULT_WORDS + fillWords)
 *   - Exact inbound SMS parser (src/edge/texts/inbound.ts: STOP / HELP / LEAVE / HERE)
 *   - Exact line position texts (src/edge/line.ts: joined, 3rd, 2nd, called, missed, hereDone/hereNext/hereAlready)
 *   - Exact renewal reminders (src/edge/reminders.ts: mobile+month+label on Edge only, 30d window, +12m roll)
 *   - Counter Printer (src/print/printer.ts: prints forms on Box, stores SHA-256 only, zero PDFs kept)
 */

export const AGENCY_CONFIG = {
  name: "Broadway Tag Agency",
  address: "3900 S Broadway, Ste 2E, Edmond, OK 73013",
  phone: "(405) 341-1400",
  e164: "+14053411400",
  formsUrl: "./forms-app/index.html",
  publicUrl: "https://io.cuthriell.com/tagsys",
  hoursText: "Mon–Fri 8:30 AM – 5:00 PM",
  twilioRatePerSegment: 0.0128,
};

/** Exact services from ../tags-src/forms/services.json */
export const SERVICES = [
  { id: "title-private-sale", name: "Title transfer from a private sale", flow: "private-sale", minutesVisit: 10, minutesVehicle: 8 },
  { id: "title", name: "Application for a certificate of title", flow: "title-only", minutesVisit: 8, minutesVehicle: 6 },
  { id: "renewal", name: "Tag renewal", flow: null, minutesVisit: 4, minutesVehicle: 2 },
  { id: "other", name: "Something else", flow: null, minutesVisit: 8, minutesVehicle: 0 },
];

export const SERVICE_BY_ID = Object.fromEntries(SERVICES.map((s) => [s.id, s]));

/** Exact DEFAULT_WORDS from ../tags-src/src/link/words.ts */
export const DEFAULT_WORDS = {
  joined:
    "You are in line at {agency}, number {number}. {wait}. Status: {link} " +
    "Reply HERE when you arrive. Reply LEAVE to leave the line.",
  third: "You are 3rd in line at {agency}. Please come in now.",
  second: "You are 2nd in line. Please be ready.",
  called: "It is your turn at {agency}. Please come to the counter.",
  missed: "We called you, and you were not at the counter. Reply HERE when you are back.",
  hereDone: "You are checked in at {agency}. Watch the screen for your name.",
  hereNext: "You are checked in, and you are next. Watch the screen for your name.",
  hereAlready: "You are already checked in. Watch the screen for your name.",
  reminder: "Your tag for {label} expires in {month}. Reply STOP to stop these messages.",
};

/** Exact consent text & versions from ../tags-src/src/link/consent.ts */
export const LINE_CONSENT = {
  version: "line-2026-10-03",
  words:
    "Send me text messages about my place in line at {agency}. Up to 5 messages " +
    "for this visit. Message and data rates may apply. Reply STOP to stop, or HELP for help.",
};

export const REMINDER_CONSENT = {
  version: "reminder-2026-10-03",
  words:
    "Send me one text message each year, 30 days before my tag expires, from {agency}. " +
    "Message and data rates may apply. Reply STOP to stop.",
};

export const MAX_REMINDERS = 5;
export const REMINDER_LABEL_RE = /^[A-Za-z0-9][A-Za-z0-9 '.-]{0,19}$/;

/** Normalise US 10-digit mobile into E.164 (+1XXXXXXXXXX), matching src/link/mobile.ts */
export function normaliseMobile(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  const ten = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (ten.length !== 10 || ten[0] === "0" || ten[0] === "1") return null;
  return `+1${ten}`;
}

export function formatMobileDisplay(e164) {
  const d = String(e164 || "").replace(/\D/g, "");
  const ten = d.length === 11 && d.startsWith("1") ? d.slice(1) : d;
  if (ten.length !== 10) return String(e164 || "");
  return `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}`;
}

/** Exact PLACEHOLDERS from ../tags-src/src/link/words.ts */
export const WORD_PLACEHOLDERS = {
  joined: ["agency", "number", "wait", "link"],
  third: ["agency", "number"],
  second: ["agency", "number"],
  called: ["agency", "station", "number"],
  missed: ["agency", "number"],
  hereDone: ["agency", "number"],
  hereNext: ["agency", "number"],
  hereAlready: ["agency", "number"],
  reminder: ["agency", "label", "month"],
};

export const WORD_TITLES = {
  joined: "New ticket confirmation",
  third: "3rd in line alert",
  second: "2nd in line alert",
  called: "Call customer to counter",
  missed: "Skipped / missed customer",
  hereDone: "Reply HERE — checked in",
  hereNext: "Reply HERE — next in line",
  hereAlready: "Reply HERE — already checked in",
  reminder: "Yearly tag renewal reminder",
};

/** Exact fillWords from ../tags-src/src/link/words.ts */
export function fillWords(template, values) {
  return template.replace(/\{(\w+)\}/g, (_whole, name) =>
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : ""
  );
}

/** Exact parseReply from ../tags-src/src/edge/texts/inbound.ts */
const STOP_WORDS = new Set(["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"]);
export function parseReply(body) {
  const word = (String(body || "").trim().toUpperCase().split(/\s+/)[0] ?? "").replace(/[^A-Z]/g, "");
  if (STOP_WORDS.has(word)) return "stop";
  if (word === "HELP" || word === "INFO") return "help";
  if (word === "LEAVE") return "leave";
  if (word === "HERE") return "here";
  return "other";
}

/** Exact ticket code alphabet from ../tags-src/src/line/tickets.ts (no 0/O/1/I/L) */
const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function makeTicketCode() {
  let code = "";
  for (let i = 0; i < 6; i++) code += CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)];
  return code;
}

/** Exact wait-time constants & formatters from ../tags-src/src/line/wait.ts */
export const WAIT_MIN = 0;
export const WAIT_MAX = 180;
export const WAIT_STEP = 5;
export const POSTED_LIMIT_MS = 2 * 60 * 60 * 1000; // 2 hours
export const POSTED_ENDING_MS = 15 * 60 * 1000;    // last 15 min -> amber
export const DIAL_REVERT_MS = 10000;               // 10s unpressed turn reverts

export function roundToFive(minutes) {
  if (minutes <= 0) return 0;
  return Math.min(WAIT_MAX, Math.round(minutes / 5) * 5);
}

export function waitText(minutes) {
  return minutes < WAIT_STEP ? "No wait" : `About ${minutes} minutes`;
}

export function remainingText(minutes) {
  if (minutes <= 0) return "Confirm or change";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min left`;
  return rest === 0 ? `${hours} h left` : `${hours} h ${rest} min left`;
}

/** Exact 2-line 10-char signLines from ../tags-src/src/line/wait.ts */
export function signLines(wait) {
  if (!wait) return ["CLOSED", ""];
  if (wait.minutes < WAIT_STEP) return ["OPEN", "NO WAIT"];
  return ["WAIT ABOUT", `${wait.minutes} MIN`];
}

export function countSmsSegments(text) {
  if (!text) return 1;
  const isUnicode = /[^\x00-\x7F]/.test(text);
  const singleLimit = isUnicode ? 70 : 160;
  const multiLimit = isUnicode ? 67 : 153;
  return text.length <= singleLimit ? 1 : Math.ceil(text.length / multiLimit);
}

export const EQUIPMENT_CATALOG = {
  mini_pc: {
    id: "mini_pc",
    name: "The Box — Dell Mini PC + UPS + LilyGO ESP-NOW Gateway",
    shortName: "Mini PC + Gateway",
    ownerName: "Office Server Box (Dell Mini PC + Battery Backup)",
    ownerShortName: "Office Server Box",
    ownerRole: "Small, quiet Dell computer tucked in the back office. Runs your lobby TV, check-in tablets, form tablets, and counter printer, with a battery backup and automatic nightly backups.",
    category: "On-Site Box (Authority)",
    ownerCategory: "Back Office",
    specs: "Dell OptiPlex Micro (16 GB) • CyberPower UPS • LilyGO T5 E-Paper S3 Pro (/dev/ttyACM0 ESP-NOW Gateway) • Tailscale • Nightly B2 Backup",
    role: "Authoritative on-site server: holds SQLite line/tickets & form sessions, bridges ESP-NOW (LMK/PMK + HMAC-SHA256) to /api/device/*, drives the Counter Printer, and opens a WireGuard/SSH tunnel to the Edge (never sending form PII).",
    cost: "~$540–$600 new w/ warranty + UPS + ~$45 LilyGO",
  },
  esp32_dial: {
    id: "esp32_dial",
    name: "CrowPanel 1.28\" ESP32-S3 Wall Dial",
    shortName: "Wall Wait Dial",
    ownerName: "Wait-Time Wall Dial",
    ownerShortName: "Wait-Time Dial",
    ownerRole: "Mounted on the staff wall: turn the knob to set the lobby wait time and press once to update the Lobby TV, Window Sign, and website together. Turns amber after 2 hours as a gentle reminder to confirm.",
    category: "Wait-Time Hardware (role: dial)",
    ownerCategory: "Staff Wall",
    specs: "Elecrow CrowPanel 1.28\" 240×240 IPS Rotary Knob (GC9A01 + CST816D + 5 NeoPixels) • ESP-NOW → POST /api/device/wait",
    role: "Mounted on the staff wall: turn in 5-min steps (0–180 min, blue LEDs), press to post for 2 hours (green LEDs), press again to confirm. Amber in the last 15 min & on expiry, when the public wait falls back to the calculated line estimate. Hold 1s for 60× demo clock.",
    cost: "~$25–$35",
  },
  window_sign: {
    id: "window_sign",
    name: "Outdoor / Window LED Wait Sign",
    shortName: "LED Wait Sign",
    ownerName: "Front Window Wait Sign",
    ownerShortName: "Window Wait Sign",
    ownerRole: "Bright sign by the front door showing passersby 'WAIT ABOUT 15 MIN', 'OPEN — NO WAIT', or 'CLOSED' automatically.",
    category: "Public Signage (role: sign)",
    ownerCategory: "Front Door",
    specs: "64×32 LED Matrix Panel + ESP32 • ESP-NOW → GET /api/device/public",
    role: "Draws the exact two 10-character lines computed by the Box: 'WAIT ABOUT / 20 MIN', 'OPEN / NO WAIT', or 'CLOSED'. Updates automatically from the Wall Dial or line estimate.",
    cost: "~$45–$65",
  },
  counter_printer: {
    id: "counter_printer",
    name: "Counter Form Printer (Brother HL)",
    shortName: "Counter Printer",
    ownerName: "Counter Form Printer",
    ownerShortName: "Counter Printer",
    ownerRole: "When a customer finishes their Oklahoma title forms on a lobby tablet and taps Print, the completed paperwork prints right at your counter—nothing left saved on the tablet.",
    category: "Forms Output (src/print/printer.ts)",
    ownerCategory: "Service Counter",
    specs: "Agency-owned laser printer connected to The Box • Keeps SHA-256 hash only (zero PDFs kept in print mode)",
    role: "When a customer finishes Oklahoma Forms 701-6 & 722-1 on a Form Tablet and taps 'Print', The Box fills & prints directly to this counter printer—no browser print dialog, no PDF left behind.",
    cost: "Existing office printer",
  },
  clerk_esp_1: {
    id: "clerk_esp_1",
    name: "Desk 1 — Waveshare 4\" ESP32 Station Module",
    shortName: "Desk 1 ESP32",
    ownerName: "Clerk Call Pad 1 (Heather)",
    ownerShortName: "Clerk Pad 1",
    ownerRole: "Small touch pad beside Heather's keyboard. One tap chimes the Lobby TV and asks the next customer to come to the counter without switching away from Service Oklahoma.",
    category: "Clerk Hardware (role: station)",
    ownerCategory: "Service Counter",
    specs: "Waveshare 4\" ESP32 Touch Panel • ESP-NOW HMAC-SHA256 → /api/device/station/{next,recall,skip,pause}",
    role: "Desk 1 (Heather). Shows current ticket, shortName, service, vehicles, and forms state (none / in progress / printed). Calls customer to the counter (no window # shown to customer).",
    cost: "~$35–$45 per clerk",
  },
  clerk_esp_2: {
    id: "clerk_esp_2",
    name: "Desk 2 — Waveshare 4\" ESP32 Station Module",
    shortName: "Desk 2 ESP32",
    ownerName: "Clerk Call Pad 2 (Jordan)",
    ownerShortName: "Clerk Pad 2",
    ownerRole: "Dedicated call pad for Jordan at the counter. Keeps every clerk in sync so two clerks never call the same customer, and pausing updates wait times automatically.",
    category: "Clerk Hardware (role: station)",
    ownerCategory: "Service Counter",
    specs: "Waveshare 4\" ESP32 Touch Panel • ESP-NOW HMAC-SHA256 → /api/device/station/{next,recall,skip,pause}",
    role: "Desk 2 (Jordan). Syncs in real time with The Box over ESP-NOW; pausing this station automatically adjusts the calculated wait estimate.",
    cost: "~$35–$45 per clerk",
  },
  clerk_esp_3: {
    id: "clerk_esp_3",
    name: "Desk 3 — Waveshare 4\" ESP32 Station Module",
    shortName: "Desk 3 ESP32",
    ownerName: "Clerk Call Pad 3 (Maya)",
    ownerShortName: "Clerk Pad 3",
    ownerRole: "Dedicated call pad for Maya at the counter. Shows whether the customer's title paperwork is already printed and ready at the counter.",
    category: "Clerk Hardware (role: station)",
    ownerCategory: "Service Counter",
    specs: "Waveshare 4\" ESP32 Touch Panel • ESP-NOW HMAC-SHA256 → /api/device/station/{next,recall,skip,pause}",
    role: "Desk 3 (Maya). Calls next waiting customer or picks a specific ticket out of order via POST /api/device/station/call.",
    cost: "~$35–$45 per clerk",
  },
  display_tv: {
    id: "display_tv",
    name: "Lobby Display TV (/board)",
    shortName: "Display TV",
    ownerName: "Lobby Queue TV",
    ownerShortName: "Lobby TV",
    ownerRole: "Wall-mounted TV showing which customer should come to the counter (without pointing to a window number) and the current wait time—with a gentle chime when a clerk taps Call Next.",
    category: "Lobby Signage",
    ownerCategory: "Lobby Wall",
    specs: "43\"–50\" Wall TV • Chrome Kiosk (--autoplay-policy=no-user-gesture-required) • Paired token + SSE live stream",
    role: "Displays NOW SERVING names ('Come to the counter' — no window number shown), waiting queue, exact posted/estimated wait time, and plays a chime on Call / Recall with zero page reloads.",
    cost: "~$220–$300",
  },
  kiosk_tablet: {
    id: "kiosk_tablet",
    name: "Lobby Check-In Kiosk Tablet (/kiosk)",
    shortName: "Kiosk Tablet",
    ownerName: "Lobby Check-In Stand",
    ownerShortName: "Check-In Tablet",
    ownerRole: "Walk-in customers tap what they're here for (title transfer, tag renewal, etc.) and enter their name & phone to get a ticket number and text updates.",
    category: "Lobby Check-In",
    ownerCategory: "Front Lobby",
    specs: "10\"–11\" Tablet on floor stand • Chrome managed policy (Autofill disabled)",
    role: "Walk-ins pick a service (Title transfer, Title only, Tag renewal, Other), vehicle count, name, and optional SMS consent. Issues a ticket number + 6-char code for Form Tablets.",
    cost: "~$180–$260 w/ stand",
  },
  form_tablet_1: {
    id: "form_tablet_1",
    name: "Form Entry Tablet #1 (/start)",
    shortName: "Form Tablet #1",
    ownerName: "Customer Form Tablet #1",
    ownerShortName: "Form Tablet #1",
    ownerRole: "Customers answer simple plain-English questions once and the tablet fills out both Oklahoma title forms (701-6 & 722-1) neatly so clerks never have to decipher handwriting.",
    category: "Customer Form Station",
    ownerCategory: "Form Table",
    specs: "10\" Tablet • Enters 6-char ticket code → Oklahoma Forms 701-6 & 722-1",
    role: "Links directly to the customer's ticket via its 6-char code. Updates station screen to 'forms: in progress', prints directly to Counter Printer ('printed'), and offers a 3-field Renewal Reminder at the end.",
    cost: "~$150–$200",
  },
  form_tablet_2: {
    id: "form_tablet_2",
    name: "Form Entry Tablet #2 (/start)",
    shortName: "Form Tablet #2",
    ownerName: "Customer Form Tablet #2",
    ownerShortName: "Form Tablet #2",
    ownerRole: "Second self-serve form tablet so multiple title customers can fill out paperwork at the same time while waiting—autofill is locked off for privacy.",
    category: "Customer Form Station",
    ownerCategory: "Form Table",
    specs: "10\" Tablet • Enters 6-char ticket code → Oklahoma Forms 701-6 & 722-1",
    role: "Second lobby form-entry tablet with Chrome autofill policy disabled so customer addresses and DL numbers are never suggested to the next visitor.",
    cost: "~$150–$200",
  },
  form_tablet_3: {
    id: "form_tablet_3",
    name: "Form Entry Tablet #3 (/start)",
    shortName: "Form Tablet #3",
    ownerName: "Customer Form Tablet #3",
    ownerShortName: "Form Tablet #3",
    ownerRole: "Third lobby form tablet to keep lines moving smoothly during busy end-of-month rushes.",
    category: "Customer Form Station",
    ownerCategory: "Form Table",
    specs: "10\" Tablet • Enters 6-char ticket code → Oklahoma Forms 701-6 & 722-1",
    role: "Third lobby form-entry station for busy end-of-month private-sale title rushes.",
    cost: "~$150–$200",
  },
  cox_phone: {
    id: "cox_phone",
    name: "Cox Business Voice Desk Phone",
    shortName: "Cox Desk Phone",
    ownerName: "Your Existing Office Phone",
    ownerShortName: "Office Desk Phone",
    ownerRole: "Your current Cox office phones keep working exactly as they do today—nothing changes for voice calls, while text messages share your familiar (405) 341-1400 number.",
    category: "Existing Voice System",
    ownerCategory: "Service Counter",
    specs: "Existing Cox Business VoiceManager on (405) 341-1400 (Untouched)",
    role: "Voice calls stay 100% on Cox Business. Only SMS/MMS is hosted via The Edge / Twilio LOA—zero disruption to desk phones.",
    cost: "$0 change (existing)",
  },
};

export class AgencyEngine {
  constructor() {
    this.listeners = new Set();
    this.reset();
    // Tick the CrowPanel dial clock at 250ms just like firmware/crowpanel-dial-preview/src/main.cpp
    this._tickInterval = setInterval(() => this.tickClock(), 250);
  }

  reset() {
    this.nextTicketNum = 101;
    this.nextTicketId = 1;
    this.nextEventId = 1;
    this.agencyOpen = true;
    this.agencyName = AGENCY_CONFIG.name;
    this.words = { ...DEFAULT_WORDS };
    this.deliveryMode = "print"; // 'print' | 'pdf' (views/admin.eta)
    this.espnowChannel = 1;

    // Virtual Box clock (supports the real CrowPanel 60x demo speed!)
    this.clockMs = Date.now();
    this._lastRealMs = Date.now();

    // CrowPanel 1.28" Wall Dial state (exact firmware/crowpanel-dial-preview/src/main.cpp + src/line/wait.ts)
    this.dial = {
      postedMinutes: 15,         // null when cleared/none
      postedAtMs: this.clockMs,  // on this.clockMs
      pendingMinutes: null,      // turned value waiting for press (blue LEDs)
      pendingSinceRealMs: 0,
      speed: 1,                  // 1x or 60x (hold press 1s)
      flashText: "Ready",
      flashUntilRealMs: 0,
      angleDeg: 30,
    };

    this.waitChanges = [
      { atText: "08:30 AM", text: "Posted 15 minutes", by: "Admin web (/admin/wait)" },
    ];

    this.hours = [
      { key: "mon", name: "Monday", open: true, from: "08:30", to: "17:00" },
      { key: "tue", name: "Tuesday", open: true, from: "08:30", to: "17:00" },
      { key: "wed", name: "Wednesday", open: true, from: "08:30", to: "17:00" },
      { key: "thu", name: "Thursday", open: true, from: "08:30", to: "17:00" },
      { key: "fri", name: "Friday", open: true, from: "08:30", to: "17:00" },
      { key: "sat", name: "Saturday", open: false, from: "09:00", to: "12:00" },
      { key: "sun", name: "Sunday", open: false, from: "09:00", to: "12:00" },
    ];

    this.formCatalog = [
      {
        id: "701-6",
        title: "Application for Oklahoma Certificate of Title",
        revision: "Rev. 2024-07",
        questions: 26,
        flows: ["Title transfer from a private sale", "Application for a certificate of title"],
        visible: true,
      },
      {
        id: "722-1",
        title: "Declaration of Vehicle Purchase Price",
        revision: "Rev. 2023-11",
        questions: 14,
        flows: ["Title transfer from a private sale"],
        visible: true,
      },
    ];

    this.completedRecords = [
      {
        id: "rec_seed_1",
        customerName: "Walk-in Visitor",
        flowName: "Title transfer from a private sale (701-6 & 722-1)",
        vehicles: 1,
        createdAt: "09:14 AM",
        status: "printed",
        sha256: "8f31c9a2e40b7d1a",
      },
    ];

    this.devices = [
      { id: "dev_tv", name: "Lobby Display TV (/board)", role: "board", station: "—", lastSeen: "Live SSE", espnow: null, canPair: false, revoked: false, optional: false },
      { id: "dev_kiosk", name: "Lobby Check-In Kiosk (/kiosk)", role: "kiosk", station: "—", lastSeen: "12s ago", espnow: null, canPair: false, revoked: false, optional: true },
      { id: "dev_dial", name: "CrowPanel 1.28\" Wall Dial", role: "dial", station: "—", lastSeen: "4s ago", espnow: "7C:DF:A1:E4:21:08", canPair: true, revoked: false, optional: true },
      { id: "dev_sign", name: "Front Window 64×32 LED Sign", role: "sign", station: "—", lastSeen: "18s ago", espnow: "7C:DF:A1:E4:21:19", canPair: true, revoked: false, optional: true },
      { id: "dev_st1", name: "Desk 1 Touch Pad (Heather)", role: "station", station: "Desk 1", lastSeen: "2s ago", espnow: "7C:DF:A1:E4:22:01", canPair: true, revoked: false, optional: true },
      { id: "dev_st2", name: "Desk 2 Touch Pad (Jordan)", role: "station", station: "Desk 2", lastSeen: "2s ago", espnow: "7C:DF:A1:E4:22:02", canPair: true, revoked: false, optional: true },
      { id: "dev_st3", name: "Desk 3 Touch Pad (Maya)", role: "station", station: "Desk 3", lastSeen: "2s ago", espnow: "7C:DF:A1:E4:22:03", canPair: true, revoked: false, optional: true },
    ];

    this.alarms = [
      {
        id: "alm_1",
        atText: "08:31 AM",
        text: "Daily automated backup verified (18.4 MB encrypted to off-site storage).",
        source: "box",
        seenAt: "08:40 AM",
      },
    ];

    // 3 Clerk Stations (Waveshare 4" ESP32 over ESP-NOW — tracked per clerk internally; TV & SMS simply call to the counter)
    this.stations = [
      { id: "clerk_esp_1", windowNum: 1, name: "Desk 1", clerkName: "Heather", paused: false, activeTicketId: null },
      { id: "clerk_esp_2", windowNum: 2, name: "Desk 2", clerkName: "Jordan", paused: false, activeTicketId: null },
      { id: "clerk_esp_3", windowNum: 3, name: "Desk 3", clerkName: "Maya", paused: false, activeTicketId: null },
    ];

    // Edge SMS & Tunnel Telemetry
    this.edgeStats = {
      linkOnline: true,
      tunnel: "WireGuard wg0 (Box → Edge)",
      espnowGateway: "LilyGO T5 (/dev/ttyACM0 • 5/6 peers)",
      outboundCount: 0,
      inboundCount: 0,
      stoppedBlocked: 0,
      totalSegments: 0,
      estimatedCostUsd: 0,
      dailyLimit: 500,
    };

    this.backupState = {
      lastRun: "Today 02:00 AM",
      sizeMb: 18.4,
      tailscale: "Online (100.82.14.9)",
    };

    this.customers = new Map();
    this.standalonePhones = new Map(); // Standalone SMS/reminder numbers (no lobby ticket needed)
    this.tickets = [];     // Box tickets (state: booked | waiting | called | missed | done | left)
    this.standalonePrints = 0; // Forms-only visitors (no line ticket)
    this.reminders = [];   // Edge-only reminders: { id, customerId, mobile, month: "YYYY-MM", label, source, staffName, stoppedAt, lastSentAt }
    this.consents = [];    // Edge consent audit trail: { id, mobile, type, wordingVersion, source, staffName, at }
    this.stoppedMobiles = new Set();
    this.events = [];

    this.seedInitialData();
    this.emit("reset", {});
  }

  seedInitialData() {
    const people = [
      {
        id: "cust_sarah",
        firstName: "Sarah",
        lastName: "Miller",
        shortName: "Sarah M.",
        mobile: "+14055550142",
        phoneDisplay: "(405) 555-0142",
        vehicle: "2022 Honda CR-V",
        defaultService: "title-private-sale",
        vehicles: 1,
        color: 0x3b82f6,
      },
      {
        id: "cust_marcus",
        firstName: "Marcus",
        lastName: "Taylor",
        shortName: "Marcus T.",
        mobile: "+14055550188",
        phoneDisplay: "(405) 555-0188",
        vehicle: "2019 Ford F-150",
        defaultService: "renewal",
        vehicles: 1,
        color: 0x10b981,
      },
      {
        id: "cust_elena",
        firstName: "Elena",
        lastName: "Brooks",
        shortName: "Elena B.",
        mobile: "+14055550194",
        phoneDisplay: "(405) 555-0194",
        vehicle: "2024 Toyota RAV4",
        defaultService: "title",
        vehicles: 1,
        color: 0xf59e0b,
      },
      {
        id: "cust_dave",
        firstName: "Dave",
        lastName: "Kowalski",
        shortName: "Dave K.",
        mobile: "+14055550163",
        phoneDisplay: "(405) 555-0163",
        vehicle: "2020 Subaru Outback",
        defaultService: "renewal",
        vehicles: 1,
        color: 0x8b5cf6,
      },
    ];

    for (const p of people) {
      this.customers.set(p.id, { ...p, messages: [] });
    }

    // Seed Edge-only renewal reminders (due next month so "Send due reminders now" works immediately!)
    const nextMonth = this.currentNextMonthYm();
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    this.standalonePhones.set("+14055550134", {
      mobile: "+14055550134",
      phoneDisplay: "(405) 555-0134",
      label: "the Camry",
      messages: [],
    });
    this.reminders = [
      { id: "rem_0", customerId: null, mobile: "+14055550134", month: nextMonth, label: "the Camry", source: "website", staffName: null, lastSentAt: null, stoppedAt: null },
      { id: "rem_1", customerId: "cust_marcus", mobile: "+14055550188", month: nextMonth, label: "2019 Ford F-150", source: "counter", staffName: "Heather", lastSentAt: null, stoppedAt: null },
      { id: "rem_2", customerId: "cust_dave", mobile: "+14055550163", month: nextMonth, label: "2020 Subaru Outback", source: "forms", staffName: null, lastSentAt: null, stoppedAt: null },
    ];
    this.consents = [
      { id: "con_1", mobile: "+14055550134", type: "reminder", wordingVersion: REMINDER_CONSENT.version, source: "website", staffName: null, at: nowTime },
      { id: "con_2", mobile: "+14055550188", type: "reminder", wordingVersion: REMINDER_CONSENT.version, source: "counter", staffName: "Heather", at: nowTime },
      { id: "con_3", mobile: "+14055550163", type: "reminder", wordingVersion: REMINDER_CONSENT.version, source: "forms", staffName: null, at: nowTime },
    ];
  }

  getNextMonths(count = 12) {
    const d = new Date(this.clockMs);
    const first = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return Array.from({ length: count }, (_u, idx) => {
      const value = this.addMonthsYm(first, idx);
      return { value, text: this.formatMonthName(value) };
    });
  }

  getOrCreateStandalonePhone(mobile, label = "Customer Phone") {
    for (const c of this.customers.values()) {
      if (c.mobile === mobile) return { kind: "customer", record: c };
    }
    if (!this.standalonePhones.has(mobile)) {
      this.standalonePhones.set(mobile, {
        mobile,
        phoneDisplay: formatMobileDisplay(mobile),
        label,
        messages: [],
      });
    }
    return { kind: "standalone", record: this.standalonePhones.get(mobile) };
  }

  getPhoneRecordByMobile(mobile) {
    for (const c of this.customers.values()) {
      if (c.mobile === mobile) return c;
    }
    return this.standalonePhones.get(mobile) || null;
  }

  currentNextMonthYm() {
    const d = new Date(this.clockMs);
    const y = d.getFullYear();
    const m = d.getMonth() + 2; // next month (1-indexed)
    const year = m > 12 ? y + 1 : y;
    const month = m > 12 ? m - 12 : m;
    return `${year}-${String(month).padStart(2, "0")}`;
  }

  addMonthsYm(ym, delta) {
    const [y, m] = ym.split("-").map(Number);
    const total = y * 12 + (m - 1) + delta;
    return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
  }

  formatMonthName(ym) {
    const [y, m] = ym.split("-").map(Number);
    const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    return `${names[(m - 1) % 12]} ${y}`;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(type, payload) {
    for (const fn of this.listeners) fn(type, payload, this);
  }

  logEvent({ category, source, target, title, detail, rule, signalColor }) {
    const evt = {
      id: this.nextEventId++,
      ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      category, // sms | espnow | dial | link | forms | printer | reminder | compliance | backup
      source,
      target,
      title,
      detail,
      rule: rule || null,
      signalColor: signalColor || 0x38bdf8,
    };
    this.events.unshift(evt);
    if (this.events.length > 90) this.events.pop();
    this.emit("event", evt);
    return evt;
  }

  getCustomer(id) { return this.customers.get(id); }
  getCustomerList() { return Array.from(this.customers.values()); }
  isStopped(mobile) { return this.stoppedMobiles.has(mobile); }

  // =========================================================================
  // 1. REAL WALL DIAL & PUBLIC WAIT LOGIC (crowpanel-dial-preview + wait.ts)
  // =========================================================================

  tickClock() {
    const nowReal = Date.now();
    const dtReal = nowReal - this._lastRealMs;
    this._lastRealMs = nowReal;

    const prevState = this.getDialPostedState();
    this.clockMs += dtReal * this.dial.speed;

    // 10-second auto-revert if turned and not pressed (firmware/crowpanel-dial-preview/src/main.cpp)
    let changed = false;
    if (this.dial.pendingMinutes !== null && nowReal - this.dial.pendingSinceRealMs > DIAL_REVERT_MS) {
      this.dial.pendingMinutes = null;
      this.flashDial("Not posted");
      this.logEvent({
        category: "dial",
        source: "esp32_dial",
        target: "esp32_dial",
        title: "Wall Dial reverted (10s timeout without press)",
        detail: "CrowPanel 1.28\" returned to posted wait value",
        rule: "kRevertMs (10000ms) → pending = -1",
        signalColor: 0xf59e0b,
      });
      changed = true;
    }

    const nextState = this.getDialPostedState();
    if (prevState !== nextState) {
      changed = true;
      if (nextState === "ending") {
        this.logEvent({
          category: "dial",
          source: "mini_pc",
          target: "esp32_dial",
          title: "Wall Dial → AMBER (last 15 min of 2h window)",
          detail: "NeoPixel LEDs switched green → amber: 'Confirm or change'",
          rule: "GET /api/device/wait → posted.state = 'ending'",
          signalColor: 0xf59e0b,
        });
      } else if (nextState === "expired") {
        const pub = this.getPublicWait();
        this.logEvent({
          category: "dial",
          source: "mini_pc",
          target: "window_sign",
          title: `Posted Wait Expired (2h) → Fallback to Line Estimate (${pub ? pub.text : "Closed"})`,
          detail: "Public website, Display TV, and Outdoor LED Sign now use calculated line estimate",
          rule: "publicWait(): posted.state === 'expired' → source = 'estimate'",
          signalColor: 0xf59e0b,
        });
      }
    }

    if (changed || this.dial.speed > 1 || this.dial.pendingMinutes !== null) {
      this.emit("dial_tick", {});
    }
  }

  flashDial(text) {
    this.dial.flashText = text;
    this.dial.flashUntilRealMs = Date.now() + 1800;
  }

  getDialRemainingMs() {
    if (this.dial.postedMinutes === null) return 0;
    return POSTED_LIMIT_MS - (this.clockMs - this.dial.postedAtMs);
  }

  getDialPostedState() {
    if (this.dial.postedMinutes === null) return "none";
    const left = this.getDialRemainingMs();
    if (left <= 0) return "expired";
    if (left <= POSTED_ENDING_MS) return "ending";
    return "fresh";
  }

  getDialRemainingMinutes() {
    const left = this.getDialRemainingMs();
    if (left <= 0) return 0;
    return Math.min(120, Math.ceil(left / 60000));
  }

  /** Calculated line estimate from forms/services.json divided by unpaused stations */
  getCalculatedEstimateMinutes() {
    const openStations = Math.max(1, this.stations.filter((s) => !s.paused).length);
    const activeLine = this.getLineTickets();
    let totalWork = 0;
    for (const t of activeLine) {
      const svc = SERVICE_BY_ID[t.serviceId] || SERVICES[3];
      totalWork += svc.minutesVisit + t.vehicles * svc.minutesVehicle;
    }
    const calledCount = this.tickets.filter((t) => t.state === "called").length;
    totalWork += calledCount * 5;
    return roundToFive(totalWork / openStations);
  }

  /** Exact publicWait() from ../tags-src/src/line/wait.ts */
  getPublicWait() {
    if (!this.agencyOpen) return null;
    const state = this.getDialPostedState();
    if (this.dial.postedMinutes !== null && state !== "expired") {
      return {
        minutes: this.dial.postedMinutes,
        text: waitText(this.dial.postedMinutes),
        source: "posted",
        atText: new Date(this.dial.postedAtMs).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
      };
    }
    const est = this.getCalculatedEstimateMinutes();
    return {
      minutes: est,
      text: waitText(est),
      source: "estimate",
      atText: new Date(this.clockMs).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
    };
  }

  turnWallDial(detents = 1) {
    const base = this.dial.pendingMinutes !== null
      ? this.dial.pendingMinutes
      : (this.dial.postedMinutes !== null ? this.dial.postedMinutes : 0);
    const next = Math.max(WAIT_MIN, Math.min(WAIT_MAX, base + detents * WAIT_STEP));
    this.dial.pendingMinutes = next;
    this.dial.pendingSinceRealMs = Date.now();
    this.dial.angleDeg = (this.dial.angleDeg + detents * 24) % 360;

    this.logEvent({
      category: "dial",
      source: "esp32_dial",
      target: "esp32_dial",
      title: `CrowPanel Ring Turned (${detents > 0 ? "+5" : "-5"} min) → ${next} min`,
      detail: `NeoPixels BLUE • Screen: "Press to post" (reverts in 10s if not pressed)`,
      rule: `onRing(${detents > 0 ? "+1" : "-1"}) → pending = ${next}`,
      signalColor: 0x3b82f6,
    });
    this.emit("state", {});
  }

  pressWallDial() {
    if (this.dial.pendingMinutes !== null) {
      const minutes = this.dial.pendingMinutes;
      const confirmed = this.dial.postedMinutes === minutes;
      this.dial.postedMinutes = minutes;
      this.dial.postedAtMs = this.clockMs;
      this.dial.pendingMinutes = null;
      this.flashDial(`Posted ${minutes} min`);
      this.recordWaitChange(confirmed ? `Confirmed ${minutes} minutes` : `Posted ${minutes} minutes`, "Wall dial (ESP-NOW)");

      this.logEvent({
        category: "espnow",
        source: "esp32_dial",
        target: "mini_pc",
        title: `Wall Dial Pressed → ${confirmed ? "wait.confirmed" : "wait.posted"} (${minutes} min)`,
        detail: `ESP-NOW HMAC frame → POST /api/device/wait {"minutes":${minutes}} • LEDs GREEN (2 h left)`,
        rule: `POST /api/device/wait → ${confirmed ? "wait.confirmed" : "wait.posted"}`,
        signalColor: 0x22c55e,
      });
      this.broadcastWaitToDisplays();
      this.emit("state", {});
      return;
    }

    if (this.dial.postedMinutes !== null) {
      this.dial.postedAtMs = this.clockMs;
      this.flashDial("Confirmed");
      this.recordWaitChange(`Confirmed ${this.dial.postedMinutes} minutes`, "Wall dial (ESP-NOW)");
      this.logEvent({
        category: "espnow",
        source: "esp32_dial",
        target: "mini_pc",
        title: `Wall Dial Confirmed (${this.dial.postedMinutes} min)`,
        detail: `Pressed with no turn → 2-hour freshness timer reset (LEDs GREEN)`,
        rule: `POST /api/device/wait {"minutes":${this.dial.postedMinutes}} → wait.confirmed`,
        signalColor: 0x22c55e,
      });
      this.broadcastWaitToDisplays();
      this.emit("state", {});
      return;
    }

    this.flashDial("Turn to set a wait");
    this.emit("state", {});
  }

  holdWallDial60x() {
    this.dial.speed = this.dial.speed === 1 ? 60 : 1;
    this.flashDial(this.dial.speed === 60 ? "Clock 60x" : "Clock 1x");
    this.logEvent({
      category: "dial",
      source: "esp32_dial",
      target: "esp32_dial",
      title: `Wall Dial Held 1s → ${this.dial.speed === 60 ? "60× Demo Clock ON" : "Normal 1× Clock"}`,
      detail: this.dial.speed === 60
        ? "Watch the 2-hour green ring drain into amber (last 15 min) & expiry live!"
        : "Returned to real-time 1× dial clock",
      rule: `onHold() → speed = ${this.dial.speed}`,
      signalColor: 0xf59e0b,
    });
    this.emit("state", {});
  }

  fastForwardDialToEnding() {
    if (this.dial.postedMinutes === null) this.dial.postedMinutes = 20;
    this.dial.postedAtMs = this.clockMs - (POSTED_LIMIT_MS - POSTED_ENDING_MS + 60_000);
    this.dial.pendingMinutes = null;
    this.flashDial("14 min left");
    this.logEvent({
      category: "dial",
      source: "mini_pc",
      target: "esp32_dial",
      title: "Simulated +1h 46m → Dial enters AMBER warning (14 min left)",
      detail: "Agents see amber NeoPixels on wall dial: press once to confirm or turn to update",
      rule: "postedState() === 'ending' (≤15 min remaining)",
      signalColor: 0xf59e0b,
    });
    this.emit("state", {});
  }

  clearPostedWait(by = "Wall dial / Admin") {
    this.dial.postedMinutes = null;
    this.dial.pendingMinutes = null;
    this.flashDial("Cleared");
    this.recordWaitChange("Cleared posted wait (using line estimate)", by);
    const pub = this.getPublicWait();
    this.logEvent({
      category: "dial",
      source: "mini_pc",
      target: "window_sign",
      title: `Posted Wait Cleared → Using Line Estimate (${pub ? pub.text : "Closed"})`,
      detail: "Admin panel cleared posted wait; public surfaces show calculated estimate",
      rule: "audit: wait.cleared → publicWait().source = 'estimate'",
      signalColor: 0x38bdf8,
    });
    this.broadcastWaitToDisplays();
    this.emit("state", {});
  }

  broadcastWaitToDisplays() {
    const pub = this.getPublicWait();
    const lines = signLines(pub);
    this.logEvent({
      category: "espnow",
      source: "mini_pc",
      target: "window_sign",
      title: `Outdoor Sign & Lobby TV Updated: "${lines[0]} ${lines[1]}"`,
      detail: `ESP-NOW push → GET /api/device/public + SSE /board + Edge state link`,
      rule: `signLines() → ["${lines[0]}", "${lines[1]}"]`,
      signalColor: 0xa855f7,
    });
    this.logEvent({
      category: "link",
      source: "mini_pc",
      target: "display_tv",
      title: `Lobby TV (/board) synced: ${pub ? `${pub.text} (${pub.source})` : "Closed"}`,
      detail: "Same wait words pushed to Edge public website (roadmap rule 7)",
      rule: "Box→Edge { type: 'state', wait }",
      signalColor: 0xa855f7,
    });
  }

  // =========================================================================
  // 2. REAL LINE, TICKETS, KIOSK, ONLINE JOIN & FORM TABLETS
  // =========================================================================

  /** Exact LINE_ORDER from ../tags-src/src/line/tickets.ts: priority DESC, sortAt ASC, number ASC */
  getLineTickets() {
    return this.tickets
      .filter((t) => t.state === "booked" || t.state === "waiting")
      .sort((a, b) => (b.priority - a.priority) || (a.sortAt - b.sortAt) || (a.number - b.number));
  }

  getWaitingTickets() {
    return this.getLineTickets().filter((t) => t.state === "waiting");
  }

  getTicketPosition(ticketId) {
    const idx = this.getLineTickets().findIndex((t) => t.id === ticketId);
    return idx >= 0 ? idx + 1 : 0;
  }

  createTicket(customerId, { source = "kiosk", serviceId = null, vehicles = 1, texts = true } = {}) {
    const cust = this.customers.get(customerId);
    if (!cust) return null;

    // Close any old open ticket for this customer in demo for clarity, or return existing
    const existing = this.tickets.find(
      (t) => t.customerId === customerId && ["booked", "waiting", "called", "missed"].includes(t.state)
    );
    if (existing) return existing;

    const svcId = serviceId || cust.defaultService || "title-private-sale";
    const svc = SERVICE_BY_ID[svcId] || SERVICES[0];
    const number = this.nextTicketNum++;
    const code = makeTicketCode();
    const state = source === "kiosk" ? "waiting" : "booked";
    const now = this.clockMs;

    const ticket = {
      id: `tk_${this.nextTicketId++}`,
      number,
      code,
      customerId,
      firstName: cust.firstName,
      lastName: cust.lastName,
      shortName: cust.shortName,
      nameHidden: false,
      mobile: texts ? cust.mobile : null,
      serviceId: svc.id,
      serviceName: svc.name,
      needsForms: Boolean(svc.flow),
      vehicles,
      source, // 'kiosk' | 'online'
      texts,
      state,  // 'booked' | 'waiting' | 'called' | 'missed' | 'done' | 'left'
      priority: 0,
      sortAt: now,
      stationId: null,
      stationName: null,
      assignedTablet: null,
      forms: "none", // 'none' | 'in progress' | 'printed'
      printedHash: null,
      thirdSent: false,
      secondSent: false,
      calledAtText: null,
      createdAtText: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    this.tickets.push(ticket);
    const pos = this.getTicketPosition(ticket.id);
    // Exact EdgeLine rule (src/edge/line.ts:209): a ticket starting <=3 already gets its place in joined text
    if (pos <= 3) ticket.thirdSent = true;
    if (pos <= 2) ticket.secondSent = true;

    const pubWait = this.getPublicWait();
    const waitWords = pubWait ? pubWait.text : "About 15 minutes";

    if (source === "kiosk") {
      this.logEvent({
        category: "link",
        source: "kiosk_tablet",
        target: "mini_pc",
        title: `Kiosk Check-In #${number} (${cust.shortName}) • Code ${code}`,
        detail: `${svc.name} (${vehicles} veh) • Box→Edge ticket.created (consent recorded)`,
        rule: `POST /kiosk → ticket #${number} code=${code} state=waiting`,
        signalColor: 0x38bdf8,
      });
    } else {
      this.logEvent({
        category: "link",
        source: customerId,
        target: "mini_pc",
        title: `Online Join #${number} (${cust.shortName}) • Code ${code}`,
        detail: `Edge→Box join.request → Box→Edge join.result (state: booked until HERE)`,
        rule: `Edge→Box { type: 'join.request', serviceId: '${svc.id}' } → booked`,
        signalColor: 0x0ea5e9,
      });
    }

    if (texts && ticket.mobile) {
      this.sendEdgeSms(customerId, "joined", {
        number,
        wait: waitWords,
        link: `${AGENCY_CONFIG.publicUrl}/t/${code.toLowerCase()}`,
      }, {
        attachesForm: ticket.needsForms,
        rule: "EdgeLine.text('joined') via DEFAULT_WORDS.joined",
        originNode: "mini_pc",
      });
    }

    this.broadcastWaitToDisplays();
    this.emit("state", {});
    return ticket;
  }

  /** Form Tablet /start: customer enters 6-char ticket code -> forms: 'in progress' */
  startFormOnTablet(ticketId, tabletId = null) {
    const t = this.tickets.find((x) => x.id === ticketId);
    if (!t) return;
    t.assignedTablet = tabletId || this.pickFreeFormTablet();
    t.forms = "in progress";
    if (t.state === "booked") t.state = "waiting"; // they are physically at a lobby form tablet!

    this.logEvent({
      category: "forms",
      source: t.assignedTablet,
      target: "mini_pc",
      title: `Form Tablet /start — Code ${t.code} (${t.shortName})`,
      detail: `Started Oklahoma 701-6 & 722-1 on ${EQUIPMENT_CATALOG[t.assignedTablet].shortName}. Station screens show forms: "in progress".`,
      rule: `GET /start?code=${t.code} → forms = 'in progress' (Box only, zero PII on Edge)`,
      signalColor: 0x10b981,
    });
    this.emit("state", {});
  }

  /** Print button on end of forms -> Box fills & sends to Brother HL Counter Printer, stores SHA-256 only */
  printFormsForTicket(ticketId, optInReminderMonth = null) {
    const t = this.tickets.find((x) => x.id === ticketId);
    if (!t) return;
    const cust = this.customers.get(t.customerId);
    t.forms = "printed";
    t.printedHash = Math.random().toString(16).slice(2, 14) + "a9c4";
    this.completedRecords.unshift({
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      customerName: `${t.firstName} ${t.lastName}`,
      flowName: t.serviceName,
      vehicles: t.vehicles,
      createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      status: this.deliveryMode === "print" ? "printed" : "pdf ready",
      sha256: t.printedHash,
    });

    this.logEvent({
      category: "printer",
      source: t.assignedTablet || "mini_pc",
      target: "counter_printer",
      title: `Printed Forms 701-6 & 722-1 → Brother Counter Printer (${t.shortName})`,
      detail: `Box kept SHA-256 (${t.printedHash}…) and deleted temp PDF. Station screen shows forms: "printed".`,
      rule: "src/print/printer.ts → lp -d Brother_HL (zero PDF stored)",
      signalColor: 0x10b981,
    });

    if (optInReminderMonth && cust) {
      this.addReminderFromBox(cust.id, optInReminderMonth, cust.vehicle, "forms");
    }

    this.emit("state", {});
  }

  /** Standalone forms-only walk-up (no line ticket) -> prints straight to Brother Counter Printer */
  printStandaloneForms(flowLabel = "Title transfer (701-6 & 722-1)", reminderOptIn = null) {
    this.standalonePrints++;
    const hash = Math.random().toString(16).slice(2, 14) + "f4e2";
    this.completedRecords.unshift({
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      customerName: "Form Table Walk-In",
      flowName: flowLabel,
      vehicles: 1,
      createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      status: this.deliveryMode === "print" ? "printed" : "pdf ready",
      sha256: hash,
    });
    this.logEvent({
      category: "printer",
      source: "form_tablet_2",
      target: "counter_printer",
      title: `Forms-Only Print → Brother Counter Printer (${flowLabel})`,
      detail: `Customer used lobby form tablet directly (no line ticket). Box printed & kept SHA-256 (${hash}…) only.`,
      rule: "POST /session → src/print/printer.ts (standalone, zero PDF stored)",
      signalColor: 0x10b981,
    });
    if (reminderOptIn && reminderOptIn.mobile && reminderOptIn.label) {
      this.reminders.push({
        id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        customerId: "cust_sarah",
        mobile: reminderOptIn.mobile,
        month: reminderOptIn.month || this.currentNextMonthYm(),
        label: reminderOptIn.label.slice(0, 20),
        lastSentAt: null,
        stoppedAt: null,
      });
      this.logEvent({
        category: "reminder",
        source: "mini_pc",
        target: "mini_pc",
        title: `Renewal Reminder Added from Form Tablet (${reminderOptIn.label})`,
        detail: `Box→Edge reminder.add (3 fields only). Box kept no copy.`,
        rule: `Box→Edge { type: 'reminder.add', source: 'forms' }`,
        signalColor: 0x0ea5e9,
      });
    }
    this.emit("state", {});
    return { hash };
  }

  pickFreeFormTablet() {
    const busy = new Set(
      this.tickets.filter((t) => t.forms === "in progress" && t.assignedTablet).map((t) => t.assignedTablet)
    );
    for (const id of ["form_tablet_1", "form_tablet_2", "form_tablet_3"]) {
      if (!busy.has(id)) return id;
    }
    return "form_tablet_1";
  }

  // =========================================================================
  // 3. REAL WAVESHARE ESP32 STATION API (src/server/routes-device.ts)
  // =========================================================================

  stationAction(stationId, action, specificTicketId = null) {
    const st = this.stations.find((s) => s.id === stationId);
    if (!st) return null;

    if (action === "PAUSE") {
      st.paused = !st.paused;
      this.logEvent({
        category: "espnow",
        source: stationId,
        target: "mini_pc",
        title: `${st.name} (${st.clerkName}) ${st.paused ? "PAUSED" : "RESUMED"}`,
        detail: `ESP-NOW → POST /api/device/station/pause • Line wait estimate recalculated`,
        rule: `POST /api/device/station/pause → paused=${st.paused}`,
        signalColor: 0xf59e0b,
      });
      this.broadcastWaitToDisplays();
      this.emit("state", {});
      return null;
    }

    if (action === "NEXT" || action === "CALL") {
      if (st.paused) {
        this.logEvent({
          category: "espnow",
          source: stationId,
          target: "mini_pc",
          title: `${st.name} is paused — cannot call next`,
          detail: `API returned { message: "This station is paused" }`,
          rule: "POST /api/device/station/next → paused",
          signalColor: 0x94a3b8,
        });
        this.emit("state", {});
        return null;
      }

      // Close previous active ticket on this station as 'done' (exact callNext behavior)
      if (st.activeTicketId) {
        const prev = this.tickets.find((t) => t.id === st.activeTicketId);
        if (prev && prev.state === "called") {
          prev.state = "done";
          this.logEvent({
            category: "link",
            source: stationId,
            target: "mini_pc",
            title: `Finished #${prev.number} (${prev.shortName}) at ${st.name}`,
            detail: "Box→Edge ticket.changed (state: done)",
            rule: `ticket.changed { id: '${prev.id}', state: 'done' }`,
            signalColor: 0x10b981,
          });
        }
        st.activeTicketId = null;
      }

      const waiting = this.getWaitingTickets();
      const target = specificTicketId
        ? waiting.find((t) => t.id === specificTicketId)
        : waiting[0]; // FIFO with priority DESC!

      if (!target) {
        this.logEvent({
          category: "espnow",
          source: stationId,
          target: "mini_pc",
          title: `${st.name} pressed [NEXT] — Nobody is waiting`,
          detail: "Waveshare 4\" screen shows 'Nobody is waiting'",
          rule: "POST /api/device/station/next → waiting=0",
          signalColor: 0x94a3b8,
        });
        this.emit("state", {});
        return null;
      }

      target.state = "called";
      target.stationId = st.id;
      target.stationName = st.name;
      target.calledAtText = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      st.activeTicketId = target.id;

      this.logEvent({
        category: "espnow",
        source: stationId,
        target: "mini_pc",
        title: `${st.name} ESP32 [NEXT] → Called #${target.number} (${target.shortName})`,
        detail: `ESP-NOW HMAC frame → POST /api/device/station/next • Display TV chimes!`,
        rule: `ticket.changed { id: '${target.id}', state: 'called', stationName: '${st.name}' }`,
        signalColor: 0x22c55e,
      });

      this.logEvent({
        category: "link",
        source: "mini_pc",
        target: "display_tv",
        title: `Lobby TV Chime: #${target.number} ${target.shortName} → ${st.name}`,
        detail: "SSE push to /board (no page reload)",
        rule: "SSE /board → called",
        signalColor: 0xa855f7,
      });

      if (target.mobile) {
        this.sendEdgeSms(target.customerId, "called", {
          number: target.number,
          station: st.name,
        }, {
          originNode: stationId,
          rule: "EdgeLine.onChanged('called') → DEFAULT_WORDS.called",
        });
      }

      // Exact EdgeLine.onState() check: notify customers who just moved into 3rd or 2nd place!
      this.checkLinePositionAlerts();
      this.emit("state", {});
      return target;
    }

    if (action === "RECALL") {
      const cur = this.tickets.find((t) => t.id === st.activeTicketId && t.state === "called");
      if (!cur) return null;
      this.logEvent({
        category: "espnow",
        source: stationId,
        target: "display_tv",
        title: `${st.name} ESP32 [RECALL] → #${cur.number} (${cur.shortName})`,
        detail: "Re-chimed Lobby Display TV for current customer",
        rule: "POST /api/device/station/recall → 200 OK",
        signalColor: 0xf59e0b,
      });
      this.emit("state", {});
      return cur;
    }

    if (action === "SKIP") {
      const cur = this.tickets.find((t) => t.id === st.activeTicketId && t.state === "called");
      if (!cur) return null;
      cur.state = "missed";
      cur.stationId = null;
      cur.stationName = null;
      cur.missedAtMs = this.clockMs;
      st.activeTicketId = null;

      this.logEvent({
        category: "espnow",
        source: stationId,
        target: "mini_pc",
        title: `${st.name} ESP32 [SKIP] → #${cur.number} marked MISSED`,
        detail: "Box→Edge ticket.changed (state: missed) • 30-min front-of-line grace started",
        rule: `POST /api/device/station/skip → state='missed' (MISSED_GRACE_MS=30m)`,
        signalColor: 0xf59e0b,
      });

      if (cur.mobile) {
        this.sendEdgeSms(cur.customerId, "missed", { number: cur.number }, {
          originNode: stationId,
          rule: "EdgeLine.onChanged('missed') → DEFAULT_WORDS.missed",
          signalColor: 0xf59e0b,
        });
      }
      this.emit("state", {});
      return cur;
    }

    if (action === "DONE") {
      const cur = this.tickets.find((t) => t.id === st.activeTicketId && t.state === "called");
      if (!cur) return null;
      cur.state = "done";
      st.activeTicketId = null;
      this.logEvent({
        category: "espnow",
        source: stationId,
        target: "mini_pc",
        title: `${st.name} Completed #${cur.number} (${cur.shortName})`,
        detail: "Customer served & heading out. Station ready.",
        rule: `ticket.changed { id: '${cur.id}', state: 'done' }`,
        signalColor: 0x10b981,
      });
      this.emit("state", {});
      return cur;
    }

    return null;
  }

  /** Exact EdgeLine.onState() 3rd/2nd place notification logic (src/edge/line.ts:431-445) */
  checkLinePositionAlerts() {
    const line = this.getLineTickets();
    line.forEach((t, idx) => {
      const place = idx + 1;
      if (!t.mobile) return;
      if (place <= 2 && !t.secondSent) {
        t.thirdSent = true;
        t.secondSent = true;
        this.sendEdgeSms(t.customerId, "second", { number: t.number }, {
          rule: "EdgeLine.onState() place<=2 → DEFAULT_WORDS.second",
          signalColor: 0xf59e0b,
        });
      } else if (place <= 3 && !t.thirdSent) {
        t.thirdSent = true;
        this.sendEdgeSms(t.customerId, "third", { number: t.number }, {
          rule: "EdgeLine.onState() place<=3 → DEFAULT_WORDS.third",
          signalColor: 0x38bdf8,
        });
      }
    });
  }

  // =========================================================================
  // 4. REAL EDGE SMS SENDER, INBOUND PARSER & RENEWAL REMINDERS
  // =========================================================================

  sendEdgeSms(customerId, kind, values = {}, meta = {}) {
    const cust = this.customers.get(customerId);
    if (!cust) return { sent: false, reason: "unknown" };

    // Exact STOP enforcement (src/edge/texts/send.ts)
    if (this.isStopped(cust.mobile) && !meta.isHelp) {
      this.edgeStats.stoppedBlocked++;
      this.logEvent({
        category: "compliance",
        source: "mini_pc",
        target: customerId,
        title: `Edge Blocked SMS (${kind}) → ${cust.shortName}`,
        detail: `${cust.phoneDisplay} is in stops table — send refused before carrier`,
        rule: "src/edge/texts/send.ts: isStopped() === true → { sent: false, reason: 'stopped' }",
        signalColor: 0xef4444,
      });
      this.emit("state", {});
      return { sent: false, reason: "stopped" };
    }

    const body = meta.rawBody || fillWords(this.words[kind] || DEFAULT_WORDS[kind], { agency: this.agencyName, ...values });
    const segments = countSmsSegments(body);
    this.edgeStats.outboundCount++;
    this.edgeStats.totalSegments += segments;
    this.edgeStats.estimatedCostUsd += segments * AGENCY_CONFIG.twilioRatePerSegment;

    const msg = {
      id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      direction: "outbound",
      kind,
      body,
      segments,
      ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      attachesForm: Boolean(meta.attachesForm),
      rule: meta.rule || `Edge.send('${kind}')`,
    };
    cust.messages.push(msg);

    this.logEvent({
      category: "sms",
      source: meta.originNode || "mini_pc",
      target: customerId,
      title: `Edge SMS [${kind}] → ${cust.shortName} (${segments} seg)`,
      detail: body,
      rule: msg.rule,
      signalColor: meta.signalColor || 0x38bdf8,
    });
    this.emit("state", {});
    return { sent: true, msg };
  }

  /** Exact EdgeLine.reply() from ../tags-src/src/edge/line.ts:252-285 */
  receiveCustomerSms(customerId, rawBody) {
    const cust = this.customers.get(customerId);
    if (!cust) return null;
    const body = String(rawBody || "").trim();
    if (!body) return null;

    const segments = countSmsSegments(body);
    this.edgeStats.inboundCount++;
    this.edgeStats.totalSegments += segments;
    this.edgeStats.estimatedCostUsd += segments * 0.0083;

    cust.messages.push({
      id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      direction: "inbound",
      kind: "reply",
      body,
      segments,
      ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });

    const kind = parseReply(body);
    this.logEvent({
      category: "sms",
      source: customerId,
      target: "mini_pc",
      title: `Inbound SMS ← ${cust.shortName}: "${body}"`,
      detail: `parseReply() → '${kind}'`,
      rule: `src/edge/texts/inbound.ts: parseReply("${body}") === '${kind}'`,
      signalColor: 0x22c55e,
    });

    // 1. STOP (stops BOTH line texts and all renewal reminders!)
    if (kind === "stop") {
      this.stoppedMobiles.add(cust.mobile);
      let stoppedRem = 0;
      for (const r of this.reminders) {
        if (r.mobile === cust.mobile && !r.stoppedAt) {
          r.stoppedAt = new Date().toISOString();
          stoppedRem++;
        }
      }
      this.logEvent({
        category: "compliance",
        source: customerId,
        target: "mini_pc",
        title: `STOP Recorded for ${cust.shortName} (${stoppedRem} reminder(s) stopped)`,
        detail: "addStop() + stopRemindersOf() — all line texts and annual reminders halted immediately",
        rule: "EdgeLine.reply('stop') → addStop + stopRemindersOf",
        signalColor: 0xef4444,
      });
      this.emit("state", {});
      return "stop";
    }

    // 2. HELP
    if (kind === "help") {
      this.sendEdgeSms(customerId, "help", {}, {
        isHelp: true,
        rawBody: `${AGENCY_CONFIG.name}: text messages about your place in line. Reply HERE when you arrive, LEAVE to leave the line, or STOP to stop all messages.`,
        rule: "EdgeLine.reply('help')",
      });
      return "help";
    }

    // 3. LEAVE
    if (kind === "leave") {
      const open = this.tickets.find(
        (t) => t.customerId === customerId && ["booked", "waiting", "missed"].includes(t.state)
      );
      if (open) {
        open.state = "left";
        this.logEvent({
          category: "link",
          source: customerId,
          target: "mini_pc",
          title: `LEAVE → Removed #${open.number} (${cust.shortName}) from line`,
          detail: "Edge→Box { type: 'ticket.leave' } • Display TV & wait estimate updated",
          rule: `Edge→Box ticket.leave(${open.id})`,
          signalColor: 0xf59e0b,
        });
        this.checkLinePositionAlerts();
        this.broadcastWaitToDisplays();
        this.emit("state", {});
        return "leave";
      }
      return "other";
    }

    // 4. HERE (checks in a 'booked' online ticket OR returns a 'missed' ticket to front of line!)
    if (kind === "here") {
      const open = this.tickets.find(
        (t) => t.customerId === customerId && ["booked", "waiting", "called", "missed"].includes(t.state)
      );
      if (!open) {
        this.sendEdgeSms(customerId, "here", {}, {
          rawBody: `${AGENCY_CONFIG.name}: we found no place in line for this number. Please check in at the kiosk.`,
          rule: "EdgeLine.here() → no open ticket",
        });
        return "here";
      }

      if (open.state === "waiting" || open.state === "called") {
        this.sendEdgeSms(customerId, "hereAlready", { number: open.number }, {
          rule: "EdgeLine.here() → DEFAULT_WORDS.hereAlready",
        });
        return "here";
      }

      const wasMissed = open.state === "missed";
      open.state = "waiting";
      if (wasMissed) {
        // Exact spec 6.5: missed ticket checking back in within 30 min gets priority = 1 (front of line!)
        open.priority = 1;
      }

      const pos = this.getTicketPosition(open.id);
      const wordsKey = pos === 1 ? "hereNext" : "hereDone";
      if (pos <= 3) open.thirdSent = true;
      if (pos <= 2) open.secondSent = true;

      this.logEvent({
        category: "link",
        source: customerId,
        target: "mini_pc",
        title: `HERE → #${open.number} (${cust.shortName}) checked in${wasMissed ? " (MISSED → PRIORITY FRONT!)" : ` (place #${pos})`}`,
        detail: `Edge→Box { type: 'ticket.here' } → Box checkInById() → Edge replies ${wordsKey}`,
        rule: `Edge→Box ticket.here(${open.id}) → priority=${open.priority} place=${pos}`,
        signalColor: 0x22c55e,
      });

      this.sendEdgeSms(customerId, wordsKey, { number: open.number }, {
        rule: `EdgeLine.onState(here) → DEFAULT_WORDS.${wordsKey}`,
        signalColor: 0x22c55e,
      });
      this.broadcastWaitToDisplays();
      this.emit("state", {});
      return "here";
    }

    // 5. Other free-text (Edge does not hold a two-way chat inbox—logs & notes it)
    this.logEvent({
      category: "sms",
      source: customerId,
      target: "mini_pc",
      title: `Unrecognized SMS keyword from ${cust.shortName}`,
      detail: `Edge parseReply() returned 'other'. Valid keywords: HERE, LEAVE, HELP, STOP.`,
      rule: "parseReply() === 'other' (ignored by automated Edge line)",
      signalColor: 0x94a3b8,
    });
    this.emit("state", {});
    return "other";
  }

  /** Clear STOP in demo only so presenter can re-test */
  clearStopForDemo(customerId) {
    const cust = this.customers.get(customerId);
    if (!cust) return;
    this.stoppedMobiles.delete(cust.mobile);
    for (const r of this.reminders) {
      if (r.mobile === cust.mobile) r.stoppedAt = null;
    }
    this.logEvent({
      category: "compliance",
      source: "mini_pc",
      target: customerId,
      title: `Demo Reset: Cleared STOP for ${cust.shortName}`,
      detail: "Re-enabled texts & reminders for demonstration testing",
      rule: "DEMO_ONLY: clearStop()",
      signalColor: 0x22c55e,
    });
    this.emit("state", {});
  }

  /**
   * Standalone SMS reminder signup — works 100% independently of Lobby Line & Form Table!
   * Supports:
   *   - source: "website"  (Customer self-signup at /remind)
   *   - source: "counter"  (Tag employee opt-in at desk with explicit customer permission)
   *   - source: "forms"    (Optional post-forms signup via POST /reminder -> reminder.add)
   */
  addReminderSignup({ mobileRaw, month, label, consentChecked, source = "website", staffName = null }) {
    const problems = {};
    const mobile = normaliseMobile(mobileRaw);
    if (!mobile) problems.mobile = "Use a US mobile number, for example (405) 555-0134.";

    const validMonths = this.getNextMonths(12).map((m) => m.value);
    if (!validMonths.includes(month)) {
      problems.month = "Select the month when the tag expires.";
    }

    const cleanLabel = String(label || "").trim();
    if (!REMINDER_LABEL_RE.test(cleanLabel)) {
      problems.label = "Write a name for the vehicle: letters, digits and spaces, from 1 to 20.";
    }

    if (!consentChecked) {
      problems.consent = source === "counter"
        ? "Tick the box to confirm the customer agreed to yearly reminder texts."
        : "Tick the box to agree to the text message.";
    }

    if (Object.keys(problems).length > 0) {
      return { ok: false, problems };
    }

    if (this.isStopped(mobile)) {
      return {
        ok: false,
        problems: {
          mobile: "This number asked us to stop text messages. We cannot send a reminder to it.",
        },
      };
    }

    const activeCount = this.reminders.filter((r) => r.mobile === mobile && !r.stoppedAt).length;
    if (activeCount >= MAX_REMINDERS) {
      return {
        ok: false,
        problems: {
          mobile: `This number already has ${MAX_REMINDERS} reminders. Reply STOP to a reminder to stop them.`,
        },
      };
    }

    const phoneRef = this.getOrCreateStandalonePhone(mobile, cleanLabel);
    const customerId = phoneRef.kind === "customer" ? phoneRef.record.id : null;
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const rem = {
      id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      customerId,
      mobile,
      month,
      label: cleanLabel,
      source,
      staffName: source === "counter" ? (staffName || "Clerk") : null,
      lastSentAt: null,
      stoppedAt: null,
    };
    this.reminders.unshift(rem);

    this.consents.unshift({
      id: `con_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      mobile,
      type: "reminder",
      wordingVersion: REMINDER_CONSENT.version,
      source,
      staffName: rem.staffName,
      at: nowTime,
    });

    const sourceLabel = source === "counter"
      ? `Employee Counter Opt-In (${rem.staffName})`
      : source === "forms"
        ? "Form Table (POST /reminder)"
        : "Web Self-Signup (POST /remind)";

    this.logEvent({
      category: "reminder",
      source: source === "website" ? "edge_sms" : "mini_pc",
      target: "edge_sms",
      title: `Reminder Added via ${sourceLabel}: ${cleanLabel} (${this.formatMonthName(month)})`,
      detail: `${formatMobileDisplay(mobile)} • 3 fields only on Edge (mobile, month, label) + consent ${REMINDER_CONSENT.version}`,
      rule: source === "website"
        ? `POST /remind → addReminder(source:'website') + consents('${REMINDER_CONSENT.version}')`
        : source === "counter"
          ? `Staff Opt-In (${rem.staffName}) → addReminder(source:'counter') + consents('${REMINDER_CONSENT.version}')`
          : `Box→Edge reminder.add (source:'forms') • Box keeps NO copy`,
      signalColor: 0x0ea5e9,
    });
    this.emit("state", {});

    return {
      ok: true,
      reminder: rem,
      message: `We will send one text message about 30 days before ${this.formatMonthName(month)} starts, and again each year. Reply STOP to any message to stop.`,
    };
  }

  /** Send an SMS to any mobile number (standalone or lobby customer) */
  sendSmsToMobile(mobile, kind, values = {}, meta = {}) {
    const phoneRef = this.getOrCreateStandalonePhone(mobile);
    if (phoneRef.kind === "customer") {
      return this.sendEdgeSms(phoneRef.record.id, kind, values, meta);
    }

    const rec = phoneRef.record;
    if (this.isStopped(mobile) && !meta.isHelp) {
      this.edgeStats.stoppedBlocked++;
      this.logEvent({
        category: "compliance",
        source: "edge_sms",
        target: mobile,
        title: `Edge Blocked SMS (${kind}) → ${rec.phoneDisplay}`,
        detail: `${rec.phoneDisplay} is in stops table — send refused before carrier`,
        rule: "src/edge/texts/send.ts: isStopped() === true → { sent: false, reason: 'stopped' }",
        signalColor: 0xef4444,
      });
      this.emit("state", {});
      return { sent: false, reason: "stopped" };
    }

    const body = meta.rawBody || fillWords(this.words[kind] || DEFAULT_WORDS[kind], { agency: this.agencyName, ...values });
    const segments = countSmsSegments(body);
    this.edgeStats.outboundCount++;
    this.edgeStats.totalSegments += segments;
    this.edgeStats.estimatedCostUsd += segments * AGENCY_CONFIG.twilioRatePerSegment;

    const msg = {
      id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      direction: "outbound",
      kind,
      body,
      segments,
      ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      rule: meta.rule || `Edge.send('${kind}')`,
    };
    rec.messages.push(msg);

    this.logEvent({
      category: "sms",
      source: "edge_sms",
      target: mobile,
      title: `Edge SMS [${kind}] → ${rec.phoneDisplay} (${segments} seg)`,
      detail: body,
      rule: msg.rule,
      signalColor: meta.signalColor || 0x0ea5e9,
    });
    this.emit("state", {});
    return { sent: true, msg };
  }

  /** Inbound SMS reply from ANY mobile number (standalone reminder phone OR lobby customer) */
  receiveSmsFromMobile(mobile, rawBody) {
    const phoneRef = this.getOrCreateStandalonePhone(mobile);
    if (phoneRef.kind === "customer") {
      return this.receiveCustomerSms(phoneRef.record.id, rawBody);
    }

    const rec = phoneRef.record;
    const body = String(rawBody || "").trim();
    if (!body) return null;

    const segments = countSmsSegments(body);
    this.edgeStats.inboundCount++;
    this.edgeStats.totalSegments += segments;
    this.edgeStats.estimatedCostUsd += segments * 0.0083;

    rec.messages.push({
      id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      direction: "inbound",
      kind: "reply",
      body,
      segments,
      ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });

    const kind = parseReply(body);
    this.logEvent({
      category: "sms",
      source: mobile,
      target: "edge_sms",
      title: `Inbound SMS ← ${rec.phoneDisplay}: "${body}"`,
      detail: `parseReply() → '${kind}'`,
      rule: `src/edge/texts/inbound.ts: parseReply("${body}") === '${kind}'`,
      signalColor: 0x22c55e,
    });

    if (kind === "stop") {
      this.stoppedMobiles.add(mobile);
      let stoppedRem = 0;
      for (const r of this.reminders) {
        if (r.mobile === mobile && !r.stoppedAt) {
          r.stoppedAt = new Date().toISOString();
          stoppedRem++;
        }
      }
      this.logEvent({
        category: "compliance",
        source: mobile,
        target: "edge_sms",
        title: `STOP Recorded for ${rec.phoneDisplay} (${stoppedRem} reminder(s) stopped)`,
        detail: "addStop() + stopRemindersOf() — all future texts halted immediately",
        rule: "EdgeLine.reply('stop') → addStop + stopRemindersOf",
        signalColor: 0xef4444,
      });
      this.emit("state", {});
      return "stop";
    }

    if (kind === "help") {
      this.sendSmsToMobile(mobile, "help", {}, {
        isHelp: true,
        rawBody: `${AGENCY_CONFIG.name}: yearly tag renewal reminders from (405) 341-1400. Reply STOP to stop all messages, or call (405) 341-1400 for help.`,
        rule: "EdgeLine.reply('help')",
      });
      return "help";
    }

    this.emit("state", {});
    return kind;
  }

  clearStopByMobileForDemo(mobile) {
    this.stoppedMobiles.delete(mobile);
    for (const r of this.reminders) {
      if (r.mobile === mobile) r.stoppedAt = null;
    }
    this.logEvent({
      category: "compliance",
      source: "edge_sms",
      target: mobile,
      title: `Demo Reset: Cleared STOP for ${formatMobileDisplay(mobile)}`,
      detail: "Re-enabled reminder texts for demonstration testing",
      rule: "DEMO_ONLY: clearStop()",
      signalColor: 0x22c55e,
    });
    this.emit("state", {});
  }

  /** Exact Box→Edge reminder.add (only 3 values cross the link: mobile, month, label — Box keeps no copy!) */
  addReminderFromBox(customerId, monthYm, label, source = "forms") {
    const cust = this.customers.get(customerId);
    if (!cust) return null;
    const res = this.addReminderSignup({
      mobileRaw: cust.mobile,
      month: monthYm,
      label: String(label || "Vehicle").slice(0, 20),
      consentChecked: true,
      source,
    });
    return res.ok ? res.reminder : null;
  }

  /** Exact sendDueReminders({ ignoreHours: true }) from ../tags-src/src/edge/reminders.ts */
  sendDueRemindersNow() {
    let sent = 0;
    let skippedStopped = 0;
    this.logEvent({
      category: "reminder",
      source: "edge_sms",
      target: "edge_sms",
      title: "Edge Scheduler: Send Due Reminders Now (ignoreHours: true)",
      detail: "Runs every 10 min (9:00 AM–8:00 PM) on Edge DB only — works with or without Lobby Line",
      rule: "src/edge/reminders.ts: sendDueReminders({ ignoreHours: true })",
      signalColor: 0x0ea5e9,
    });

    for (const rem of this.reminders) {
      if (rem.stoppedAt || this.isStopped(rem.mobile)) {
        skippedStopped++;
        this.logEvent({
          category: "compliance",
          source: "edge_sms",
          target: rem.mobile,
          title: `Reminder Skipped (STOP): ${rem.label}`,
          detail: `${formatMobileDisplay(rem.mobile)} is stopped — no renewal SMS sent`,
          rule: "reminders.ts: stopped_at != NULL → SKIP",
          signalColor: 0xef4444,
        });
        continue;
      }

      const res = this.sendSmsToMobile(rem.mobile, "reminder", {
        label: rem.label,
        month: this.formatMonthName(rem.month),
      }, {
        rule: `sendDueReminders() → month ${rem.month} → +12m (${this.addMonthsYm(rem.month, 12)})`,
        signalColor: 0x0ea5e9,
      });

      if (res.sent) {
        rem.lastSentAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        rem.month = this.addMonthsYm(rem.month, 12); // exact +12 month annual roll!
        sent++;
      }
    }

    this.emit("state", {});
    return { sent, skippedStopped };
  }

  runNightlyBackup() {
    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    this.backupState.lastRun = `Just now (${now})`;
    this.backupState.sizeMb = Number((18.4 + this.tickets.length * 0.12).toFixed(1));
    this.logEvent({
      category: "backup",
      source: "mini_pc",
      target: "mini_pc",
      title: `Nightly Encrypted Backup Complete (${this.backupState.sizeMb} MB)`,
      detail: "Box SQLite snapshot encrypted with restic → off-site backup. Tailscale remote admin online.",
      rule: "restic backup (Box SQLite + audit log) • Tailscale wg0 OK",
      signalColor: 0x14b8a6,
    });
    this.emit("state", {});
  }

  // =========================================================================
  // 5. WEB AGENT (/station) & FULL ADMIN PANEL (/admin/*) ACTIONS
  //    100% browser-based alternative to ESP32 call pads and the wall dial!
  // =========================================================================

  getScreenName(ticket) {
    if (!ticket) return "";
    return ticket.nameHidden ? `Ticket #${ticket.number}` : ticket.shortName;
  }

  recordWaitChange(text, by) {
    const atText = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    this.waitChanges.unshift({ atText, text, by });
    if (this.waitChanges.length > 20) this.waitChanges.pop();
  }

  /** Web alternative to CrowPanel Wall Dial — POST /admin/wait/posted */
  adminPostWait(minutes, by = "Admin web (/admin/wait)") {
    const clamped = Math.max(WAIT_MIN, Math.min(WAIT_MAX, roundToFive(Number(minutes) || 0)));
    const confirmed = this.dial.postedMinutes === clamped;
    this.dial.postedMinutes = clamped;
    this.dial.postedAtMs = this.clockMs;
    this.dial.pendingMinutes = null;
    this.flashDial(`Posted ${clamped}m`);
    this.recordWaitChange(confirmed ? `Confirmed ${clamped} minutes` : `Posted ${clamped} minutes`, by);
    this.logEvent({
      category: "dial",
      source: "mini_pc",
      target: "window_sign",
      title: `Web Wait Control → ${confirmed ? "Confirmed" : "Posted"} ${clamped} min`,
      detail: `Updated Lobby TV, Front Window Sign & website directly from browser (no wall dial needed)`,
      rule: `POST /admin/wait/posted { action: '${confirmed ? "confirm" : "post"}', minutes: ${clamped} }`,
      signalColor: 0x22c55e,
    });
    this.broadcastWaitToDisplays();
    this.emit("state", {});
  }

  adminConfirmWait(by = "Admin web (/admin/wait)") {
    if (this.dial.postedMinutes === null) return;
    this.adminPostWait(this.dial.postedMinutes, by);
  }

  adminSetAgencyOpen(open) {
    this.agencyOpen = Boolean(open);
    this.recordWaitChange(this.agencyOpen ? "Marked agency OPEN" : "Marked agency CLOSED", "Admin web (/admin/wait)");
    this.logEvent({
      category: "dial",
      source: "mini_pc",
      target: "window_sign",
      title: `Agency Status → ${this.agencyOpen ? "OPEN" : "CLOSED"}`,
      detail: this.agencyOpen
        ? "Lobby TV, window sign, and website show live wait time"
        : "Public pages & sign show CLOSED with no wait time",
      rule: `Box state.open = ${this.agencyOpen}`,
      signalColor: this.agencyOpen ? 0x22c55e : 0xf59e0b,
    });
    this.broadcastWaitToDisplays();
    this.emit("state", {});
  }

  /** POST /station/:id/return — returns a missed customer to priority #1 front of line */
  stationReturnMissed(stationId, ticketId) {
    const t = this.tickets.find((x) => x.id === ticketId && x.state === "missed");
    if (!t) return null;
    t.state = "waiting";
    t.priority = 1;
    this.logEvent({
      category: "link",
      source: stationId,
      target: "mini_pc",
      title: `Agent Web UI: Returned #${t.number} (${this.getScreenName(t)}) to front of line`,
      detail: "Missed customer checked back in by clerk (priority = 1)",
      rule: `POST /station/${stationId}/return { ticket: '${t.id}' } → priority=1`,
      signalColor: 0x22c55e,
    });
    this.broadcastWaitToDisplays();
    this.emit("state", {});
    return t;
  }

  /** Clerk checks in an online-booked customer who walked in without texting HERE */
  stationCheckInBooked(ticketId) {
    const t = this.tickets.find((x) => x.id === ticketId && x.state === "booked");
    if (!t) return null;
    t.state = "waiting";
    this.logEvent({
      category: "link",
      source: "mini_pc",
      target: "mini_pc",
      title: `Agent Web UI: Checked in online ticket #${t.number} (${this.getScreenName(t)})`,
      detail: "Moved from 'booked' → 'waiting' in the lobby queue",
      rule: `POST /station/checkin { ticket: '${t.id}' } → state='waiting'`,
      signalColor: 0x22c55e,
    });
    this.broadcastWaitToDisplays();
    this.emit("state", {});
    return t;
  }

  /** POST /admin/line/:id/name */
  adminUpdateTicketName(ticketId, firstName, lastName) {
    const t = this.tickets.find((x) => x.id === ticketId);
    if (!t) return;
    const f = String(firstName || "").trim().slice(0, 20);
    const l = String(lastName || "").trim().slice(0, 20);
    if (!f) return;
    t.firstName = f;
    t.lastName = l;
    t.shortName = l ? `${f} ${l[0].toUpperCase()}.` : f;
    this.logEvent({
      category: "link",
      source: "mini_pc",
      target: "display_tv",
      title: `Admin Corrected Name on #${t.number} → ${t.shortName}`,
      detail: "Updated ticket display name on Lobby TV and station pages",
      rule: `POST /admin/line/${t.id}/name`,
      signalColor: 0x3b82f6,
    });
    this.emit("state", {});
  }

  /** POST /admin/line/:id/hide */
  adminToggleTicketHideName(ticketId) {
    const t = this.tickets.find((x) => x.id === ticketId);
    if (!t) return;
    t.nameHidden = !t.nameHidden;
    this.logEvent({
      category: "link",
      source: "mini_pc",
      target: "display_tv",
      title: `Admin ${t.nameHidden ? "Hid" : "Shown"} Name on #${t.number} (TV shows "${this.getScreenName(t)}")`,
      detail: "Privacy toggle for public Lobby TV display",
      rule: `POST /admin/line/${t.id}/hide { hidden: ${t.nameHidden ? 1 : 0} }`,
      signalColor: 0x6366f1,
    });
    this.emit("state", {});
  }

  /** POST /admin/line/:id/remove */
  adminRemoveTicket(ticketId) {
    const t = this.tickets.find((x) => x.id === ticketId);
    if (!t) return;
    if (t.stationId) {
      const st = this.stations.find((s) => s.id === t.stationId);
      if (st && st.activeTicketId === t.id) st.activeTicketId = null;
    }
    t.state = "left";
    t.stationId = null;
    t.stationName = null;
    this.logEvent({
      category: "link",
      source: "mini_pc",
      target: "mini_pc",
      title: `Admin Removed #${t.number} (${t.shortName}) from line`,
      detail: "Ticket marked left; Lobby TV & wait estimate updated",
      rule: `POST /admin/line/${t.id}/remove → state='left'`,
      signalColor: 0xf59e0b,
    });
    this.broadcastWaitToDisplays();
    this.emit("state", {});
  }

  /** POST /admin/texts — validates placeholders and pushes updated words to Edge */
  adminSaveTexts(newAgencyName, newWords) {
    const problems = {};
    const cleanName = String(newAgencyName || "").trim().slice(0, 80);
    if (!cleanName) problems.agencyName = "Write the name of the agency.";

    for (const [kind, allowed] of Object.entries(WORD_PLACEHOLDERS)) {
      const val = String(newWords[kind] ?? "").trim();
      if (!val) {
        problems[kind] = "Write the message text.";
        continue;
      }
      const allowedSet = new Set(allowed);
      const bad = [...val.matchAll(/\{(\w+)\}/g)]
        .map((m) => m[1])
        .filter((name) => !allowedSet.has(name));
      if (bad.length > 0) {
        problems[kind] = `Unknown placeholder: {${bad[0]}}. Allowed: ${allowed.map((a) => `{${a}}`).join(" ")}`;
      }
    }
    if (Object.keys(problems).length > 0) return { ok: false, problems };

    this.agencyName = cleanName;
    for (const kind of Object.keys(WORD_PLACEHOLDERS)) {
      this.words[kind] = String(newWords[kind]).trim().slice(0, 320);
    }
    this.logEvent({
      category: "link",
      source: "mini_pc",
      target: "edge_sms",
      title: "Admin Saved SMS Wording & Agency Name → Pushed to Edge",
      detail: `All future text messages use the updated templates (agency: "${this.agencyName}")`,
      rule: "POST /admin/texts → Box→Edge state.words",
      signalColor: 0x7c3aed,
    });
    this.emit("state", {});
    return { ok: true };
  }

  /** POST /admin/hours */
  adminSaveHours(updatedRows) {
    this.hours = updatedRows.map((r) => ({ ...r }));
    this.logEvent({
      category: "link",
      source: "mini_pc",
      target: "edge_sms",
      title: "Admin Saved Office Hours → Synced to Kiosk, TV & Website",
      detail: this.hours.filter((h) => h.open).map((h) => `${h.name.slice(0, 3)} ${h.from}–${h.to}`).join(", "),
      rule: "POST /admin/hours → audit log + Box→Edge state.hours",
      signalColor: 0x3b82f6,
    });
    this.emit("state", {});
  }

  /** POST /admin/delivery */
  adminSetDeliveryMode(mode) {
    this.deliveryMode = mode === "pdf" ? "pdf" : "print";
    this.logEvent({
      category: "printer",
      source: "mini_pc",
      target: "counter_printer",
      title: `Admin Delivery Mode → ${this.deliveryMode === "print" ? "Send forms directly to counter printer" : "Make a PDF file"}`,
      detail: this.deliveryMode === "print"
        ? "Zero PDF files kept on disk; counter printer outputs forms directly"
        : "Customer receives a temporary PDF download link while printer is offline",
      rule: `POST /admin/delivery { delivery: '${this.deliveryMode}' }`,
      signalColor: 0x10b981,
    });
    this.emit("state", {});
  }

  /** POST /admin/forms/:id/visible */
  adminToggleFormVisible(formId) {
    const f = this.formCatalog.find((x) => x.id === formId);
    if (!f) return;
    f.visible = !f.visible;
    this.logEvent({
      category: "forms",
      source: "mini_pc",
      target: "mini_pc",
      title: `Admin Form ${f.id} → ${f.visible ? "Visible" : "Hidden"}`,
      detail: f.visible ? "Available to customers on form tablets" : "Removed from customer form flows until re-enabled",
      rule: `POST /admin/forms/${f.id}/visible { visible: ${f.visible ? 1 : 0} }`,
      signalColor: 0x10b981,
    });
    this.emit("state", {});
  }

  /** Admin "Make again" reprint verification */
  adminReprintRecord(recordId) {
    const rec = this.completedRecords.find((r) => r.id === recordId);
    if (!rec) return;
    this.logEvent({
      category: "printer",
      source: "mini_pc",
      target: "counter_printer",
      title: `Admin Reprinted ${rec.flowName} (${rec.customerName})`,
      detail: `Re-filled from saved answers • SHA-256 ${rec.sha256}… matched original signed bytes ✓`,
      rule: `POST /admin/records/${rec.id}/again → sha256 verified`,
      signalColor: 0x10b981,
    });
    this.emit("state", {});
  }

  /** POST /admin/devices/:id/revoke & /espnow */
  adminToggleDeviceRevoke(deviceId) {
    const dev = this.devices.find((d) => d.id === deviceId);
    if (!dev) return;
    dev.revoked = !dev.revoked;
    if (dev.revoked) dev.espnow = null;
    this.logEvent({
      category: "espnow",
      source: "mini_pc",
      target: "mini_pc",
      title: `Admin ${dev.revoked ? "Revoked" : "Restored"} Device: ${dev.name}`,
      detail: dev.revoked ? "Token & ESP-NOW pairing removed immediately" : "Device token re-activated for demonstration",
      rule: `POST /admin/devices/${dev.id}/${dev.revoked ? "revoke" : "restore"}`,
      signalColor: dev.revoked ? 0xef4444 : 0x22c55e,
    });
    this.emit("state", {});
  }

  adminSetEspnowChannel(channel) {
    const ch = Math.max(1, Math.min(13, Number(channel) || 1));
    this.espnowChannel = ch;
    this.logEvent({
      category: "espnow",
      source: "mini_pc",
      target: "mini_pc",
      title: `Admin Set ESP-NOW Channel → ${ch}`,
      detail: "Gateway updated; paired ESP32 devices need 'set channel' to reconnect",
      rule: `POST /admin/espnow/channel { channel: ${ch} }`,
      signalColor: 0x7c3aed,
    });
    this.emit("state", {});
  }

  adminMarkAlarmSeen(alarmId) {
    const a = this.alarms.find((x) => x.id === alarmId);
    if (!a || a.seenAt) return;
    a.seenAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    this.emit("state", {});
  }
}
