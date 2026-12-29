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

import { EQUIPMENT_CATALOG, signLines } from "./agency-engine.js";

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
export function renderIntakeDiagram(container, engine, mode, handlers = {}) {
  const isOv = mode === "overview";
  const waiting = engine.getWaitingTickets().length;
  const booked = engine.tickets.filter((t) => t.state === "booked").length;
  const filling = engine.tickets.filter((t) => t.forms === "in progress").length;
  const printed = engine.tickets.filter((t) => t.forms === "printed").length + (engine.standalonePrints || 0);
  const atWindow = engine.tickets.filter((t) => t.state === "called").length;
  const smsTotal = engine.edgeStats.inboundCount + engine.edgeStats.outboundCount;

  container.innerHTML = `
    <svg class="flow-svg" viewBox="0 0 1120 262" role="img" aria-label="Customer intake, forms-only, and SMS flow diagram">
      <defs>
        <marker id="arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#3b82f6"/>
        </marker>
        <marker id="arr-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981"/>
        </marker>
      </defs>

      <!-- Connecting Paths -->
      <path d="M 245 48 C 295 48, 300 72, 348 72" fill="none" stroke="#3b82f6" stroke-width="2.4" marker-end="url(#arr-blue)"/>
      <path d="M 245 128 L 348 128" fill="none" stroke="#3b82f6" stroke-width="2.4" marker-end="url(#arr-blue)"/>
      <!-- Standalone Forms-Only direct path (skips line/SMS completely!) -->
      <path d="M 245 214 L 652 214" fill="none" stroke="#10b981" stroke-width="2.6" stroke-dasharray="6 3" marker-end="url(#arr-green)"/>
      <path d="M 590 78 C 625 78, 625 186, 652 186" fill="none" stroke="#10b981" stroke-width="2.2" marker-end="url(#arr-green)"/>
      <path d="M 590 120 L 652 120" fill="none" stroke="#3b82f6" stroke-width="2.4" marker-end="url(#arr-blue)"/>
      <path d="M 884 110 L 932 110" fill="none" stroke="#3b82f6" stroke-width="2.4" marker-end="url(#arr-blue)"/>
      <path d="M 884 202 C 912 202, 912 162, 932 162" fill="none" stroke="#10b981" stroke-width="2.4" marker-end="url(#arr-green)"/>

      <!-- Node 1A: Walk-In Kiosk -->
      <g class="svg-node" data-action="kiosk">
        <rect x="14" y="14" width="230" height="68" rx="10" fill="#ffffff" stroke="#3b82f6" stroke-width="2"/>
        <text x="26" y="34" font-size="10.5" font-weight="800" fill="#1d4ed8">1A. KIOSK TABLET (/kiosk)</text>
        <text x="26" y="53" font-size="12.5" font-weight="700" fill="#0f172a">Walk-In + 6-Char Code</text>
        <text x="26" y="70" font-size="10.5" fill="#475569">State: waiting • Box→Edge ticket</text>
      </g>

      <!-- Node 1B: Online Join -->
      <g class="svg-node" data-action="online">
        <rect x="14" y="94" width="230" height="68" rx="10" fill="#ffffff" stroke="#0284c7" stroke-width="2"/>
        <text x="26" y="114" font-size="10.5" font-weight="800" fill="#0369a1">1B. PUBLIC EDGE (/join)</text>
        <text x="26" y="133" font-size="12.5" font-weight="700" fill="#0f172a">Booked Until SMS 'HERE'</text>
        <text x="26" y="150" font-size="10.5" fill="#475569">${booked} booked • Edge→Box join.request</text>
      </g>

      <!-- Node 1C: Forms-Only Walk-Up (No Line / No Ticket!) -->
      <g class="svg-node" data-action="forms">
        <rect x="14" y="176" width="230" height="72" rx="10" fill="#ecfdf5" stroke="#10b981" stroke-width="2.2"/>
        <text x="26" y="196" font-size="10.5" font-weight="800" fill="#047857">1C. FORMS ONLY (/ → /session)</text>
        <text x="26" y="216" font-size="12.5" font-weight="800" fill="#0f172a">Direct Form Fillout (No Line)</text>
        <text x="26" y="234" font-size="10.5" fill="#065f46">No ticket needed • Print at counter ↗</text>
      </g>

      <!-- Node 2: Ticket + Text Updates -->
      <g class="svg-node" data-eq="mini_pc">
        <rect x="352" y="22" width="238" height="148" rx="12" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
        <text x="368" y="45" font-size="11" font-weight="800" fill="#38bdf8">BOX TICKET + EDGE SMS</text>
        <text x="368" y="67" font-size="14" font-weight="800" fill="#ffffff">(405) 341-1400</text>
        <text x="368" y="88" font-size="11" fill="#cbd5e1">• DEFAULT_WORDS.joined + /t/:token</text>
        <text x="368" y="106" font-size="11" fill="#cbd5e1">• Auto 3rd / 2nd / called / missed</text>
        <text x="368" y="124" font-size="11" fill="#cbd5e1">• parseReply(): HERE / LEAVE / STOP</text>
        <rect x="368" y="136" width="206" height="23" rx="6" fill="#1e3a8a"/>
        <text x="471" y="151" text-anchor="middle" font-size="10.5" font-weight="700" fill="#bfdbfe">${smsTotal} SMS processed ($${engine.edgeStats.estimatedCostUsd.toFixed(3)})</text>
      </g>

      <!-- Label on direct bypass arrow -->
      <rect x="368" y="198" width="204" height="30" rx="7" fill="#ecfdf5" stroke="#10b981" stroke-width="1.4"/>
      <text x="470" y="217" text-anchor="middle" font-size="10.5" font-weight="700" fill="#047857">Skips queue &amp; SMS — Box only</text>

      <!-- Node 3A: Lobby Queue -->
      <g class="svg-node" data-eq="display_tv">
        <rect x="656" y="62" width="228" height="84" rx="11" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/>
        <text x="670" y="83" font-size="10.5" font-weight="800" fill="#475569">LOBBY QUEUE (waiting)</text>
        <text x="670" y="105" font-size="13" font-weight="800" fill="#0f172a">${waiting} Waiting in Lobby</text>
        <text x="670" y="125" font-size="10.5" fill="#475569">Ordered: priority DESC, sortAt ASC</text>
      </g>

      <!-- Node 3B: Form Entry Tablets -->
      <g class="svg-node" data-action="forms">
        <rect x="656" y="160" width="228" height="88" rx="11" fill="#ecfdf5" stroke="#10b981" stroke-width="2.2"/>
        <text x="670" y="180" font-size="10.5" font-weight="800" fill="#047857">3× FORM TABLETS (/ or /start)</text>
        <text x="670" y="201" font-size="13" font-weight="800" fill="#0f172a">Oklahoma Forms 701-6 &amp; 722-1</text>
        <text x="670" y="220" font-size="10.5" fill="#065f46">${filling} filling • ${printed} printed</text>
        <text x="670" y="236" font-size="10" fill="#047857">Prints directly to Brother HL counter printer</text>
      </g>

      <!-- Node 4: Handoff to Counter / Printer -->
      <g class="svg-node" data-jump="#zone-agents">
        <rect x="936" y="72" width="170" height="122" rx="12" fill="#064e3b" stroke="#10b981" stroke-width="2"/>
        <text x="1021" y="98" text-anchor="middle" font-size="10.5" font-weight="800" fill="#6ee7b7">STAGE 2</text>
        <text x="1021" y="122" text-anchor="middle" font-size="14.5" font-weight="800" fill="#ffffff">Counter &amp; Printer</text>
        <text x="1021" y="145" text-anchor="middle" font-size="11.5" font-weight="700" fill="#a7f3d0">${atWindow} at window • ${printed} printed</text>
        <text x="1021" y="172" text-anchor="middle" font-size="10.5" fill="#6ee7b7">Jump to Stage 2 ↓</text>
      </g>
    </svg>
  `;

  container.querySelector('[data-action="kiosk"]')?.addEventListener("click", () => handlers.onKiosk?.());
  container.querySelector('[data-action="online"]')?.addEventListener("click", () => handlers.onOnline?.());
  container.querySelector('[data-action="forms"]')?.addEventListener("click", () => handlers.onOpenForms?.());
  container.querySelector('[data-jump]')?.addEventListener("click", () => {
    document.querySelector("#zone-agents")?.scrollIntoView({ behavior: "smooth" });
  });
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
 * OVERVIEW DIAGRAM A — Ultra-clean ASD-STE100 5-Step Flow (highlights the active step!)
 */
export function renderOverviewFlowDiagram(container, activeStep, engine) {
  const steps = [
    { n: 1, title: "1. Check in", sub: "Lobby tablet or website", x: 16 },
    { n: 2, title: "2. Fill forms", sub: "Print at counter", x: 168 },
    { n: 3, title: "3. Call next", sub: "TV chimes + text", x: 320 },
    { n: 4, title: "4. Set wait", sub: "Wall dial + sign", x: 472 },
    { n: 5, title: "5. Remind", sub: "Yearly tag text", x: 624 },
  ];

  const arrows = [0, 1, 2, 3].map((i) => {
    const x1 = steps[i].x + 136;
    const x2 = steps[i + 1].x - 4;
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
        <rect x="${s.x}" y="22" width="134" height="80" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="${isCurrent ? 3 : 2}"/>
        <text x="${s.x + 67}" y="54" text-anchor="middle" font-size="13.5" font-weight="800" fill="${fg}">${s.title}</text>
        <text x="${s.x + 67}" y="76" text-anchor="middle" font-size="11" fill="${subFg}">${s.sub}</text>
      </g>
    `;
  }).join("");

  const pub = engine.getPublicWait();
  const statusLine = `Live now: ${engine.getWaitingTickets().length} waiting  •  Wait time: ${pub ? pub.text : "Closed"}  •  ${engine.edgeStats.inboundCount + engine.edgeStats.outboundCount} text messages sent`;

  container.innerHTML = `
    <svg class="flow-svg" viewBox="0 0 774 140" role="img" aria-label="Five steps of a customer visit">
      <defs>
        <marker id="ov-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
        </marker>
      </defs>
      ${arrows}
      ${nodes}
      <text x="387" y="126" text-anchor="middle" font-size="11.5" font-weight="600" fill="#475569">${esc(statusLine)}</text>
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
