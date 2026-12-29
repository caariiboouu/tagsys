/**
 * Broadway Tag Agency — Core Operations, SMS & Hardware Logic Engine
 *
 * Pure ES module with zero DOM dependencies. The interactive demonstration
 * runs this exact decision logic to determine:
 *   - Inbound/outbound Twilio Hosted SMS routing on (405) 341-1400
 *   - Advanced Opt-Out compliance (STOP / START / HELP)
 *   - Self-serve RENEW opt-in and monthly renewal reminder batching
 *   - Check-in / waitlist queue & form-link dispatch
 *   - Shared clerk ticket lifecycle & 1-click snippets
 *   - ESP32 rotary dial & clerk desk module hardware commands
 */

export const AGENCY_CONFIG = {
  name: "Broadway Tag Agency",
  address: "3900 S Broadway, Ste 2E, Edmond, OK 73013",
  phone: "(405) 341-1400",
  e164: "+14053411400",
  carrier: "Cox Business VoiceManager (Voice) + Twilio Hosted SMS (LOA)",
  formsUrl: "./forms-app/index.html",
  formsDisplayUrl: "io.cuthriell.com/tagsys/forms-app/",
  hours: "Mon–Fri 8:30 AM – 5:30 PM, Sat 9:00 AM – 1:00 PM",
  twilioRatePerSegment: 0.0128, // ~$0.0083 Twilio + ~$0.0045 carrier pass-through
};

export const SNIPPETS = {
  "/forms": {
    label: "Send Title Forms Link",
    body: `Fill out Oklahoma Forms 701-6 & 722-1 on your phone (nothing is stored on our server): ${AGENCY_CONFIG.formsDisplayUrl}`,
    attachesForm: true,
  },
  "/title-docs": {
    label: "Title Transfer Checklist",
    body: "For a title transfer, please bring: (1) signed title, (2) valid Oklahoma driver license, (3) current proof of insurance, and (4) bill of sale / lien info if applicable.",
    attachesForm: false,
  },
  "/ready": {
    label: "Paperwork / Tag Ready",
    body: "Good news from Broadway Tag Agency! Your paperwork is ready for pickup at 3900 S Broadway, Ste 2E. Walk right up to Window 1 when you arrive.",
    attachesForm: false,
  },
  "/hours": {
    label: "Hours & Location",
    body: `Broadway Tag Agency is open ${AGENCY_CONFIG.hours} at ${AGENCY_CONFIG.address}. Walk-ins welcome!`,
    attachesForm: false,
  },
};

