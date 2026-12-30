/**
 * Broadway Tag Agency — Focused Live SVG Diagrams
 *
 * Three purpose-built, crisp SVG diagrams embedded directly into each section:
 *   1. renderIntakeDiagram()     — Customers: Kiosk / Online / Form Tablets / SMS Alerts
 *   2. renderProcessingDiagram() — Counter Staff: 3 Windows / Lobby TV / Wall Dial / Window Sign / Printer
 *   3. renderSystemDiagram()     — Infrastructure: On-Site Box (Private) <-> Encrypted Link <-> Public Edge + Cox Voice
 *
 * All three update live from AgencyEngine state and adapt their wording
 * cleanly between "overview" (plain English) and "tech" (technical protocols).
 */

import { EQUIPMENT_CATALOG, signLines } from "./agency-engine.js?v=8";

function esc(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * DIAGRAM 1 — STAGE 1: CUSTOMER INTAKE & LIVE SMS FLOW
 */
/**
 * DIAGRAM 1 — STAGE 1: LOBBY LINE INTAKE & LIVE SMS FLOW (Independent of Form Table)
 */
export function renderIntakeDiagram(container, engine, mode, handlers = {}) {
  const waiting = engine.getWaitingTickets().length;
  const booked = engine.tickets.filter((t) => t.state === "booked").length;
  const atWindow = engine.tickets.filter((t) => t.state === "called").length;
  const smsTotal = engine.edgeStats.inboundCount + engine.edgeStats.outboundCount;

  container.innerHTML = `
    <svg class="flow-svg" viewBox="0 0 1120 205" role="img" aria-label="Lobby line intake and SMS flow diagram">
      <defs>
        <marker id="arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#3b82f6"/>
        </marker>
        <marker id="arr-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981"/>
        </marker>
      </defs>

      <!-- Connecting Paths -->
      <path d="M 248 54 C 300 54, 300 78, 352 78" fill="none" stroke="#3b82f6" stroke-width="2.5" marker-end="url(#arr-blue)"/>
      <path d="M 248 148 C 300 148, 300 124, 352 124" fill="none" stroke="#3b82f6" stroke-width="2.5" marker-end="url(#arr-blue)"/>
      <path d="M 604 102 L 664 102" fill="none" stroke="#3b82f6" stroke-width="2.5" marker-end="url(#arr-blue)"/>
      <path d="M 886 102 L 936 102" fill="none" stroke="#10b981" stroke-width="2.5" marker-end="url(#arr-green)"/>

      <!-- Node 1A: Walk-In Kiosk -->
      <g class="svg-node" data-action="kiosk">
        <rect x="14" y="18" width="234" height="72" rx="10" fill="#ffffff" stroke="#3b82f6" stroke-width="2"/>
        <text x="26" y="39" font-size="10.5" font-weight="800" fill="#1d4ed8">1A. KIOSK TABLET (/kiosk)</text>
        <text x="26" y="59" font-size="12.5" font-weight="700" fill="#0f172a">Walk-In Check-In</text>
        <text x="26" y="77" font-size="10.5" fill="#475569">State: waiting • Issues 6-char code</text>
      </g>

      <!-- Node 1B: Online Join -->
      <g class="svg-node" data-action="online">
        <rect x="14" y="112" width="234" height="72" rx="10" fill="#ffffff" stroke="#0284c7" stroke-width="2"/>
        <text x="26" y="133" font-size="10.5" font-weight="800" fill="#0369a1">1B. PUBLIC EDGE (/join)</text>
        <text x="26" y="153" font-size="12.5" font-weight="700" fill="#0f172a">Booked Until SMS 'HERE'</text>
        <text x="26" y="171" font-size="10.5" fill="#475569">${booked} booked • Edge→Box join.request</text>
      </g>

      <!-- Node 2: Box Line Engine (Optional Edge SMS Bridge) -->
      <g class="svg-node" data-eq="mini_pc">
        <rect x="356" y="24" width="248" height="156" rx="12" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
        <text x="372" y="48" font-size="11" font-weight="800" fill="#38bdf8">BOX LINE ENGINE</text>
        <text x="372" y="70" font-size="14" font-weight="800" fill="#ffffff">Lobby Queue &amp; TV</text>
        <text x="372" y="92" font-size="11" fill="#cbd5e1">• Works offline with TV + chime</text>
        <text x="372" y="110" font-size="11" fill="#cbd5e1">• Optional: link to SMS Tool C</text>
        <text x="372" y="128" font-size="11" fill="#cbd5e1">• Optional: link to Form Table B</text>
        <rect x="372" y="142" width="216" height="24" rx="6" fill="#1e3a8a"/>
        <text x="480" y="158" text-anchor="middle" font-size="10.5" font-weight="700" fill="#bfdbfe">${smsTotal} SMS processed ($${engine.edgeStats.estimatedCostUsd.toFixed(3)})</text>
      </g>

      <!-- Node 3: Lobby Queue -->
      <g class="svg-node" data-eq="display_tv">
        <rect x="668" y="48" width="218" height="108" rx="11" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/>
        <text x="682" y="71" font-size="10.5" font-weight="800" fill="#475569">LOBBY QUEUE (waiting)</text>
        <text x="682" y="96" font-size="14" font-weight="800" fill="#0f172a">${waiting} Waiting in Lobby</text>
        <text x="682" y="117" font-size="10.5" fill="#475569">priority DESC, sortAt ASC</text>
        <text x="682" y="137" font-size="10" fill="#059669">Independent of Forms &amp; SMS</text>
      </g>

      <!-- Node 4: Handoff to Counter -->
      <g class="svg-node" data-jump="#zone-agents">
        <rect x="940" y="48" width="166" height="108" rx="12" fill="#064e3b" stroke="#10b981" stroke-width="2"/>
        <text x="1023" y="74" text-anchor="middle" font-size="10.5" font-weight="800" fill="#6ee7b7">STAGE 2</text>
        <text x="1023" y="98" text-anchor="middle" font-size="14.5" font-weight="800" fill="#ffffff">Counter Windows</text>
        <text x="1023" y="120" text-anchor="middle" font-size="11.5" font-weight="700" fill="#a7f3d0">${atWindow} at window now</text>
        <text x="1023" y="142" text-anchor="middle" font-size="10" fill="#6ee7b7">Jump to Stage 2 ↓</text>
      </g>
    </svg>
  `;

  container.querySelector('[data-action="kiosk"]')?.addEventListener("click", () => handlers.onKiosk?.());
  container.querySelector('[data-action="online"]')?.addEventListener("click", () => handlers.onOnline?.());
  container.querySelector('[data-jump]')?.addEventListener("click", () => {
    document.querySelector("#zone-agents")?.scrollIntoView({ behavior: "smooth" });
  });
  container.querySelectorAll("[data-eq]").forEach((el) => {
    el.addEventListener("click", () => handlers.onInspectEquipment?.(el.dataset.eq));
  });
}

/**
 * DIAGRAM 1B — STANDALONE FORM TABLE DIAGRAM (Works completely apart from OR optionally linked to Lobby Line!)
 */
export function renderFormTableDiagram(container, engine, mode, handlers = {}) {
  const isOv = mode === "overview";
  const printed = engine.tickets.filter((t) => t.forms === "printed").length + (engine.standalonePrints || 0);
  const filling = engine.tickets.filter((t) => t.forms === "in progress").length;

  container.innerHTML = `
    <svg class="flow-svg" viewBox="0 0 1120 185" role="img" aria-label="Standalone Form Table workflow diagram">
      <defs>
        <marker id="arr-ft" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669"/>
        </marker>
      </defs>

      <!-- Main standalone pipeline -->
      <path d="M 276 68 L 340 68" fill="none" stroke="#059669" stroke-width="2.6" marker-end="url(#arr-ft)"/>
      <path d="M 624 68 L 688 68" fill="none" stroke="#059669" stroke-width="2.6" marker-end="url(#arr-ft)"/>

      <!-- Optional dashed link to Lobby Line -->
      <path d="M 482 114 L 482 138" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="5 4"/>

      <!-- Box 1: Customer at Form Table -->
      <rect x="16" y="20" width="260" height="94" rx="11" fill="#ffffff" stroke="#10b981" stroke-width="2.2"/>
      <text x="30" y="42" font-size="11" font-weight="800" fill="#047857">${isOv ? "1. WALK UP TO FORM TABLE" : "1. STANDALONE TABLET (/ → /session)"}</text>
      <text x="30" y="65" font-size="13.5" font-weight="800" fill="#0f172a">${isOv ? "Pick a form — no ticket needed" : "Pick Flow (Private Sale / Title Only)"}</text>
      <text x="30" y="86" font-size="11" fill="#475569">${isOv ? "No website, no phone, no line required" : "1–10 vehicles • Autofill policy disabled"}</text>
      <text x="30" y="103" font-size="10.5" font-weight="700" fill="#059669">${isOv ? "Works 100% on its own" : "Zero dependency on Lobby Line or Edge"}</text>

      <!-- Box 2: Oklahoma 701-6 & 722-1 Filler -->
      <rect x="344" y="20" width="280" height="94" rx="11" fill="#ecfdf5" stroke="#059669" stroke-width="2.2"/>
      <text x="358" y="42" font-size="11" font-weight="800" fill="#047857">${isOv ? "2. ANSWER EACH QUESTION ONE TIME" : "2. LOCAL BOX FORM ENGINE"}</text>
      <text x="358" y="65" font-size="13.5" font-weight="800" fill="#0f172a">Oklahoma Forms 701-6 &amp; 722-1</text>
      <text x="358" y="86" font-size="11" fill="#065f46">${isOv ? "Shared answers fill both forms neatly" : "Autosave • Box limits enforced • Local SQLite"}</text>
      <text x="358" y="103" font-size="10.5" font-weight="700" fill="#047857">${filling} filling now • ${printed} printed</text>

      <!-- Box 3: Counter Printer -->
      <g class="svg-node" data-eq="counter_printer">
        <rect x="692" y="20" width="412" height="94" rx="11" fill="#0f172a" stroke="#10b981" stroke-width="2.2"/>
        <text x="708" y="42" font-size="11" font-weight="800" fill="#6ee7b7">${isOv ? "3. PRINTS DIRECTLY AT YOUR COUNTER" : "3. BROTHER HL PRINTER (src/print/printer.ts)"}</text>
        <text x="708" y="65" font-size="13.5" font-weight="800" fill="#ffffff">${isOv ? "Customer takes paper from counter and signs" : "Prints straight to counter • Stores SHA-256 only"}</text>
        <text x="708" y="86" font-size="11" fill="#cbd5e1">${isOv ? "No browser print dialog • No copies left on tablet" : "Zero PDF files kept in print mode • Admin reprint verifies hash"}</text>
        <text x="708" y="103" font-size="10.5" fill="#6ee7b7">${isOv ? "All customer paperwork stays inside your building" : "Optional: end page offers 3-field Edge renewal reminder"}</text>
      </g>

      <!-- Optional Link Banner -->
      <rect x="210" y="138" width="544" height="36" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="5 3"/>
      <text x="482" y="160" text-anchor="middle" font-size="11.5" font-weight="700" fill="#334155">${isOv ? "Optional connection: If you also use the Lobby Line, a customer can enter their kiosk code to attach forms to their ticket." : "Optional bridge: Enter a 6-char kiosk code on /start to mark forms: in progress → printed on Clerk ESP32 stations."}</text>
    </svg>
  `;

  container.querySelectorAll("[data-eq]").forEach((el) => {
    el.addEventListener("click", () => handlers.onInspectEquipment?.(el.dataset.eq));
  });
}

/**
 * DIAGRAM 1C — STANDALONE SMS TEXTING & TAG REMINDER SYSTEM (Works apart from Lobby Line & Form Table!)
 */
export function renderSmsSystemDiagram(container, engine, mode, handlers = {}) {
  const isOv = mode === "overview";
  const activeRem = engine.reminders.filter((r) => !r.stoppedAt && !engine.isStopped(r.mobile)).length;
  const stoppedCnt = engine.stoppedMobiles.size;
  const smsTotal = engine.edgeStats.inboundCount + engine.edgeStats.outboundCount;

  container.innerHTML = `
    <svg class="flow-svg" viewBox="0 0 1120 225" role="img" aria-label="Standalone SMS texting and yearly tag reminder diagram">
      <defs>
        <marker id="arr-sms" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed"/>
        </marker>
      </defs>

      <!-- Connecting arrows from 3 opt-in paths into SMS & Reminder Engine -->
      <path d="M 314 42 C 354 42, 354 78, 394 78" fill="none" stroke="#7c3aed" stroke-width="2.4" marker-end="url(#arr-sms)"/>
      <path d="M 314 102 L 394 102" fill="none" stroke="#7c3aed" stroke-width="2.4" marker-end="url(#arr-sms)"/>
      <path d="M 314 156 C 354 156, 354 128, 394 128" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#arr-sms)"/>

      <!-- Arrow from SMS Engine to Customer Phones -->
      <path d="M 730 100 L 792 100" fill="none" stroke="#7c3aed" stroke-width="2.6" marker-end="url(#arr-sms)"/>

      <!-- Dashed link down to optional Lobby Line connection -->
      <path d="M 562 172 L 562 186" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="5 3"/>

      <!-- Left: 3 Opt-In Paths -->
      <rect x="14" y="14" width="298" height="54" rx="10" fill="#ffffff" stroke="#7c3aed" stroke-width="2"/>
      <text x="28" y="34" font-size="10.5" font-weight="800" fill="#6d28d9">${isOv ? "1. CUSTOMER SELF-SIGNUP WEB FORM" : "1. PUBLIC WEB FORM (/remind)"}</text>
      <text x="28" y="54" font-size="11.5" fill="#334155">${isOv ? "Customer scans QR or visits site • Checks box" : "Standalone Edge form • Works if Box is offline"}</text>

      <rect x="14" y="75" width="298" height="54" rx="10" fill="#faf5ff" stroke="#7c3aed" stroke-width="2"/>
      <text x="28" y="95" font-size="10.5" font-weight="800" fill="#6d28d9">${isOv ? "2. TAG EMPLOYEE COUNTER OPT-IN" : "2. STAFF COUNTER OPT-IN (source: counter)"}</text>
      <text x="28" y="115" font-size="11.5" fill="#334155">${isOv ? "Clerk enters number &amp; month with permission" : "Staff records explicit consent • Logs clerk + version"}</text>

      <rect x="14" y="136" width="298" height="44" rx="10" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="4 3"/>
      <text x="28" y="154" font-size="10" font-weight="800" fill="#475569">${isOv ? "OPTIONAL: AFTER FORM TABLE (TOOL B)" : "OPTIONAL: POST-FORMS (POST /reminder)"}</text>
      <text x="28" y="170" font-size="10.5" fill="#64748b">${isOv ? "Offers reminder after printing title forms" : "Box→Edge reminder.add (Box keeps zero copy)"}</text>

      <!-- Center: Edge SMS & Reminder Service -->
      <rect x="398" y="16" width="328" height="156" rx="12" fill="#0f172a" stroke="#a855f7" stroke-width="2.2"/>
      <text x="414" y="38" font-size="11" font-weight="800" fill="#c084fc">${isOv ? "TEXTING &amp; REMINDER SERVICE (405) 341-1400" : "EDGE SMS &amp; REMINDER ENGINE (405) 341-1400"}</text>
      <text x="414" y="60" font-size="13.5" font-weight="800" fill="#ffffff">${activeRem} Active Reminder(s) • ${stoppedCnt} Stopped</text>
      <text x="414" y="82" font-size="11" fill="#e2e8f0">${isOv ? "• Keeps only 3 items: phone, month, car name" : "• 3 fields only + consents table (max 5/number)"}</text>
      <text x="414" y="100" font-size="11" fill="#e2e8f0">${isOv ? "• Sends 30 days early (9 AM – 8 PM local)" : "• Scheduler every 10m (30d ahead, 9:00–20:00 CT)"}</text>
      <text x="414" y="118" font-size="11" fill="#e2e8f0">${isOv ? "• Honors STOP and HELP automatically" : "• parseReply(): STOP halts all • Hosted SMS LOA"}</text>
      <rect x="414" y="132" width="296" height="26" rx="6" fill="#3b0764"/>
      <text x="562" y="149" text-anchor="middle" font-size="10.5" font-weight="700" fill="#e9d5ff">${isOv ? `Cox desk voice calls stay unchanged • ${smsTotal} texts sent` : `Cox Voice untouched • ${smsTotal} SMS ($${engine.edgeStats.estimatedCostUsd.toFixed(3)})`}</text>

      <!-- Right: Customer Phones -->
      <rect x="796" y="24" width="310" height="140" rx="12" fill="#ffffff" stroke="#7c3aed" stroke-width="2.2"/>
      <text x="812" y="47" font-size="11" font-weight="800" fill="#6d28d9">${isOv ? "CUSTOMER PHONE" : "CUSTOMER MOBILE (A2P 10DLC)"}</text>
      <text x="812" y="70" font-size="13.5" font-weight="800" fill="#0f172a">${isOv ? "One text each year before tag expires" : "Annual Reminder + Two-Way Replies"}</text>
      <text x="812" y="92" font-size="11" fill="#475569">${isOv ? "• Moves ahead 12 months after each text" : "• Auto-rolls month +12m until STOP"}</text>
      <text x="812" y="110" font-size="11" fill="#475569">${isOv ? "• Customer replies STOP at any time" : "• STOP / UNSUBSCRIBE / QUIT → stops table"}</text>
      <text x="812" y="128" font-size="11" fill="#475569">${isOv ? "• Customer replies HELP for office info" : "• HELP / INFO → fixed carrier-required reply"}</text>
      <text x="812" y="149" font-size="10.5" font-weight="700" fill="#7c3aed">${isOv ? "Works 100% without Lobby Line or Form Table" : "Zero dependency on Lobby Line or Box"}</text>

      <!-- Bottom Optional Bridge -->
      <rect x="56" y="186" width="1008" height="30" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="5 3"/>
      <text x="560" y="205" text-anchor="middle" font-size="11" font-weight="700" fill="#334155">${isOv ? "Optional connection: If you also use Tool A (Lobby Line), this same phone number can send turn alerts." : "Optional bridge: If Tool A (Lobby Line) is enabled, Edge also sends line alerts (joined/3rd/2nd/called/missed) using separate LINE_CONSENT."}</text>
    </svg>
  `;

  container.querySelectorAll("[data-eq]").forEach((el) => {
    el.addEventListener("click", () => handlers.onInspectEquipment?.(el.dataset.eq));
  });
}

/**
 * DIAGRAM 2 — STAGE 2: COUNTER PROCESSING, LOBBY TV, WALL DIAL & PRINTER
 */
export function renderProcessingDiagram(container, engine, mode, handlers = {}) {
  const isOv = mode === "overview";
  const pub = engine.getPublicWait();
  const [sign1, sign2] = signLines(pub);
  const d = engine.dial;
  const dState = engine.getDialPostedState();
  const dialAccent = d.pendingMinutes !== null ? "#3b82f6" : dState === "fresh" ? "#22c55e" : "#f59e0b";
  const dialShown = d.pendingMinutes !== null ? d.pendingMinutes : d.postedMinutes;

  const called = engine.tickets.filter((t) => t.state === "called");
  const printedCount = engine.tickets.filter((t) => t.forms === "printed").length + (engine.standalonePrints || 0);

  const winBoxes = engine.stations.map((st, idx) => {
    const x = 310 + idx * 168;
    const cur = st.activeTicketId ? engine.tickets.find((t) => t.id === st.activeTicketId && t.state === "called") : null;
    const stroke = st.paused ? "#f59e0b" : cur ? "#10b981" : "#3b82f6";
    const fill = st.paused ? "#fffbeb" : cur ? "#ecfdf5" : "#ffffff";
    const statusText = st.paused
      ? "Paused"
      : cur
        ? `#${cur.number} ${cur.shortName}`
        : isOv ? "Open" : "Ready";
    return `
      <g class="svg-node" data-eq="${st.id}">
        <rect x="${x}" y="22" width="154" height="82" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
        <text x="${x + 12}" y="42" font-size="11" font-weight="800" fill="#475569">${esc(st.name)} • ${esc(st.clerkName)}</text>
        <text x="${x + 12}" y="64" font-size="13" font-weight="800" fill="#0f172a">${esc(statusText)}</text>
        <text x="${x + 12}" y="84" font-size="10.5" fill="#475569">${cur ? (isOv ? (cur.forms === "printed" ? "Forms printed ✓" : "At window") : `forms: ${cur.forms}`) : (isOv ? "Tap Call Next below" : "ESP-NOW station")}</text>
      </g>
    `;
  }).join("");

  const tvLine = called.length > 0
    ? called.slice(0, 2).map((t) => `#${t.number} → ${t.stationName}`).join("  |  ")
    : "Windows Open — Check In at Kiosk";

  container.innerHTML = `
    <svg class="flow-svg" viewBox="0 0 1120 220" role="img" aria-label="Counter staff processing, TV, wall dial, and printer diagram">
      <defs>
        <marker id="arr-dark" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
        </marker>
        <marker id="arr-purp" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed"/>
        </marker>
      </defs>

      <!-- Connections -->
      <path d="M 248 92 L 306 92" fill="none" stroke="#7c3aed" stroke-width="2.5" marker-end="url(#arr-purp)"/>
      <path d="M 248 164 L 306 164" fill="none" stroke="#7c3aed" stroke-width="2.5" marker-end="url(#arr-purp)"/>
      <path d="M 555 106 L 555 126" fill="none" stroke="#475569" stroke-width="2.2" marker-end="url(#arr-dark)"/>
      <path d="M 812 64 L 866 64" fill="none" stroke="#10b981" stroke-width="2.2" marker-end="url(#arr-dark)"/>
      <path d="M 812 164 L 866 164" fill="none" stroke="#7c3aed" stroke-width="2.2" marker-end="url(#arr-purp)"/>

      <!-- Left: Wall Wait Dial -->
      <g class="svg-node" data-eq="esp32_dial">
        <rect x="14" y="22" width="232" height="176" rx="12" fill="#0f172a" stroke="${dialAccent}" stroke-width="2.5"/>
        <text x="130" y="45" text-anchor="middle" font-size="11" font-weight="800" fill="${dialAccent}">${isOv ? "STAFF WALL WAIT DIAL" : "CROWPANEL 1.28\" DIAL"}</text>
        <circle cx="130" cy="108" r="42" fill="#020617" stroke="${dialAccent}" stroke-width="5"/>
        <text x="130" y="108" text-anchor="middle" font-size="28" font-weight="900" fill="${dialAccent}">${dialShown !== null ? dialShown : "--"}</text>
        <text x="130" y="128" text-anchor="middle" font-size="11" fill="#cbd5e1">minutes</text>
        <text x="130" y="176" text-anchor="middle" font-size="10.5" fill="#94a3b8">${isOv ? "Updates TV, Window Sign &amp; Web" : "POST /api/device/wait (2h timer)"}</text>
      </g>

      <!-- Middle Top: 3 Counter Windows -->
      ${winBoxes}

      <!-- Middle Bottom: Lobby Display TV -->
      <g class="svg-node" data-eq="display_tv">
        <rect x="310" y="130" width="490" height="68" rx="10" fill="#0b1220" stroke="#7c3aed" stroke-width="2"/>
        <text x="326" y="151" font-size="11" font-weight="800" fill="#c4b5fd">${isOv ? "LOBBY QUEUE TV (LIVE CHIME ON CALL)" : "LOBBY DISPLAY TV (/board • SSE LIVE STREAM)"}</text>
        <text x="784" y="151" text-anchor="end" font-size="11" font-weight="800" fill="#fde047">${esc(pub ? pub.text : "Closed")}</text>
        <text x="326" y="179" font-size="14" font-weight="800" fill="#4ade80">${esc(tvLine)}</text>
      </g>

      <!-- Right Top: Counter Printer -->
      <g class="svg-node" data-eq="counter_printer">
        <rect x="870" y="22" width="236" height="82" rx="10" fill="#ecfdf5" stroke="#10b981" stroke-width="2"/>
        <text x="884" y="42" font-size="11" font-weight="800" fill="#047857">${isOv ? "COUNTER FORM PRINTER" : "BROTHER HL (src/print)"}</text>
        <text x="884" y="64" font-size="13" font-weight="800" fill="#0f172a">${printedCount} Packet(s) Printed</text>
        <text x="884" y="84" font-size="10.5" fill="#065f46">${isOv ? "Prints 701-6 &amp; 722-1 cleanly at counter" : "Stores SHA-256 only • Zero PDF kept"}</text>
      </g>

      <!-- Right Bottom: Outdoor LED Wait Sign -->
      <g class="svg-node" data-eq="window_sign">
        <rect x="870" y="124" width="236" height="74" rx="10" fill="#090d16" stroke="#f59e0b" stroke-width="2"/>
        <text x="988" y="143" text-anchor="middle" font-size="10" font-weight="700" fill="#94a3b8">${isOv ? "FRONT WINDOW WAIT SIGN" : "64×32 LED SIGN (role: sign)"}</text>
        <text x="988" y="166" text-anchor="middle" font-size="15" font-weight="900" fill="#fbbf24" font-family="ui-monospace, monospace">${esc(sign1)}</text>
        <text x="988" y="186" text-anchor="middle" font-size="16" font-weight="900" fill="#4ade80" font-family="ui-monospace, monospace">${esc(sign2 || "—")}</text>
      </g>
    </svg>
  `;

  container.querySelectorAll("[data-eq]").forEach((el) => {
    el.addEventListener("click", () => handlers.onInspectEquipment?.(el.dataset.eq));
  });
}

/**
 * DIAGRAM 3 — STAGE 3: PRIVACY BOUNDARY & INFRASTRUCTURE (BOX <-> EDGE + COX)
 */
export function renderSystemDiagram(container, engine, mode, handlers = {}) {
  const isOv = mode === "overview";
  const activeRem = engine.reminders.filter((r) => !r.stoppedAt && !engine.isStopped(r.mobile)).length;

  container.innerHTML = `
    <svg class="flow-svg" viewBox="0 0 1120 250" role="img" aria-label="Inside office vs public cloud privacy architecture diagram">
      <defs>
        <marker id="arr-link" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed"/>
        </marker>
      </defs>

      <!-- Left Container: INSIDE YOUR OFFICE (PRIVATE) -->
      <rect x="12" y="12" width="528" height="226" rx="14" fill="#f0fdf4" stroke="#10b981" stroke-width="2" stroke-dasharray="6 4"/>
      <text x="28" y="34" font-size="11.5" font-weight="800" fill="#047857">${isOv ? "INSIDE BROADWAY TAG AGENCY (PRIVATE — FORMS STAY HERE)" : "THE BOX — ON-SITE OFFICE (ALL FORMS PII STAYS HERE)"}</text>

      <!-- Box Server -->
      <g class="svg-node" data-eq="mini_pc">
        <rect x="28" y="48" width="242" height="86" rx="10" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
        <text x="42" y="69" font-size="11" font-weight="800" fill="#38bdf8">${isOv ? "OFFICE SERVER BOX + UPS" : "DELL MICRO (16 GB) + UPS + LILYGO T5"}</text>
        <text x="42" y="90" font-size="12.5" font-weight="700" fill="#ffffff">${isOv ? "Runs Lobby, Forms &amp; Backups" : "SQLite • ESP-NOW (/dev/ttyACM0)"}</text>
        <text x="42" y="110" font-size="10.5" fill="#94a3b8">${isOv ? "Auto nightly backups • Battery protected" : "LMK/PMK + HMAC-SHA256 • Tailscale • B2"}</text>
      </g>

      <!-- Counter Printer -->
      <g class="svg-node" data-eq="counter_printer">
        <rect x="284" y="48" width="240" height="86" rx="10" fill="#ffffff" stroke="#10b981" stroke-width="2"/>
        <text x="298" y="69" font-size="11" font-weight="800" fill="#047857">${isOv ? "COUNTER PRINTER" : "BROTHER HL PRINTER"}</text>
        <text x="298" y="90" font-size="12.5" font-weight="700" fill="#0f172a">Oklahoma 701-6 &amp; 722-1</text>
        <text x="298" y="110" font-size="10.5" fill="#475569">${isOv ? "Prints neatly — nothing sent to cloud" : "Fills locally • Keeps SHA-256 hash only"}</text>
      </g>

      <!-- In-Office Devices Strip -->
      <g class="svg-node" data-eq="esp32_dial">
        <rect x="28" y="148" width="158" height="72" rx="9" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.8"/>
        <text x="40" y="169" font-size="11" font-weight="800" fill="#0f172a">${isOv ? "Wait Dial &amp; Sign" : "Dial + LED Sign"}</text>
        <text x="40" y="188" font-size="10.5" fill="#475569">${isOv ? "Knob + Window Sign" : "CrowPanel + 64×32"}</text>
        <text x="40" y="205" font-size="10" fill="#64748b">${isOv ? "Wireless to server" : "ESP-NOW encrypted"}</text>
      </g>
      <g class="svg-node" data-eq="clerk_esp_1">
        <rect x="198" y="148" width="158" height="72" rx="9" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.8"/>
        <text x="210" y="169" font-size="11" font-weight="800" fill="#0f172a">${isOv ? "3× Clerk Call Pads" : "3× Station ESP32s"}</text>
        <text x="210" y="188" font-size="10.5" fill="#475569">${isOv ? "Windows 1, 2 &amp; 3" : "Waveshare 4\" Touch"}</text>
        <text x="210" y="205" font-size="10" fill="#64748b">${isOv ? "Call Next / Skip / Pause" : "/api/device/station/*"}</text>
      </g>
      <g class="svg-node" data-eq="kiosk_tablet">
        <rect x="368" y="148" width="156" height="72" rx="9" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.8"/>
        <text x="380" y="169" font-size="11" font-weight="800" fill="#0f172a">${isOv ? "TV &amp; 4 Tablets" : "Board + Kiosk + Forms"}</text>
        <text x="380" y="188" font-size="10.5" fill="#475569">${isOv ? "1 Check-In + 3 Forms" : "/board, /kiosk, /start"}</text>
        <text x="380" y="205" font-size="10" fill="#64748b">${isOv ? "Autofill locked off" : "Chrome managed policy"}</text>
      </g>

      <!-- Encrypted Tunnel Bridge -->
      <path d="M 544 124 L 642 124" fill="none" stroke="#7c3aed" stroke-width="3" marker-start="url(#arr-link)" marker-end="url(#arr-link)"/>
      <rect x="546" y="76" width="94" height="40" rx="7" fill="#ede9fe" stroke="#7c3aed" stroke-width="1.5"/>
      <text x="593" y="93" text-anchor="middle" font-size="10" font-weight="800" fill="#5b21b6">${isOv ? "PRIVATE LINK" : "WIREGUARD"}</text>
      <text x="593" y="108" text-anchor="middle" font-size="9.5" font-weight="700" fill="#6d28d9">${isOv ? "No Title PII" : "Strict Zod"}</text>

      <!-- Right Container: PUBLIC / PHONE NETWORK -->
      <rect x="646" y="12" width="462" height="226" rx="14" fill="#eff6ff" stroke="#3b82f6" stroke-width="2" stroke-dasharray="6 4"/>
      <text x="662" y="34" font-size="12" font-weight="800" fill="#1d4ed8">${isOv ? "PUBLIC WEBSITE, TEXTS &amp; EXISTING OFFICE PHONE" : "THE EDGE (PUBLIC CLOUD) &amp; EXISTING COX VOICE"}</text>

      <!-- Edge Public Web + SMS -->
      <g class="svg-node" data-eq="mini_pc">
        <rect x="662" y="48" width="212" height="86" rx="10" fill="#ffffff" stroke="#3b82f6" stroke-width="2"/>
        <text x="676" y="69" font-size="11" font-weight="800" fill="#1d4ed8">${isOv ? "WEBSITE &amp; TEXT ALERTS" : "PUBLIC EDGE SERVER"}</text>
        <text x="676" y="90" font-size="12.5" font-weight="700" fill="#0f172a">${isOv ? "Wait Time + Online Line" : "/join, /t/:token, /remind"}</text>
        <text x="676" y="110" font-size="10.5" fill="#475569">${isOv ? "Texts via (405) 341-1400" : "Zero forms data (test-enforced)"}</text>
      </g>

      <!-- Annual Renewal Reminders -->
      <g class="svg-node" data-action="reminders">
        <rect x="884" y="48" width="208" height="86" rx="10" fill="#ffffff" stroke="#0284c7" stroke-width="2"/>
        <text x="898" y="69" font-size="11" font-weight="800" fill="#0369a1">${isOv ? "ANNUAL TAG REMINDERS" : "EDGE REMINDERS DB"}</text>
        <text x="898" y="90" font-size="12.5" font-weight="700" fill="#0f172a">${activeRem} Active Reminder(s)</text>
        <text x="898" y="110" font-size="10.5" fill="#475569">${isOv ? "3 fields only • Auto-skips STOP" : "mobile + month + label (+12m)"}</text>
      </g>

      <!-- Cox Voice Untouched -->
      <g class="svg-node" data-eq="cox_phone">
        <rect x="662" y="148" width="430" height="72" rx="10" fill="#ffffff" stroke="#059669" stroke-width="2"/>
        <text x="678" y="170" font-size="11" font-weight="800" fill="#047857">${isOv ? "YOUR EXISTING COX OFFICE PHONES — 100% UNCHANGED" : "COX BUSINESS VOICEMANAGER — VOICE UNTOUCHED"}</text>
        <text x="678" y="191" font-size="12.5" font-weight="700" fill="#0f172a">Voice calls still ring your current desk phones on (405) 341-1400</text>
        <text x="678" y="209" font-size="10.5" fill="#475569">${isOv ? "Text messages simply share the same familiar number" : "SMS/MMS routed via Hosted SMS LOA + A2P 10DLC"}</text>
      </g>
    </svg>
  `;

  container.querySelectorAll("[data-eq]").forEach((el) => {
    el.addEventListener("click", () => handlers.onInspectEquipment?.(el.dataset.eq));
  });
  container.querySelector('[data-action="reminders"]')?.addEventListener("click", () => handlers.onSendReminders?.());
}

export function getEquipmentInfo(id, mode) {
  const eq = EQUIPMENT_CATALOG[id];
  if (!eq) return null;
  const isOv = mode === "overview";
  return {
    id: eq.id,
    name: isOv ? (eq.ownerName || eq.name) : eq.name,
    shortName: isOv ? (eq.ownerShortName || eq.shortName) : eq.shortName,
    category: isOv ? (eq.ownerCategory || eq.category) : eq.category,
    role: isOv ? (eq.ownerRole || eq.role) : eq.role,
    specs: eq.specs,
    cost: eq.cost,
  };
}

/**
 * OVERVIEW DIAGRAM A — Ultra-clean ASD-STE100 3-Step Lobby Line Flow (independent of Form Table AND SMS!)
 */
export function renderOverviewFlowDiagram(container, activeStep, engine) {
  const steps = [
    { n: 1, title: "1. Check in", sub: "Lobby stand (ticket #)", x: 36 },
    { n: 2, title: "2. Call next", sub: "Counter pad + TV chime", x: 274 },
    { n: 3, title: "3. Set wait", sub: "Wall dial + front sign", x: 512 },
  ];

  const arrows = [0, 1].map((i) => {
    const x1 = steps[i].x + 200;
    const x2 = steps[i + 1].x - 6;
    const lit = i + 1 < activeStep;
    return `<line x1="${x1}" y1="62" x2="${x2}" y2="62" stroke="${lit ? "#059669" : "#94a3b8"}" stroke-width="2.5" marker-end="url(#ov-arr)"/>`;
  }).join("");

  const nodes = steps.map((s) => {
    const isCurrent = s.n === activeStep;
    const isPast = s.n < activeStep;
    const fill = isCurrent ? "#1d4ed8" : isPast ? "#ecfdf5" : "#ffffff";
    const stroke = isCurrent ? "#1e40af" : isPast ? "#10b981" : "#cbd5e1";
    const fg = isCurrent ? "#ffffff" : "#0f172a";
    const subFg = isCurrent ? "#dbeafe" : "#475569";
    return `
      <g class="svg-node" data-ov-jump="${s.n}">
        <rect x="${s.x}" y="22" width="198" height="80" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="${isCurrent ? 3 : 2}"/>
        <text x="${s.x + 99}" y="54" text-anchor="middle" font-size="14.5" font-weight="800" fill="${fg}">${s.title}</text>
        <text x="${s.x + 99}" y="76" text-anchor="middle" font-size="11.5" fill="${subFg}">${s.sub}</text>
      </g>
    `;
  }).join("");

  const pub = engine.getPublicWait();
  const statusLine = `Lobby line now: ${engine.getWaitingTickets().length} waiting  •  Wait time: ${pub ? pub.text : "Closed"}  •  Works on its own (optional link to Tool C for texts)`;

  container.innerHTML = `
    <svg class="flow-svg" viewBox="0 0 750 140" role="img" aria-label="Three steps of the lobby line and wait system">
      <defs>
        <marker id="ov-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
        </marker>
      </defs>
      ${arrows}
      ${nodes}
      <text x="375" y="126" text-anchor="middle" font-size="11.5" font-weight="600" fill="#475569">${esc(statusLine)}</text>
    </svg>
  `;
}

/**
 * OVERVIEW DIAGRAM B — Ultra-clean 2-Box ASD-STE100 Privacy Picture
 */
export function renderOverviewPrivacyDiagram(container) {
  container.innerHTML = `
    <svg class="flow-svg" viewBox="0 0 960 175" role="img" aria-label="Private office data versus public website data">
      <rect x="14" y="14" width="430" height="146" rx="14" fill="#f0fdf4" stroke="#10b981" stroke-width="2.5"/>
      <text x="34" y="42" font-size="14" font-weight="800" fill="#065f46">Inside your office (Private)</text>
      <text x="34" y="70" font-size="13" fill="#0f172a">• Oklahoma title forms (701-6 and 722-1)</text>
      <text x="34" y="96" font-size="13" fill="#0f172a">• Customer names, addresses, and vehicle numbers</text>
      <text x="34" y="122" font-size="13" fill="#0f172a">• Your counter printer and office computer</text>
      <text x="34" y="146" font-size="12" font-weight="700" fill="#047857">This data never goes to the public website.</text>

      <line x1="448" y1="88" x2="512" y2="88" stroke="#64748b" stroke-width="2.5" stroke-dasharray="5 4"/>
      <rect x="454" y="64" width="52" height="46" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
      <text x="480" y="84" text-anchor="middle" font-size="10" font-weight="800" fill="#475569">NO</text>
      <text x="480" y="99" text-anchor="middle" font-size="10" font-weight="800" fill="#475569">FORMS</text>

      <rect x="516" y="14" width="430" height="146" rx="14" fill="#eff6ff" stroke="#3b82f6" stroke-width="2.5"/>
      <text x="536" y="42" font-size="14" font-weight="800" fill="#1e40af">On the website and phone line (Public)</text>
      <text x="536" y="70" font-size="13" fill="#0f172a">• Current wait time and open hours</text>
      <text x="536" y="96" font-size="13" fill="#0f172a">• Ticket numbers and turn text messages</text>
      <text x="536" y="122" font-size="13" fill="#0f172a">• Yearly tag reminders (phone, month, and car name)</text>
      <text x="536" y="146" font-size="12" font-weight="700" fill="#1d4ed8">Your current Cox desk phones keep working as usual.</text>
    </svg>
  `;
}