export const EQUIPMENT_CATALOG = {
  mini_pc: {
    id: "mini_pc",
    name: "Dell OptiPlex Micro Server + UPS",
    shortName: "Mini PC Server",
    category: "Core Compute",
    specs: "Dell OptiPlex 7010/7020 Micro • Intel Core i5 • 16 GB RAM • NVMe SSD • CyberPower EC650LCD UPS",
    role: "Runs the local queue/check-in state, renewal reminder scheduler, ESP32 MQTT/HTTP bridge, Cloudflare Tunnel, Tailscale remote admin, and nightly encrypted off-site backups.",
    cost: "~$540–$600 brand new w/ factory warranty + UPS",
    metrics: { ram: "2.4 / 16 GB", cpu: "6%", backup: "Nightly 02:00 OK", tailscale: "Connected" },
  },
  esp32_dial: {
    id: "esp32_dial",
    name: "ESP32 Rotary Dial Controller",
    shortName: "ESP32 Dial",
    category: "Front Desk Hardware",
    specs: "ESP32-S3 + Round OLED Rotary Encoder • Wi-Fi/MQTT to Mini PC",
    role: "Tactile front-desk dial for the agency manager: rotate to browse active waiting tickets or queue modes, press to summon a ticket, trigger a recall alert, or toggle lobby rush mode.",
    cost: "~$25–$35 assembled",
    metrics: { link: "Wi-Fi -48 dBm", mode: "Queue Select", firmware: "v1.4.2" },
  },
  clerk_esp_1: {
    id: "clerk_esp_1",
    name: "Clerk 1 ESP32 Ticket Module (Window 1)",
    shortName: "Clerk 1 ESP32",
    category: "Clerk Station Hardware",
    specs: "ESP32 + 1.3\" OLED + 3 Physical Tactile Keys (NEXT / RECALL / DONE)",
    role: "Sits beside Clerk 1's keyboard. One physical tap calls the next customer, flashes the lobby Display TV, and fires the Twilio 'Head to Window 1' SMS without leaving Service Oklahoma software.",
    cost: "~$20 per station",
    metrics: { clerk: "Heather (Win 1)", state: "Ready", wifi: "Online" },
  },
  clerk_esp_2: {
    id: "clerk_esp_2",
    name: "Clerk 2 ESP32 Ticket Module (Window 2)",
    shortName: "Clerk 2 ESP32",
    category: "Clerk Station Hardware",
    specs: "ESP32 + 1.3\" OLED + 3 Physical Tactile Keys (NEXT / RECALL / DONE)",
    role: "Dedicated hardware ticket control for Window 2. Syncs live with the shared browser ticket queue so clerks never double-call a customer.",
    cost: "~$20 per station",
    metrics: { clerk: "Jordan (Win 2)", state: "Ready", wifi: "Online" },
  },
  clerk_esp_3: {
    id: "clerk_esp_3",
    name: "Clerk 3 ESP32 Ticket Module (Window 3)",
    shortName: "Clerk 3 ESP32",
    category: "Clerk Station Hardware",
    specs: "ESP32 + 1.3\" OLED + 3 Physical Tactile Keys (NEXT / RECALL / DONE)",
    role: "Dedicated hardware ticket control for Window 3. Supports title transfers, renewals, and SMS support follow-ups seamlessly.",
    cost: "~$20 per station",
    metrics: { clerk: "Maya (Win 3)", state: "Ready", wifi: "Online" },
  },
  display_tv: {
    id: "display_tv",
    name: "Lobby Display TV",
    shortName: "Display TV",
    category: "Lobby Signage",
    specs: "43\"–50\" Wall TV driven via Mini PC HDMI / browser kiosk view",
    role: "Displays NOW SERVING ticket numbers & window assignments, live wait queue, estimated wait time, and SMS keywords (CHECKIN / RENEW) for (405) 341-1400.",
    cost: "~$220–$300",
    metrics: { resolution: "1080p60", status: "Live Feed", nowServing: "—" },
  },
  kiosk_tablet: {
    id: "kiosk_tablet",
    name: "Lobby Check-In Kiosk Tablet",
    shortName: "Kiosk Tablet",
    category: "Lobby Hardware",
    specs: "10\"–11\" Tablet on weighted floor/counter stand • Kiosk browser mode",
    role: "Walk-in customers tap their service type & enter their phone number (or scan QR). Assigns a ticket number (A-101) and asks Mini PC to text them their place in line + forms link.",
    cost: "~$180–$260 w/ stand",
    metrics: { mode: "Kiosk Locked", checkinsToday: "0" },
  },
  form_tablet_1: {
    id: "form_tablet_1",
    name: "Form Entry Tablet #1 (Lobby Bar)",
    shortName: "Form Tablet #1",
    category: "Customer Form Station",
    specs: "10\" Tablet • Loads local client-side Oklahoma 701-6 & 722-1 app",
    role: "Lets walk-in customers fill out Service Oklahoma title forms in one pass while waiting. Zero server PII storage—generates ready-to-print flattened PDFs.",
    cost: "~$150–$200",
    metrics: { app: "701-6 & 722-1", privacy: "Client-side only" },
  },
  form_tablet_2: {
    id: "form_tablet_2",
    name: "Form Entry Tablet #2 (Lobby Bar)",
    shortName: "Form Tablet #2",
    category: "Customer Form Station",
    specs: "10\" Tablet • Loads local client-side Oklahoma 701-6 & 722-1 app",
    role: "Second self-serve lobby station so multiple title customers can prepare paperwork simultaneously during end-of-month rush.",
    cost: "~$150–$200",
    metrics: { app: "701-6 & 722-1", privacy: "Client-side only" },
  },
  form_tablet_3: {
    id: "form_tablet_3",
    name: "Form Entry Tablet #3 (Counter Assist)",
    shortName: "Form Tablet #3",
    category: "Customer Form Station",
    specs: "10\" Tablet • Counter-side form station",
    role: "Hand-off tablet near the service counter for customers who need quick clerk guidance while finishing 701-6 / 722-1 fields.",
    cost: "~$150–$200",
    metrics: { app: "701-6 & 722-1", privacy: "Client-side only" },
  },
  cox_phone: {
    id: "cox_phone",
    name: "Cox Business Voice Desk Phone",
    shortName: "Cox Desk Phone",
    category: "Existing Voice System",
    specs: "Existing Cox Business VoiceManager on (405) 341-1400 (Untouched)",
    role: "Voice calls stay 100% on Cox Business. Only SMS/MMS is hosted on Twilio via LOA—zero disruption to current office phone lines.",
    cost: "$0 change (existing)",
    metrics: { voice: "Cox VoiceManager", sms: "Twilio Hosted LOA" },
  },
};

const OPT_OUT_KEYWORDS = new Set(["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"]);
const OPT_IN_KEYWORDS = new Set(["START", "UNSTOP", "YES", "RESUME"]);
const HELP_KEYWORDS = new Set(["HELP", "INFO"]);

export function countSmsSegments(text) {
  if (!text) return 1;
  const isUnicode = /[^\x00-\x7F]/.test(text);
  const singleLimit = isUnicode ? 70 : 160;
  const multiLimit = isUnicode ? 67 : 153;
  if (text.length <= singleLimit) return 1;
  return Math.ceil(text.length / multiLimit);
}

export class AgencyEngine {
  constructor() {
    this.listeners = new Set();
    this.reset();
  }

  reset() {
    this.simMonthIndex = 0; // 0 = Jan, 1 = Feb, etc.
    this.monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ];
    this.nextTicketSeq = 101;
    this.nextCaseId = 1;
    this.nextEventId = 1;

    this.clerks = [
      { id: "clerk_esp_1", windowNum: 1, name: "Heather", status: "ready", activeCaseId: null },
      { id: "clerk_esp_2", windowNum: 2, name: "Jordan", status: "ready", activeCaseId: null },
      { id: "clerk_esp_3", windowNum: 3, name: "Maya", status: "ready", activeCaseId: null },
    ];

    this.dial = {
      selectedIndex: 0,
      mode: "CALL_NEXT", // CALL_NEXT | RECALL | RUSH_MODE
      rushMode: false,
      angle: 0,
    };

    this.twilioStats = {
      inboundCount: 0,
      outboundCount: 0,
      blockedOptOutCount: 0,
      totalSegments: 0,
      estimatedCostUsd: 0,
    };

    this.backupState = {
      lastRun: "Today 02:00 AM",
      destination: "Backblaze B2 (Encrypted restic)",
      sizeMb: 18.4,
      status: "Healthy",
      tailscale: "Online (100.82.14.9)",
    };

    this.customers = new Map();
    this.cases = [];
    this.tickets = []; // Shared SMS support tickets (New -> Assigned -> Waiting -> Resolved)
    this.events = []; // Audit / webhook / hardware signal log

    this.seedInitialCustomers();
    this.emit("reset", {});
  }

  seedInitialCustomers() {
    const initial = [
      {
        id: "cust_sarah",
        name: "Sarah Miller",
        phone: "(405) 555-0142",
        vehicle: "2022 Honda CR-V",
        serviceType: "Title Transfer (701-6 + 722-1)",
        renewalMonth: 1, // February
        renewalOptIn: true,
        optedOut: false,
        color: 0x3b82f6,
      },
      {
        id: "cust_marcus",
        name: "Marcus Taylor",
        phone: "(405) 555-0188",
        vehicle: "2019 Ford F-150",
        serviceType: "Annual Tag Renewal",
        renewalMonth: 1, // February
        renewalOptIn: true,
        optedOut: false,
        color: 0x10b981,
      },
      {
        id: "cust_elena",
        name: "Elena Brooks",
        phone: "(405) 555-0194",
        vehicle: "2024 Toyota RAV4",
        serviceType: "Out-of-State Title + Tag",
        renewalMonth: 2, // March
        renewalOptIn: false,
        optedOut: false,
        color: 0xf59e0b,
      },
      {
        id: "cust_dave",
        name: "Dave Kowalski",
        phone: "(405) 555-0163",
        vehicle: "2020 Subaru Outback",
        serviceType: "Annual Tag Renewal",
        renewalMonth: 1, // February (used to prove STOP opt-out skips him!)
        renewalOptIn: true,
        optedOut: false,
        color: 0x8b5cf6,
      },
    ];

    for (const c of initial) {
      this.customers.set(c.id, {
        ...c,
        messages: [],
        formInitiated: false,
        formSource: null,
        formStatus: "not_started", // not_started | initiated | completed
      });
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(type, payload) {
    for (const fn of this.listeners) {
      fn(type, payload, this);
    }
  }

  logEvent({ category, source, target, title, detail, rule, signalColor }) {
    const evt = {
      id: this.nextEventId++,
      ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      category, // sms | hardware | queue | form | cron | compliance | backup
      source,
      target,
      title,
      detail,
      rule: rule || null,
      signalColor: signalColor || 0x38bdf8,
    };
    this.events.unshift(evt);
    if (this.events.length > 80) this.events.pop();
    this.emit("event", evt);
    return evt;
  }

  getCustomer(customerId) {
    return this.customers.get(customerId);
  }

  getCustomerList() {
    return Array.from(this.customers.values());
  }

  getActiveQueueCases() {
    return this.cases.filter((c) => !["done", "cancelled"].includes(c.stage));
  }

  getWaitingCases() {
    return this.cases.filter((c) => ["checked_in", "filling_forms", "waiting"].includes(c.stage));
  }

  getEstimatedWaitMinutes() {
    const waiting = this.getWaitingCases().length;
    return Math.max(2, waiting * 4);
  }

  /**
   * Core Outbound SMS Dispatcher — enforces Twilio Advanced Opt-Out
   */
  sendOutboundSms(customerId, body, meta = {}) {
    const cust = this.customers.get(customerId);
    if (!cust) return { ok: false, reason: "unknown_customer" };

    // REAL COMPLIANCE LOGIC: Twilio Messaging Service Advanced Opt-Out blocks sends to opted-out numbers
    if (cust.optedOut && !meta.isComplianceResponse) {
      this.twilioStats.blockedOptOutCount++;
      this.logEvent({
        category: "compliance",
        source: "mini_pc",
        target: customerId,
        title: `Twilio Blocked SMS → ${cust.name}`,
        detail: `Number ${cust.phone} is opted out (STOP). Delivery prevented before carrier handoff.`,
        rule: "TWILIO_ADVANCED_OPTOUT_BLOCK (Error 21610)",
        signalColor: 0xef4444,
      });
      this.emit("state", {});
      return { ok: false, reason: "opted_out" };
    }

    const segments = countSmsSegments(body);
    const cost = segments * AGENCY_CONFIG.twilioRatePerSegment;
    this.twilioStats.outboundCount++;
    this.twilioStats.totalSegments += segments;
    this.twilioStats.estimatedCostUsd += cost;

    const msg = {
      id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      direction: "outbound",
      from: AGENCY_CONFIG.phone,
      to: cust.phone,
      body,
      ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      segments,
      cost,
      rule: meta.rule || "TWILIO_API_SEND",
      attachesForm: Boolean(meta.attachesForm),
      sourceLabel: meta.sourceLabel || "Twilio Hosted SMS",
    };
    cust.messages.push(msg);

    if (meta.attachesForm && cust.formStatus === "not_started") {
      cust.formInitiated = true;
      cust.formSource = meta.formSource || "SMS Link";
      cust.formStatus = "initiated";
    }

    this.logEvent({
      category: "sms",
      source: meta.originNode || "mini_pc",
      target: customerId,
      title: `SMS Sent → ${cust.name} (${segments} seg)`,
      detail: body,
      rule: msg.rule,
      signalColor: meta.signalColor || 0x38bdf8,
    });

    this.emit("sms", { customerId, msg });
    this.emit("state", {});
    return { ok: true, msg };
  }

  /**
   * Core Inbound SMS Webhook Handler — actual keyword & ticket routing logic
   */
  receiveInboundSms(customerId, rawBody) {
    const cust = this.customers.get(customerId);
    if (!cust) return null;
    const body = (rawBody || "").trim();
    if (!body) return null;

    const segments = countSmsSegments(body);
    this.twilioStats.inboundCount++;
    this.twilioStats.totalSegments += segments;
    this.twilioStats.estimatedCostUsd += segments * 0.0083;

    const msg = {
      id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      direction: "inbound",
      from: cust.phone,
      to: AGENCY_CONFIG.phone,
      body,
      ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      segments,
      rule: "TWILIO_INBOUND_WEBHOOK",
    };
    cust.messages.push(msg);

    this.logEvent({
      category: "sms",
      source: customerId,
      target: "mini_pc",
      title: `Inbound SMS ← ${cust.name}`,
      detail: body,
      rule: `POST /webhooks/twilio/sms From=${cust.phone}`,
      signalColor: 0x22c55e,
    });

    const upper = body.toUpperCase().replace(/[^A-Z0-9]/g, "");

    // 1. STOP / Opt-out (handled natively by Twilio Advanced Opt-Out + synced to Renewal DB)
    if (OPT_OUT_KEYWORDS.has(upper)) {
      cust.optedOut = true;
      cust.renewalOptIn = false;
      this.sendOutboundSms(
        customerId,
        "You have been unsubscribed from Broadway Tag Agency texts. No more messages will be sent. Reply START anytime to re-subscribe.",
        {
          isComplianceResponse: true,
          rule: "TWILIO_OPTOUT_SYNC → renewal_db.opt_in = false",
          sourceLabel: "Twilio Advanced Opt-Out",
          signalColor: 0xef4444,
        }
      );
      this.emit("state", {});
      return { handledBy: "opt_out" };
    }

    // 2. START / Opt back in
    if (OPT_IN_KEYWORDS.has(upper)) {
      cust.optedOut = false;
      this.sendOutboundSms(
        customerId,
        "Welcome back! Texts from Broadway Tag Agency (405) 341-1400 are re-enabled. Reply RENEW to get annual tag reminders, or text any question.",
        {
          isComplianceResponse: true,
          rule: "TWILIO_OPTIN_RESTORE",
          sourceLabel: "Twilio Advanced Opt-Out",
          signalColor: 0x22c55e,
        }
      );
      this.emit("state", {});
      return { handledBy: "opt_in" };
    }

    // 3. HELP
    if (HELP_KEYWORDS.has(upper)) {
      this.sendOutboundSms(
        customerId,
        `Broadway Tag Agency: ${AGENCY_CONFIG.hours}, ${AGENCY_CONFIG.address}. Call ${AGENCY_CONFIG.phone} or reply with a question. Reply STOP to opt out.`,
        {
          isComplianceResponse: true,
          rule: "TWILIO_HELP_KEYWORD",
          sourceLabel: "Twilio Auto-Responder",
        }
      );
      this.emit("state", {});
      return { handledBy: "help" };
    }

    // 4. RENEW — Self-serve renewal reminder opt-in
    if (upper === "RENEW") {
      cust.optedOut = false;
      cust.renewalOptIn = true;
      const monthName = this.monthNames[cust.renewalMonth];
      this.sendOutboundSms(
        customerId,
        `You're enrolled in Broadway Tag Agency annual renewal reminders for your ${cust.vehicle} (due ${monthName}). We'll text you 30 days ahead. Reply STOP anytime to opt out.`,
        {
          rule: `KEYWORD_RENEW → renewal_db.upsert(month=${monthName})`,
          sourceLabel: "Renewal Enrollment Bot",
          signalColor: 0x10b981,
        }
      );
      this.emit("state", {});
      return { handledBy: "renew" };
    }

    // 5. CHECKIN — Remote SMS Check-In (QLess-style on Broadway's own number)
    if (upper === "CHECKIN" || upper === "LINE" || upper === "WAITLIST") {
      const kase = this.checkInCustomer(customerId, {
        channel: "SMS CHECKIN",
        serviceType: cust.serviceType,
        needsForms: cust.serviceType.toLowerCase().includes("title"),
      });
      this.emit("state", {});
      return { handledBy: "checkin", case: kase };
    }

    // 6. FORMS — Instant self-serve title form link
    if (upper === "FORMS" || upper === "TITLE") {
      this.sendOutboundSms(customerId, SNIPPETS["/forms"].body, {
        rule: "KEYWORD_FORMS → send_client_pdf_link",
        attachesForm: true,
        formSource: "SMS Keyword FORMS",
        sourceLabel: "Auto Form Link",
      });
      this.emit("state", {});
      return { handledBy: "forms" };
    }

    // 7. Anything else -> Open or update Shared Clerk Support Ticket!
    let ticket = this.tickets.find((t) => t.customerId === customerId && t.status !== "resolved");
    const isNewTicket = !ticket;
    if (!ticket) {
      ticket = {
        id: `T-${200 + this.tickets.length + 1}`,
        customerId,
        customerName: cust.name,
        phone: cust.phone,
        subject: body.length > 48 ? `${body.slice(0, 48)}…` : body,
        status: "new", // new | assigned | waiting | resolved
        assignedClerkId: null,
        notes: [],
        createdAt: msg.ts,
        updatedAt: msg.ts,
      };
      this.tickets.unshift(ticket);
    } else {
      ticket.updatedAt = msg.ts;
      if (ticket.status === "waiting") ticket.status = "assigned";
    }

    this.logEvent({
      category: "queue",
      source: "mini_pc",
      target: ticket.assignedClerkId || "clerk_esp_1",
      title: isNewTicket
        ? `New Ticket ${ticket.id} opened for ${cust.name}`
        : `Ticket ${ticket.id} updated by ${cust.name}`,
      detail: `"${body}" routed to shared clerk queue (2–5 clerks)`,
      rule: isNewTicket ? "ROUTE_TO_SHARED_TICKET_QUEUE (Status: NEW)" : "REOPEN_ACTIVE_TICKET",
      signalColor: 0xf59e0b,
    });

    // Send instant auto-acknowledgment on brand-new tickets so customer feels heard (QLess bar!)
    if (isNewTicket) {
      this.sendOutboundSms(
        customerId,
        `Thanks for texting Broadway Tag Agency! Ticket ${ticket.id} is in our clerk queue and a team member will reply shortly. Need title forms while you wait? ${AGENCY_CONFIG.formsDisplayUrl}`,
        {
          rule: "AUTO_ACK_NEW_TICKET",
          attachesForm: true,
          formSource: "Ticket Auto-Ack SMS",
          sourceLabel: "Shared Inbox Auto-Ack",
          signalColor: 0xf59e0b,
        }
      );
    }

    this.emit("state", {});
    return { handledBy: "ticket", ticket };
  }

  /**
   * Check-In a Customer via Lobby Kiosk Tablet or SMS CHECKIN
   */
  checkInCustomer(customerId, opts = {}) {
    const cust = this.customers.get(customerId);
    if (!cust) return null;

    // Reuse active case if already in lobby
    const existing = this.cases.find(
      (c) => c.customerId === customerId && !["done", "cancelled"].includes(c.stage)
    );
    if (existing) return existing;

    const ticketCode = `A-${this.nextTicketSeq++}`;
    const channel = opts.channel || "Kiosk Tablet";
    const serviceType = opts.serviceType || cust.serviceType;
    const needsForms = opts.needsForms ?? serviceType.toLowerCase().includes("title");
    const assignedTablet = needsForms
      ? this.pickFreeFormTablet()
      : null;

    const kase = {
      id: `case_${this.nextCaseId++}`,
      ticketCode,
      customerId,
      customerName: cust.name,
      phone: cust.phone,
      vehicle: cust.vehicle,
      serviceType,
      channel,
      needsForms,
      assignedTablet,
      assignedClerkId: null,
      assignedWindow: null,
      stage: "checked_in", // arriving | checked_in | filling_forms | waiting | at_window | done
      createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    this.cases.unshift(kase);

    const waitMins = this.getEstimatedWaitMinutes();
    this.logEvent({
      category: "queue",
      source: channel === "Kiosk Tablet" ? "kiosk_tablet" : customerId,
      target: "mini_pc",
      title: `Check-In ${ticketCode}: ${cust.name} (${channel})`,
      detail: `${serviceType} • Est. wait ~${waitMins} min → Lobby TV updated`,
      rule: `CHECKIN_ASSIGN_TICKET(${ticketCode}) → push(display_tv)`,
      signalColor: 0x38bdf8,
    });

    // Update Lobby Display TV signal
    this.logEvent({
      category: "hardware",
      source: "mini_pc",
      target: "display_tv",
      title: `Display TV Updated (+${ticketCode})`,
      detail: `Added ${ticketCode} to live lobby queue (${this.getWaitingCases().length} waiting)`,
      rule: "WS_BROADCAST /tv/queue",
      signalColor: 0xa855f7,
    });

    // Auto-send SMS confirmation (+ form link if title transfer!)
    const formPart = needsForms
      ? ` Save time by filling Forms 701-6 & 722-1 now: ${AGENCY_CONFIG.formsDisplayUrl}`
      : "";
    this.sendOutboundSms(
      customerId,
      `Broadway Tag Agency: You're checked in as ${ticketCode} (~${waitMins} min wait). Watch the lobby TV or wait for our text when your window is ready.${formPart}`,
      {
        rule: needsForms ? "CHECKIN_SMS + AUTO_ATTACH_701_6_722_1" : "CHECKIN_SMS_CONFIRM",
        attachesForm: needsForms,
        formSource: needsForms ? `${channel} → Auto-SMS` : null,
        originNode: "mini_pc",
        sourceLabel: "Check-In Dispatcher",
      }
    );

    this.emit("case_created", kase);
    this.emit("state", {});
    return kase;
  }

  pickFreeFormTablet() {
    const busy = new Set(
      this.cases
        .filter((c) => c.stage === "filling_forms" && c.assignedTablet)
        .map((c) => c.assignedTablet)
    );
    for (const id of ["form_tablet_1", "form_tablet_2", "form_tablet_3"]) {
      if (!busy.has(id)) return id;
    }
    return "form_tablet_1";
  }

  startFormSession(caseId, source = "Form Tablet") {
    const kase = this.cases.find((c) => c.id === caseId);
    if (!kase) return;
    const cust = this.customers.get(kase.customerId);
    if (!kase.assignedTablet) kase.assignedTablet = this.pickFreeFormTablet();
    kase.stage = "filling_forms";
    if (cust) {
      cust.formInitiated = true;
      cust.formSource = source;
      cust.formStatus = "initiated";
    }
    this.logEvent({
      category: "form",
      source: kase.assignedTablet,
      target: "mini_pc",
      title: `Client Forms Initiated: ${kase.customerName}`,
      detail: `Opened Oklahoma 701-6 & 722-1 on ${kase.assignedTablet.replace("_", " ")} (Zero-Server Client PDF)`,
      rule: "CLIENT_FORM_INIT (No PII transmitted to server)",
      signalColor: 0x10b981,
    });
    this.emit("state", {});
  }

  completeFormSession(caseId) {
    const kase = this.cases.find((c) => c.id === caseId);
    if (!kase) return;
    const cust = this.customers.get(kase.customerId);
    if (cust) cust.formStatus = "completed";
    if (kase.stage === "filling_forms") kase.stage = "waiting";
    this.logEvent({
      category: "form",
      source: kase.assignedTablet || kase.customerId,
      target: "mini_pc",
      title: `Forms 701-6 & 722-1 Ready: ${kase.customerName}`,
      detail: `Flattened PDFs generated locally on device. Customer ready for window call.`,
      rule: "CLIENT_PDF_FLATTENED_LOCAL",
      signalColor: 0x10b981,
    });
    this.emit("state", {});
  }

  /**
   * ESP32 Clerk Station Module — NEXT / CALL / RECALL / DONE
   */
  clerkEspPress(clerkId, button, specificCaseId = null) {
    const clerk = this.clerks.find((c) => c.id === clerkId);
    if (!clerk) return null;

    if (button === "NEXT") {
      // Finish any current case automatically if clerk hits NEXT
      if (clerk.activeCaseId) {
        this.clerkEspPress(clerkId, "DONE");
      }
      const waiting = this.getWaitingCases();
      const targetCase = specificCaseId
        ? waiting.find((c) => c.id === specificCaseId)
        : waiting[waiting.length - 1]; // FIFO oldest waiting

      if (!targetCase) {
        this.logEvent({
          category: "hardware",
          source: clerkId,
          target: "mini_pc",
          title: `${clerk.name} pressed [NEXT] — Queue Empty`,
          detail: `ESP32 OLED displays "No Waiting Tickets"`,
          rule: `MQTT pub esp32/${clerkId}/btn=NEXT`,
          signalColor: 0x94a3b8,
        });
        this.emit("state", {});
        return null;
      }

      targetCase.stage = "at_window";
      targetCase.assignedClerkId = clerk.id;
      targetCase.assignedWindow = clerk.windowNum;
      clerk.status = "serving";
      clerk.activeCaseId = targetCase.id;

      this.logEvent({
        category: "hardware",
        source: clerkId,
        target: "mini_pc",
        title: `ESP32 [NEXT] Window ${clerk.windowNum} → Calling ${targetCase.ticketCode}`,
        detail: `${clerk.name} summoned ${targetCase.customerName}. Pushing update to Display TV & Twilio.`,
        rule: `MQTT esp32/${clerkId}/btn=NEXT → assign(${targetCase.ticketCode}, win=${clerk.windowNum})`,
        signalColor: 0xa855f7,
      });

      this.logEvent({
        category: "hardware",
        source: "mini_pc",
        target: "display_tv",
        title: `Display TV Chime: NOW SERVING ${targetCase.ticketCode} → Window ${clerk.windowNum}`,
        detail: `Highlighted on lobby TV screen`,
        rule: "WS_BROADCAST /tv/now_serving",
        signalColor: 0xa855f7,
      });

      this.sendOutboundSms(
        targetCase.customerId,
        `Broadway Tag Agency: Ticket ${targetCase.ticketCode}, it's your turn! Please head to Window ${clerk.windowNum} (${clerk.name}).`,
        {
          originNode: clerkId,
          rule: `ESP32_CALL_NEXT → TWILIO_WINDOW_ALERT(win=${clerk.windowNum})`,
          sourceLabel: `Window ${clerk.windowNum} ESP32`,
          signalColor: 0x22c55e,
        }
      );

      this.emit("state", {});
      return targetCase;
    }

    if (button === "RECALL") {
      const kase = this.cases.find((c) => c.id === clerk.activeCaseId);
      if (!kase) return null;
      this.logEvent({
        category: "hardware",
        source: clerkId,
        target: "display_tv",
        title: `ESP32 [RECALL] Window ${clerk.windowNum} → ${kase.ticketCode}`,
        detail: `Flashing TV banner & resending SMS reminder to ${kase.customerName}`,
        rule: `MQTT esp32/${clerkId}/btn=RECALL`,
        signalColor: 0xf59e0b,
      });
      this.sendOutboundSms(
        kase.customerId,
        `Reminder from Broadway Tag Agency: Ticket ${kase.ticketCode} is still being called at Window ${clerk.windowNum}.`,
        {
          originNode: clerkId,
          rule: "ESP32_RECALL_ALERT",
          sourceLabel: `Window ${clerk.windowNum} ESP32`,
          signalColor: 0xf59e0b,
        }
      );
      this.emit("state", {});
      return kase;
    }

    if (button === "DONE") {
      const kase = this.cases.find((c) => c.id === clerk.activeCaseId);
      if (!kase) return null;
      kase.stage = "done";
      clerk.status = "ready";
      clerk.activeCaseId = null;

      this.logEvent({
        category: "hardware",
        source: clerkId,
        target: "mini_pc",
        title: `ESP32 [DONE] Window ${clerk.windowNum} completed ${kase.ticketCode}`,
        detail: `${kase.customerName} finished & heading out. Window ${clerk.windowNum} now ready.`,
        rule: `MQTT esp32/${clerkId}/btn=DONE → close_case(${kase.ticketCode})`,
        signalColor: 0x10b981,
      });

      const cust = this.customers.get(kase.customerId);
      if (cust && !cust.renewalOptIn && !cust.optedOut) {
        this.sendOutboundSms(
          kase.customerId,
          `Thanks for visiting Broadway Tag Agency! Reply RENEW if you'd like a free text reminder before your tag expires next year. Reply STOP to opt out.`,
          {
            originNode: "mini_pc",
            rule: "POST_VISIT_RENEW_INVITE",
            sourceLabel: "Post-Visit Follow-Up",
            signalColor: 0x38bdf8,
          }
        );
      }

      this.emit("state", {});
      return kase;
    }

    return null;
  }

  /**
   * ESP32 Rotary Dial — Rotate & Press
   */
  rotateEsp32Dial(delta = 1) {
    const waiting = this.getWaitingCases();
    this.dial.angle = (this.dial.angle + delta * 36) % 360;
    if (waiting.length > 0) {
      this.dial.selectedIndex = (this.dial.selectedIndex + delta + waiting.length) % waiting.length;
    } else {
      this.dial.selectedIndex = 0;
    }
    const sel = waiting[this.dial.selectedIndex];
    this.logEvent({
      category: "hardware",
      source: "esp32_dial",
      target: "mini_pc",
      title: `ESP32 Dial Rotated → ${sel ? `${sel.ticketCode} (${sel.customerName})` : "Idle"}`,
      detail: `Rotary encoder tick (${delta > 0 ? "+1" : "-1"}) updated manager OLED ring`,
      rule: "MQTT esp32/dial/rotate",
      signalColor: 0xf472b6,
    });
    this.emit("state", {});
  }

  pressEsp32Dial() {
    const waiting = this.getWaitingCases();
    const sel = waiting[this.dial.selectedIndex] || waiting[0];
    const freeClerk = this.clerks.find((c) => c.status === "ready") || this.clerks[0];

    if (sel) {
      this.logEvent({
        category: "hardware",
        source: "esp32_dial",
        target: freeClerk.id,
        title: `ESP32 Dial Pressed → Dispatching ${sel.ticketCode} to Window ${freeClerk.windowNum}`,
        detail: `Manager dial routed ${sel.customerName} directly to ${freeClerk.name}`,
        rule: `MQTT esp32/dial/press → dispatch(${sel.ticketCode} → ${freeClerk.id})`,
        signalColor: 0xf472b6,
      });
      return this.clerkEspPress(freeClerk.id, "NEXT", sel.id);
    }

    // If queue empty, toggle Rush Mode on Display TV
    this.dial.rushMode = !this.dial.rushMode;
    this.logEvent({
      category: "hardware",
      source: "esp32_dial",
      target: "display_tv",
      title: `ESP32 Dial Pressed → Lobby Rush Mode ${this.dial.rushMode ? "ON" : "OFF"}`,
      detail: `Display TV banner switched to ${this.dial.rushMode ? "End-of-Month Express Form Prep" : "Standard Walk-In"}`,
      rule: `MQTT esp32/dial/press → rush_mode=${this.dial.rushMode}`,
      signalColor: 0xf472b6,
    });
    this.emit("state", {});
    return null;
  }

  /**
   * Shared Clerk Ticket Actions (Web/Mobile Inbox)
   */
  assignTicket(ticketId, clerkId) {
    const t = this.tickets.find((x) => x.id === ticketId);
    const clerk = this.clerks.find((c) => c.id === clerkId);
    if (!t || !clerk) return;
    t.assignedClerkId = clerkId;
    if (t.status === "new") t.status = "assigned";
    t.updatedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    this.logEvent({
      category: "queue",
      source: clerkId,
      target: "mini_pc",
      title: `${clerk.name} claimed Ticket ${t.id}`,
      detail: `Assigned ${t.customerName}'s SMS thread to Window ${clerk.windowNum}`,
      rule: `TICKET_CLAIM(${t.id}, clerk=${clerk.name})`,
      signalColor: 0x38bdf8,
    });
    this.emit("state", {});
  }

  replyToTicket(ticketId, clerkId, text, opts = {}) {
    const t = this.tickets.find((x) => x.id === ticketId);
    const clerk = this.clerks.find((c) => c.id === clerkId) || this.clerks[0];
    if (!t || !text.trim()) return;
    t.assignedClerkId = clerk.id;
    t.status = opts.nextStatus || "waiting";
    t.updatedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    this.sendOutboundSms(t.customerId, text.trim(), {
      originNode: clerk.id,
      rule: opts.snippetKey ? `TICKET_SNIPPET(${opts.snippetKey})` : `TICKET_REPLY(${t.id})`,
      attachesForm: Boolean(opts.attachesForm),
      formSource: opts.attachesForm ? `${clerk.name} via Ticket ${t.id}` : null,
      sourceLabel: `${clerk.name} (Ticket ${t.id})`,
      signalColor: 0x38bdf8,
    });
    this.emit("state", {});
  }

  resolveTicket(ticketId) {
    const t = this.tickets.find((x) => x.id === ticketId);
    if (!t) return;
    t.status = "resolved";
    t.updatedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    this.logEvent({
      category: "queue",
      source: t.assignedClerkId || "clerk_esp_1",
      target: "mini_pc",
      title: `Ticket ${t.id} Resolved`,
      detail: `Thread archived under ${t.phone} (searchable anytime)`,
      rule: `TICKET_RESOLVE(${t.id})`,
      signalColor: 0x10b981,
    });
    this.emit("state", {});
  }

  /**
   * Monthly Automated Renewal Reminder Scheduler (Cron Job on Mini PC)
   */
  runRenewalReminderBatch(targetMonthIndex = null) {
    if (targetMonthIndex !== null) {
      this.simMonthIndex = targetMonthIndex % 12;
    } else {
      this.simMonthIndex = (this.simMonthIndex + 1) % 12;
    }
    const targetMonth = this.monthNames[this.simMonthIndex];
    const results = { month: targetMonth, sent: 0, skippedOptOut: 0, notDue: 0 };

    this.logEvent({
      category: "cron",
      source: "mini_pc",
      target: "mini_pc",
      title: `Cron Fired: ${targetMonth} Renewal Reminders`,
      detail: `Scanning minimal renewal DB (name, phone, month, opt-in) — zero sensitive title PII stored`,
      rule: `CRON 0 9 1 * * renewal_job.py --month=${targetMonth}`,
      signalColor: 0x0ea5e9,
    });

    for (const cust of this.customers.values()) {
      if (cust.renewalMonth !== this.simMonthIndex) {
        results.notDue++;
        continue;
      }
      if (!cust.renewalOptIn || cust.optedOut) {
        results.skippedOptOut++;
        this.logEvent({
          category: "compliance",
          source: "mini_pc",
          target: cust.id,
          title: `Skipped ${cust.name} (Opted Out / Not Enrolled)`,
          detail: `Compliance check passed: no renewal SMS sent to ${cust.phone}`,
          rule: "RENEWAL_FILTER: opted_out == true → SKIP",
          signalColor: 0xef4444,
        });
        continue;
      }

      const res = this.sendOutboundSms(
        cust.id,
        `Hi ${cust.name.split(" ")[0]}! Your Oklahoma tag renewal for your ${cust.vehicle} is due in ${targetMonth}. Visit Broadway Tag Agency (3900 S Broadway) or reply with any questions. Reply STOP to opt out.`,
        {
          originNode: "mini_pc",
          rule: `CRON_RENEWAL_BATCH(${targetMonth}) → TWILIO_API`,
          sourceLabel: `${targetMonth} Renewal Cron`,
          signalColor: 0x0ea5e9,
        }
      );
      if (res.ok) results.sent++;
    }

    this.emit("state", {});
    return results;
  }

  /**
   * Simulate Nightly Encrypted Backup Job (restic -> Backblaze B2 via Tailscale/Cloudflare)
   */
  runNightlyBackup() {
    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    this.backupState.lastRun = `Just now (${now})`;
    this.backupState.sizeMb = Number((18.2 + this.cases.length * 0.15 + this.events.length * 0.05).toFixed(1));
    this.logEvent({
      category: "backup",
      source: "mini_pc",
      target: "mini_pc",
      title: `Nightly Encrypted Backup Complete (${this.backupState.sizeMb} MB)`,
      detail: `pg_dump + SQLite snapshot encrypted with restic → Backblaze B2. Tailscale admin reachable.`,
      rule: "SYSTEMD_TIMER 02:00 restic backup --repo b2:broadway-tag",
      signalColor: 0x14b8a6,
    });
    this.emit("state", {});
  }
}
