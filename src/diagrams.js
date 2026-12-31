/**
 * Broadway Tag Agency — Truly Responsive Live Flow Diagrams
 *
 * Each diagram renders:
 *   1. Crisp wide horizontal SVG (.flow-svg) on desktop (> 860px)
 *   2. Native stacked vertical flowchart (.diag-stack) on tablet & mobile (<= 860px)
 *
 * Both share the exact same live AgencyEngine state and interactive handlers
 * (data-action, data-eq, data-ov-jump, data-jump) with zero tiny text or horizontal overflow.
 */

import { EQUIPMENT_CATALOG, signLines } from "./agency-engine.js?v=11";

function esc(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function bindDiagramHandlers(container, handlers = {}) {
  container.querySelectorAll('[data-action="kiosk"]').forEach((el) =>
    el.addEventListener("click", () => handlers.onKiosk?.())
  );
  container.querySelectorAll('[data-action="online"]').forEach((el) =>
    el.addEventListener("click", () => handlers.onOnline?.())
  );
  container.querySelectorAll('[data-action="reminders"]').forEach((el) =>
    el.addEventListener("click", () => handlers.onSendReminders?.())
  );
  container.querySelectorAll("[data-jump]").forEach((el) =>
    el.addEventListener("click", () => {
      document.querySelector(el.dataset.jump)?.scrollIntoView({ behavior: "smooth" });
    })
  );
  container.querySelectorAll("[data-eq]").forEach((el) =>
    el.addEventListener("click", () => handlers.onInspectEquipment?.(el.dataset.eq))
  );
}

/**
 * DIAGRAM 1 — STAGE 1: LOBBY LINE INTAKE (Technical View)
 */
export function renderIntakeDiagram(container, engine, mode, handlers = {}) {
  const waiting = engine.getWaitingTickets().length;
  const booked = engine.tickets.filter((t) => t.state === "booked").length;
  const atWindow = engine.tickets.filter((t) => t.state === "called").length;
  const smsTotal = engine.edgeStats.inboundCount + engine.edgeStats.outboundCount;

  container.innerHTML = `
    <svg class="flow-svg" viewBox="0 0 1120 205" role="img" aria-label="Lobby line intake flow diagram">
      <defs>
        <marker id="arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#3b82f6"/>
        </marker>
        <marker id="arr-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981"/>
        </marker>
      </defs>

      <path d="M 248 54 C 300 54, 300 78, 352 78" fill="none" stroke="#3b82f6" stroke-width="2.5" marker-end="url(#arr-blue)"/>
      <path d="M 248 148 C 300 148, 300 124, 352 124" fill="none" stroke="#3b82f6" stroke-width="2.5" marker-end="url(#arr-blue)"/>
      <path d="M 604 102 L 664 102" fill="none" stroke="#3b82f6" stroke-width="2.5" marker-end="url(#arr-blue)"/>
      <path d="M 886 102 L 936 102" fill="none" stroke="#10b981" stroke-width="2.5" marker-end="url(#arr-green)"/>

      <g class="svg-node" data-action="kiosk">
        <rect x="14" y="18" width="234" height="72" rx="10" fill="#ffffff" stroke="#3b82f6" stroke-width="2"/>
        <text x="26" y="39" font-size="10.5" font-weight="800" fill="#1d4ed8">1A. KIOSK TABLET (/kiosk)</text>
        <text x="26" y="59" font-size="12.5" font-weight="700" fill="#0f172a">Walk-In Check-In</text>
        <text x="26" y="77" font-size="10.5" fill="#475569">State: waiting • Issues 6-char code</text>
      </g>

      <g class="svg-node" data-action="online">
        <rect x="14" y="112" width="234" height="72" rx="10" fill="#ffffff" stroke="#0284c7" stroke-width="2"/>
        <text x="26" y="133" font-size="10.5" font-weight="800" fill="#0369a1">1B. PUBLIC EDGE (/join)</text>
        <text x="26" y="153" font-size="12.5" font-weight="700" fill="#0f172a">Booked Until SMS 'HERE'</text>
        <text x="26" y="171" font-size="10.5" fill="#475569">${booked} booked • Edge→Box join.request</text>
      </g>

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

      <g class="svg-node" data-eq="display_tv">
        <rect x="668" y="48" width="218" height="108" rx="11" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/>
        <text x="682" y="71" font-size="10.5" font-weight="800" fill="#475569">LOBBY QUEUE (waiting)</text>
        <text x="682" y="96" font-size="14" font-weight="800" fill="#0f172a">${waiting} Waiting in Lobby</text>
        <text x="682" y="117" font-size="10.5" fill="#475569">priority DESC, sortAt ASC</text>
        <text x="682" y="137" font-size="10" fill="#059669">Independent of Forms &amp; SMS</text>
      </g>

      <g class="svg-node" data-jump="#zone-agents">
        <rect x="940" y="48" width="166" height="108" rx="12" fill="#064e3b" stroke="#10b981" stroke-width="2"/>
        <text x="1023" y="74" text-anchor="middle" font-size="10.5" font-weight="800" fill="#6ee7b7">STAGE 2</text>
        <text x="1023" y="98" text-anchor="middle" font-size="14.5" font-weight="800" fill="#ffffff">Service Counter</text>
        <text x="1023" y="120" text-anchor="middle" font-size="11.5" font-weight="700" fill="#a7f3d0">${atWindow} at counter now</text>
        <text x="1023" y="142" text-anchor="middle" font-size="10" fill="#6ee7b7">Jump to Stage 2 ↓</text>
      </g>
    </svg>

    <div class="diag-stack" aria-label="Lobby line intake flow">
      <div class="diag-pair">
        <button type="button" class="diag-card diag-card-blue" data-action="kiosk">
          <span class="diag-kicker diag-kicker-blue">1A. KIOSK TABLET (/kiosk)</span>
          <strong>Walk-In Check-In</strong>
          <span>State: waiting • Issues 6-char code</span>
        </button>
        <button type="button" class="diag-card diag-card-sky" data-action="online">
          <span class="diag-kicker diag-kicker-sky">1B. PUBLIC EDGE (/join)</span>
          <strong>Booked Until SMS 'HERE'</strong>
          <span>${booked} booked • Edge→Box join.request</span>
        </button>
      </div>
      <div class="diag-arrow">↓</div>
      <button type="button" class="diag-card diag-card-dark diag-card-blue-edge" data-eq="mini_pc">
        <span class="diag-kicker diag-kicker-cyan">BOX LINE ENGINE</span>
        <strong>Lobby Queue &amp; TV</strong>
        <span>Works offline with TV + chime • Optional links to Form Table (B) &amp; SMS (C)</span>
        <span class="diag-pill-dark">${smsTotal} SMS processed ($${engine.edgeStats.estimatedCostUsd.toFixed(3)})</span>
      </button>
      <div class="diag-arrow">↓</div>
      <div class="diag-pair">
        <button type="button" class="diag-card" data-eq="display_tv">
          <span class="diag-kicker">LOBBY QUEUE (waiting)</span>
          <strong>${waiting} Waiting in Lobby</strong>
          <span>priority DESC, sortAt ASC • Independent of Forms &amp; SMS</span>
        </button>
        <button type="button" class="diag-card diag-card-emerald-dark" data-jump="#zone-agents">
          <span class="diag-kicker diag-kicker-mint">STAGE 2</span>
          <strong>Service Counter</strong>
          <span>${atWindow} at counter now • Jump to Stage 2 ↓</span>
        </button>
      </div>
    </div>
  `;

  bindDiagramHandlers(container, handlers);
}

/**
 * DIAGRAM 1B — STANDALONE FORM TABLE DIAGRAM (Overview & Technical View)
 */
export function renderFormTableDiagram(container, engine, mode, handlers = {}) {
  const isOv = mode === "overview";
  const printed = engine.tickets.filter((t) => t.forms === "printed").length + (engine.standalonePrints || 0);
  const filling = engine.tickets.filter((t) => t.forms === "in progress").length;

  const optText = isOv
    ? "Optional connection: If you also use the Lobby Line, a customer can enter their kiosk code to attach forms to their ticket."
    : "Optional bridge: Enter a 6-char kiosk code on /start to mark forms: in progress → printed on Clerk ESP32 stations.";

  container.innerHTML = `
    <svg class="flow-svg" viewBox="0 0 1120 185" role="img" aria-label="Standalone Form Table workflow diagram">
      <defs>
        <marker id="arr-ft" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669"/>
        </marker>
      </defs>

      <path d="M 276 68 L 340 68" fill="none" stroke="#059669" stroke-width="2.6" marker-end="url(#arr-ft)"/>
      <path d="M 624 68 L 688 68" fill="none" stroke="#059669" stroke-width="2.6" marker-end="url(#arr-ft)"/>
      <path d="M 482 114 L 482 138" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="5 4"/>

      <rect x="16" y="20" width="260" height="94" rx="11" fill="#ffffff" stroke="#10b981" stroke-width="2.2"/>
      <text x="30" y="42" font-size="11" font-weight="800" fill="#047857">${isOv ? "1. WALK UP TO FORM TABLE" : "1. STANDALONE TABLET (/ → /session)"}</text>
      <text x="30" y="65" font-size="13.5" font-weight="800" fill="#0f172a">${isOv ? "Pick a form — no ticket needed" : "Pick Flow (Private Sale / Title Only)"}</text>
      <text x="30" y="86" font-size="11" fill="#475569">${isOv ? "No website, no phone, no line required" : "1–10 vehicles • Autofill policy disabled"}</text>
      <text x="30" y="103" font-size="10.5" font-weight="700" fill="#059669">${isOv ? "Works 100% on its own" : "Zero dependency on Lobby Line or Edge"}</text>

      <rect x="344" y="20" width="280" height="94" rx="11" fill="#ecfdf5" stroke="#059669" stroke-width="2.2"/>
      <text x="358" y="42" font-size="11" font-weight="800" fill="#047857">${isOv ? "2. ANSWER EACH QUESTION ONE TIME" : "2. LOCAL BOX FORM ENGINE"}</text>
      <text x="358" y="65" font-size="13.5" font-weight="800" fill="#0f172a">Oklahoma Forms 701-6 &amp; 722-1</text>
      <text x="358" y="86" font-size="11" fill="#065f46">${isOv ? "Shared answers fill both forms neatly" : "Autosave • Box limits enforced • Local SQLite"}</text>
      <text x="358" y="103" font-size="10.5" font-weight="700" fill="#047857">${filling} filling now • ${printed} printed</text>

      <g class="svg-node" data-eq="counter_printer">
        <rect x="692" y="20" width="412" height="94" rx="11" fill="#0f172a" stroke="#10b981" stroke-width="2.2"/>
        <text x="708" y="42" font-size="11" font-weight="800" fill="#6ee7b7">${isOv ? "3. PRINTS DIRECTLY AT YOUR COUNTER" : "3. BROTHER HL PRINTER (src/print/printer.ts)"}</text>
        <text x="708" y="65" font-size="13.5" font-weight="800" fill="#ffffff">${isOv ? "Customer takes paper from counter and signs" : "Prints straight to counter • Stores SHA-256 only"}</text>
        <text x="708" y="86" font-size="11" fill="#cbd5e1">${isOv ? "No browser print dialog • No copies left on tablet" : "Zero PDF files kept in print mode • Admin reprint verifies hash"}</text>
        <text x="708" y="103" font-size="10.5" fill="#6ee7b7">${isOv ? "All customer paperwork stays inside your building" : "Optional: end page offers 3-field Edge renewal reminder"}</text>
      </g>

      <rect x="110" y="138" width="900" height="36" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="5 3"/>
      <text x="560" y="160" text-anchor="middle" font-size="11.5" font-weight="700" fill="#334155">${esc(optText)}</text>
    </svg>

    <div class="diag-stack" aria-label="Standalone Form Table workflow">
      <div class="diag-card diag-card-green">
        <span class="diag-kicker diag-kicker-green">${isOv ? "1. WALK UP TO FORM TABLE" : "1. STANDALONE TABLET (/ → /session)"}</span>
        <strong>${isOv ? "Pick a form — no ticket needed" : "Pick Flow (Private Sale / Title Only)"}</strong>
        <span>${isOv ? "No website, no phone, no line required • Works 100% on its own" : "1–10 vehicles • Autofill policy disabled • Zero dependency on Lobby Line or Edge"}</span>
      </div>
      <div class="diag-arrow diag-arrow-green">↓</div>
      <div class="diag-card diag-card-green-tint">
        <span class="diag-kicker diag-kicker-green">${isOv ? "2. ANSWER EACH QUESTION ONE TIME" : "2. LOCAL BOX FORM ENGINE"}</span>
        <strong>Oklahoma Forms 701-6 &amp; 722-1</strong>
        <span>${isOv ? "Shared answers fill both forms neatly" : "Autosave • Box limits enforced • Local SQLite"} (${filling} filling now • ${printed} printed)</span>
      </div>
      <div class="diag-arrow diag-arrow-green">↓</div>
      <button type="button" class="diag-card diag-card-dark diag-card-green-edge" data-eq="counter_printer">
        <span class="diag-kicker diag-kicker-mint">${isOv ? "3. PRINTS DIRECTLY AT YOUR COUNTER" : "3. BROTHER HL PRINTER (src/print/printer.ts)"}</span>
        <strong>${isOv ? "Customer takes paper from counter and signs" : "Prints straight to counter • Stores SHA-256 only"}</strong>
        <span>${isOv ? "No browser print dialog • No copies left on tablet • Paperwork stays inside your building" : "Zero PDF files kept in print mode • Admin reprint verifies hash"}</span>
      </button>
      <div class="diag-opt-note">${esc(optText)}</div>
    </div>
  `;

  bindDiagramHandlers(container, handlers);
}

/**
 * DIAGRAM 1C — STANDALONE SMS TEXTING & TAG REMINDER SYSTEM (Overview & Technical View)
 */
export function renderSmsSystemDiagram(container, engine, mode, handlers = {}) {
  const isOv = mode === "overview";
  const activeRem = engine.reminders.filter((r) => !r.stoppedAt && !engine.isStopped(r.mobile)).length;
  const stoppedCnt = engine.stoppedMobiles.size;
  const smsTotal = engine.edgeStats.inboundCount + engine.edgeStats.outboundCount;

  const optText = isOv
    ? "Optional connection: If you also use Tool A (Lobby Line), this same phone number can send turn alerts."
    : "Optional bridge: If Tool A (Lobby Line) is enabled, Edge also sends line alerts (joined/3rd/2nd/called/missed) using separate LINE_CONSENT.";

  container.innerHTML = `
    <svg class="flow-svg" viewBox="0 0 1120 225" role="img" aria-label="Standalone SMS texting and yearly tag reminder diagram">
      <defs>
        <marker id="arr-sms" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed"/>
        </marker>
      </defs>

      <path d="M 314 42 C 354 42, 354 78, 394 78" fill="none" stroke="#7c3aed" stroke-width="2.4" marker-end="url(#arr-sms)"/>
      <path d="M 314 102 L 394 102" fill="none" stroke="#7c3aed" stroke-width="2.4" marker-end="url(#arr-sms)"/>
      <path d="M 314 156 C 354 156, 354 128, 394 128" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#arr-sms)"/>
      <path d="M 730 100 L 792 100" fill="none" stroke="#7c3aed" stroke-width="2.6" marker-end="url(#arr-sms)"/>
      <path d="M 562 172 L 562 186" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="5 3"/>

      <rect x="14" y="14" width="298" height="54" rx="10" fill="#ffffff" stroke="#7c3aed" stroke-width="2"/>
      <text x="28" y="34" font-size="10.5" font-weight="800" fill="#6d28d9">${isOv ? "1. CUSTOMER SELF-SIGNUP WEB FORM" : "1. PUBLIC WEB FORM (/remind)"}</text>
      <text x="28" y="54" font-size="11.5" fill="#334155">${isOv ? "Customer scans QR or visits site • Checks box" : "Standalone Edge form • Works if Box is offline"}</text>

      <rect x="14" y="75" width="298" height="54" rx="10" fill="#faf5ff" stroke="#7c3aed" stroke-width="2"/>
      <text x="28" y="95" font-size="10.5" font-weight="800" fill="#6d28d9">${isOv ? "2. TAG EMPLOYEE COUNTER OPT-IN" : "2. STAFF COUNTER OPT-IN (source: counter)"}</text>
      <text x="28" y="115" font-size="11.5" fill="#334155">${isOv ? "Clerk enters number &amp; month with permission" : "Staff records explicit consent • Logs clerk + version"}</text>

      <rect x="14" y="136" width="298" height="44" rx="10" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="4 3"/>
      <text x="28" y="154" font-size="10" font-weight="800" fill="#475569">${isOv ? "OPTIONAL: AFTER FORM TABLE (TOOL B)" : "OPTIONAL: POST-FORMS (POST /reminder)"}</text>
      <text x="28" y="170" font-size="10.5" fill="#64748b">${isOv ? "Offers reminder after printing title forms" : "Box→Edge reminder.add (Box keeps zero copy)"}</text>

      <rect x="398" y="16" width="328" height="156" rx="12" fill="#0f172a" stroke="#a855f7" stroke-width="2.2"/>
      <text x="414" y="38" font-size="11" font-weight="800" fill="#c084fc">${isOv ? "TEXTING &amp; REMINDER SERVICE (405) 341-1400" : "EDGE SMS &amp; REMINDER ENGINE (405) 341-1400"}</text>
      <text x="414" y="60" font-size="13.5" font-weight="800" fill="#ffffff">${activeRem} Active Reminder(s) • ${stoppedCnt} Stopped</text>
      <text x="414" y="82" font-size="11" fill="#e2e8f0">${isOv ? "• Keeps only 3 items: phone, month, car name" : "• 3 fields only + consents table (max 5/number)"}</text>
      <text x="414" y="100" font-size="11" fill="#e2e8f0">${isOv ? "• Sends 30 days early (9 AM – 8 PM local)" : "• Scheduler every 10m (30d ahead, 9:00–20:00 CT)"}</text>
      <text x="414" y="118" font-size="11" fill="#e2e8f0">${isOv ? "• Honors STOP and HELP automatically" : "• parseReply(): STOP halts all • Hosted SMS LOA"}</text>
      <rect x="414" y="132" width="296" height="26" rx="6" fill="#3b0764"/>
      <text x="562" y="149" text-anchor="middle" font-size="10.5" font-weight="700" fill="#e9d5ff">${isOv ? `Cox desk voice calls stay unchanged • ${smsTotal} texts sent` : `Cox Voice untouched • ${smsTotal} SMS ($${engine.edgeStats.estimatedCostUsd.toFixed(3)})`}</text>

      <rect x="796" y="24" width="310" height="140" rx="12" fill="#ffffff" stroke="#7c3aed" stroke-width="2.2"/>
      <text x="812" y="47" font-size="11" font-weight="800" fill="#6d28d9">${isOv ? "CUSTOMER PHONE" : "CUSTOMER MOBILE (A2P 10DLC)"}</text>
      <text x="812" y="70" font-size="13.5" font-weight="800" fill="#0f172a">${isOv ? "One text each year before tag expires" : "Annual Reminder + Two-Way Replies"}</text>
      <text x="812" y="92" font-size="11" fill="#475569">${isOv ? "• Moves ahead 12 months after each text" : "• Auto-rolls month +12m until STOP"}</text>
      <text x="812" y="110" font-size="11" fill="#475569">${isOv ? "• Customer replies STOP at any time" : "• STOP / UNSUBSCRIBE / QUIT → stops table"}</text>
      <text x="812" y="128" font-size="11" fill="#475569">${isOv ? "• Customer replies HELP for office info" : "• HELP / INFO → fixed carrier-required reply"}</text>
      <text x="812" y="149" font-size="10.5" font-weight="700" fill="#7c3aed">${isOv ? "Works 100% without Lobby Line or Form Table" : "Zero dependency on Lobby Line or Box"}</text>

      <rect x="56" y="186" width="1008" height="30" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="5 3"/>
      <text x="560" y="205" text-anchor="middle" font-size="11" font-weight="700" fill="#334155">${esc(optText)}</text>
    </svg>

    <div class="diag-stack" aria-label="Standalone SMS and yearly tag reminder workflow">
      <div class="diag-pair">
        <div class="diag-card diag-card-purple">
          <span class="diag-kicker diag-kicker-purple">${isOv ? "1. CUSTOMER SELF-SIGNUP WEB FORM" : "1. PUBLIC WEB FORM (/remind)"}</span>
          <strong>${isOv ? "Customer scans QR or visits website" : "Standalone Edge web signup"}</strong>
          <span>${isOv ? "Enters phone, month &amp; car name • Checks consent box" : "Works even if Box is offline • Unchecked consent"}</span>
        </div>
        <div class="diag-card diag-card-purple-tint">
          <span class="diag-kicker diag-kicker-purple">${isOv ? "2. TAG EMPLOYEE COUNTER OPT-IN" : "2. STAFF COUNTER OPT-IN (source: counter)"}</span>
          <strong>${isOv ? "Clerk signs up customer with permission" : "Staff records explicit consent"}</strong>
          <span>${isOv ? "Enters phone, month &amp; car name at desk" : "Logs clerk name, timestamp &amp; consent version"}</span>
        </div>
      </div>
      <div class="diag-arrow diag-arrow-purple">↓</div>
      <div class="diag-card diag-card-dark diag-card-purple-edge">
        <span class="diag-kicker diag-kicker-lavender">${isOv ? "TEXTING &amp; REMINDER SERVICE (405) 341-1400" : "EDGE SMS &amp; REMINDER ENGINE (405) 341-1400"}</span>
        <strong>${activeRem} Active Reminder(s) • ${stoppedCnt} Stopped</strong>
        <span>${isOv ? "Keeps only 3 items (phone, month, car name) • Sends 30 days early (9 AM–8 PM) • Honors STOP &amp; HELP" : "3 fields only + consents table (max 5/number) • Scheduler every 10m (30d ahead, 9:00–20:00 CT) • Hosted SMS LOA"}</span>
        <span class="diag-pill-purple">${isOv ? `Cox desk voice calls stay unchanged • ${smsTotal} texts sent` : `Cox Voice untouched • ${smsTotal} SMS ($${engine.edgeStats.estimatedCostUsd.toFixed(3)})`}</span>
      </div>
      <div class="diag-arrow diag-arrow-purple">↓</div>
      <div class="diag-card diag-card-purple">
        <span class="diag-kicker diag-kicker-purple">${isOv ? "CUSTOMER PHONE" : "CUSTOMER MOBILE (A2P 10DLC)"}</span>
        <strong>${isOv ? "One text each year before tag expires" : "Annual Reminder + Two-Way Replies"}</strong>
        <span>${isOv ? "Moves ahead 12 months after each text • Reply STOP anytime • Reply HELP for info • Works without Lobby or Forms" : "Auto-rolls +12m until STOP • STOP/QUIT halts all • HELP returns fixed agency info • Zero dependency on Box"}</span>
      </div>
      <div class="diag-opt-note">${esc(optText)}</div>
    </div>
  `;

  bindDiagramHandlers(container, handlers);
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
    const statusText = st.paused ? "Paused" : cur ? `#${cur.number} ${cur.shortName}` : "Ready";
    return `
      <g class="svg-node" data-eq="${st.id}">
        <rect x="${x}" y="22" width="154" height="82" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
        <text x="${x + 12}" y="42" font-size="11" font-weight="800" fill="#475569">${esc(st.name)} • ${esc(st.clerkName)}</text>
        <text x="${x + 12}" y="64" font-size="13" font-weight="800" fill="#0f172a">${esc(statusText)}</text>
        <text x="${x + 12}" y="84" font-size="10.5" fill="#475569">${cur ? `forms: ${cur.forms}` : "ESP-NOW station"}</text>
      </g>
    `;
  }).join("");

  const mobileWins = engine.stations.map((st) => {
    const cur = st.activeTicketId ? engine.tickets.find((t) => t.id === st.activeTicketId && t.state === "called") : null;
    const cls = st.paused ? "diag-card-amber" : cur ? "diag-card-green-tint" : "diag-card-blue";
    const statusText = st.paused ? "Paused" : cur ? `#${cur.number} ${cur.shortName}` : "Ready";
    return `
      <button type="button" class="diag-card ${cls}" data-eq="${st.id}">
        <span class="diag-kicker">${esc(st.name)} • ${esc(st.clerkName)}</span>
        <strong>${esc(statusText)}</strong>
        <span>${cur ? `forms: ${cur.forms}` : "ESP-NOW station"}</span>
      </button>
    `;
  }).join("");

  const tvLine = !engine.agencyOpen
    ? "Agency Closed"
    : called.length > 0
      ? called.slice(0, 2).map((t) => `${engine.getScreenName(t)} (#${t.number}) — Come to counter`).join("  |  ")
      : "Counter Open — Check In at Kiosk";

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

      <path d="M 248 92 L 306 92" fill="none" stroke="#7c3aed" stroke-width="2.5" marker-end="url(#arr-purp)"/>
      <path d="M 248 164 L 306 164" fill="none" stroke="#7c3aed" stroke-width="2.5" marker-end="url(#arr-purp)"/>
      <path d="M 555 106 L 555 126" fill="none" stroke="#475569" stroke-width="2.2" marker-end="url(#arr-dark)"/>
      <path d="M 812 64 L 866 64" fill="none" stroke="#10b981" stroke-width="2.2" marker-end="url(#arr-dark)"/>
      <path d="M 812 164 L 866 164" fill="none" stroke="#7c3aed" stroke-width="2.2" marker-end="url(#arr-purp)"/>

      <g class="svg-node" data-eq="esp32_dial">
        <rect x="14" y="22" width="232" height="176" rx="12" fill="#0f172a" stroke="${dialAccent}" stroke-width="2.5"/>
        <text x="130" y="45" text-anchor="middle" font-size="11" font-weight="800" fill="${dialAccent}">CROWPANEL 1.28" DIAL</text>
        <circle cx="130" cy="108" r="42" fill="#020617" stroke="${dialAccent}" stroke-width="5"/>
        <text x="130" y="108" text-anchor="middle" font-size="28" font-weight="900" fill="${dialAccent}">${dialShown !== null ? dialShown : "--"}</text>
        <text x="130" y="128" text-anchor="middle" font-size="11" fill="#cbd5e1">minutes</text>
        <text x="130" y="176" text-anchor="middle" font-size="10.5" fill="#94a3b8">POST /api/device/wait (2h timer)</text>
      </g>

      ${winBoxes}

      <g class="svg-node" data-eq="display_tv">
        <rect x="310" y="130" width="490" height="68" rx="10" fill="#0b1220" stroke="#7c3aed" stroke-width="2"/>
        <text x="326" y="151" font-size="11" font-weight="800" fill="#c4b5fd">LOBBY DISPLAY TV (/board • SSE LIVE STREAM)</text>
        <text x="784" y="151" text-anchor="end" font-size="11" font-weight="800" fill="#fde047">${esc(pub ? pub.text : "Closed")}</text>
        <text x="326" y="179" font-size="14" font-weight="800" fill="#4ade80">${esc(tvLine)}</text>
      </g>

      <g class="svg-node" data-eq="counter_printer">
        <rect x="870" y="22" width="236" height="82" rx="10" fill="#ecfdf5" stroke="#10b981" stroke-width="2"/>
        <text x="884" y="42" font-size="11" font-weight="800" fill="#047857">BROTHER HL (src/print)</text>
        <text x="884" y="64" font-size="13" font-weight="800" fill="#0f172a">${printedCount} Packet(s) Printed</text>
        <text x="884" y="84" font-size="10.5" fill="#065f46">Stores SHA-256 only • Zero PDF kept</text>
      </g>

      <g class="svg-node" data-eq="window_sign">
        <rect x="870" y="124" width="236" height="74" rx="10" fill="#090d16" stroke="#f59e0b" stroke-width="2"/>
        <text x="988" y="143" text-anchor="middle" font-size="10" font-weight="700" fill="#94a3b8">64×32 LED SIGN (role: sign)</text>
        <text x="988" y="166" text-anchor="middle" font-size="15" font-weight="900" fill="#fbbf24" font-family="ui-monospace, monospace">${esc(sign1)}</text>
        <text x="988" y="186" text-anchor="middle" font-size="16" font-weight="900" fill="#4ade80" font-family="ui-monospace, monospace">${esc(sign2 || "—")}</text>
      </g>
    </svg>

    <div class="diag-stack" aria-label="Counter staff and signage loop">
      <div class="diag-trio">${mobileWins}</div>
      <div class="diag-arrow">↓</div>
      <button type="button" class="diag-card diag-card-dark diag-card-purple-edge" data-eq="display_tv">
        <span class="diag-kicker diag-kicker-lavender">LOBBY DISPLAY TV (/board • SSE LIVE) • ${esc(pub ? pub.text : "Closed")}</span>
        <strong style="color:#4ade80;">${esc(tvLine)}</strong>
      </button>
      <div class="diag-pair">
        <button type="button" class="diag-card diag-card-dark" style="border-color:${dialAccent};" data-eq="esp32_dial">
          <span class="diag-kicker" style="color:${dialAccent};">CROWPANEL 1.28" DIAL</span>
          <strong style="color:${dialAccent};">${dialShown !== null ? `${dialShown} min` : "--"}</strong>
          <span>POST /api/device/wait (2h timer)</span>
        </button>
        <button type="button" class="diag-card diag-card-dark" style="border-color:#f59e0b;" data-eq="window_sign">
          <span class="diag-kicker" style="color:#fbbf24;">64×32 LED SIGN</span>
          <strong style="color:#4ade80;font-family:ui-monospace,monospace;">${esc(sign1)} ${esc(sign2 || "")}</strong>
          <span>${printedCount} packet(s) printed on Brother HL</span>
        </button>
      </div>
    </div>
  `;

  bindDiagramHandlers(container, handlers);
}

/**
 * DIAGRAM 3 — STAGE 3: PRIVACY BOUNDARY & INFRASTRUCTURE (BOX <-> EDGE + COX)
 */
export function renderSystemDiagram(container, engine, mode, handlers = {}) {
  const activeRem = engine.reminders.filter((r) => !r.stoppedAt && !engine.isStopped(r.mobile)).length;

  container.innerHTML = `
    <svg class="flow-svg" viewBox="0 0 1120 250" role="img" aria-label="On-site Box vs Public Edge privacy architecture diagram">
      <defs>
        <marker id="arr-link" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed"/>
        </marker>
      </defs>

      <rect x="12" y="12" width="528" height="226" rx="14" fill="#f0fdf4" stroke="#10b981" stroke-width="2" stroke-dasharray="6 4"/>
      <text x="28" y="34" font-size="11.5" font-weight="800" fill="#047857">THE BOX — ON-SITE OFFICE (ALL FORMS PII STAYS HERE)</text>

      <g class="svg-node" data-eq="mini_pc">
        <rect x="28" y="48" width="242" height="86" rx="10" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
        <text x="42" y="69" font-size="11" font-weight="800" fill="#38bdf8">DELL MICRO (16 GB) + UPS + LILYGO T5</text>
        <text x="42" y="90" font-size="12.5" font-weight="700" fill="#ffffff">SQLite • ESP-NOW (/dev/ttyACM0)</text>
        <text x="42" y="110" font-size="10.5" fill="#94a3b8">LMK/PMK + HMAC-SHA256 • Tailscale • B2</text>
      </g>

      <g class="svg-node" data-eq="counter_printer">
        <rect x="284" y="48" width="240" height="86" rx="10" fill="#ffffff" stroke="#10b981" stroke-width="2"/>
        <text x="298" y="69" font-size="11" font-weight="800" fill="#047857">BROTHER HL PRINTER</text>
        <text x="298" y="90" font-size="12.5" font-weight="700" fill="#0f172a">Oklahoma 701-6 &amp; 722-1</text>
        <text x="298" y="110" font-size="10.5" fill="#475569">Fills locally • Keeps SHA-256 hash only</text>
      </g>

      <g class="svg-node" data-eq="esp32_dial">
        <rect x="28" y="148" width="158" height="72" rx="9" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.8"/>
        <text x="40" y="169" font-size="11" font-weight="800" fill="#0f172a">Dial + LED Sign</text>
        <text x="40" y="188" font-size="10.5" fill="#475569">CrowPanel + 64×32</text>
        <text x="40" y="205" font-size="10" fill="#64748b">ESP-NOW encrypted</text>
      </g>
      <g class="svg-node" data-eq="clerk_esp_1">
        <rect x="198" y="148" width="158" height="72" rx="9" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.8"/>
        <text x="210" y="169" font-size="11" font-weight="800" fill="#0f172a">3× Station ESP32s</text>
        <text x="210" y="188" font-size="10.5" fill="#475569">Waveshare 4" Touch</text>
        <text x="210" y="205" font-size="10" fill="#64748b">/api/device/station/*</text>
      </g>
      <g class="svg-node" data-eq="kiosk_tablet">
        <rect x="368" y="148" width="156" height="72" rx="9" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.8"/>
        <text x="380" y="169" font-size="11" font-weight="800" fill="#0f172a">Board + Kiosk + Forms</text>
        <text x="380" y="188" font-size="10.5" fill="#475569">/board, /kiosk, /start</text>
        <text x="380" y="205" font-size="10" fill="#64748b">Chrome managed policy</text>
      </g>

      <path d="M 544 124 L 642 124" fill="none" stroke="#7c3aed" stroke-width="3" marker-start="url(#arr-link)" marker-end="url(#arr-link)"/>
      <rect x="546" y="76" width="94" height="40" rx="7" fill="#ede9fe" stroke="#7c3aed" stroke-width="1.5"/>
      <text x="593" y="93" text-anchor="middle" font-size="10" font-weight="800" fill="#5b21b6">WIREGUARD</text>
      <text x="593" y="108" text-anchor="middle" font-size="9.5" font-weight="700" fill="#6d28d9">Strict Zod</text>

      <rect x="646" y="12" width="462" height="226" rx="14" fill="#eff6ff" stroke="#3b82f6" stroke-width="2" stroke-dasharray="6 4"/>
      <text x="662" y="34" font-size="12" font-weight="800" fill="#1d4ed8">THE EDGE (PUBLIC CLOUD) &amp; EXISTING COX VOICE</text>

      <g class="svg-node" data-eq="mini_pc">
        <rect x="662" y="48" width="212" height="86" rx="10" fill="#ffffff" stroke="#3b82f6" stroke-width="2"/>
        <text x="676" y="69" font-size="11" font-weight="800" fill="#1d4ed8">PUBLIC EDGE SERVER</text>
        <text x="676" y="90" font-size="12.5" font-weight="700" fill="#0f172a">/join, /t/:token, /remind</text>
        <text x="676" y="110" font-size="10.5" fill="#475569">Zero forms data (test-enforced)</text>
      </g>

      <g class="svg-node" data-action="reminders">
        <rect x="884" y="48" width="208" height="86" rx="10" fill="#ffffff" stroke="#0284c7" stroke-width="2"/>
        <text x="898" y="69" font-size="11" font-weight="800" fill="#0369a1">EDGE REMINDERS DB</text>
        <text x="898" y="90" font-size="12.5" font-weight="700" fill="#0f172a">${activeRem} Active Reminder(s)</text>
        <text x="898" y="110" font-size="10.5" fill="#475569">mobile + month + label (+12m)</text>
      </g>

      <g class="svg-node" data-eq="cox_phone">
        <rect x="662" y="148" width="430" height="72" rx="10" fill="#ffffff" stroke="#059669" stroke-width="2"/>
        <text x="678" y="170" font-size="11" font-weight="800" fill="#047857">COX BUSINESS VOICEMANAGER — VOICE UNTOUCHED</text>
        <text x="678" y="191" font-size="12.5" font-weight="700" fill="#0f172a">Voice calls still ring your current desk phones on (405) 341-1400</text>
        <text x="678" y="209" font-size="10.5" fill="#475569">SMS/MMS routed via Hosted SMS LOA + A2P 10DLC</text>
      </g>
    </svg>

    <div class="diag-stack" aria-label="On-site Box vs Public Edge privacy architecture">
      <div class="diag-group diag-group-green">
        <div class="diag-group-title diag-kicker-green">THE BOX — ON-SITE OFFICE (ALL FORMS PII STAYS HERE)</div>
        <div class="diag-pair">
          <button type="button" class="diag-card diag-card-dark diag-card-blue-edge" data-eq="mini_pc">
            <span class="diag-kicker diag-kicker-cyan">DELL MICRO (16 GB) + UPS + LILYGO T5</span>
            <strong>SQLite • ESP-NOW (/dev/ttyACM0)</strong>
            <span>LMK/PMK + HMAC-SHA256 • Tailscale • B2</span>
          </button>
          <button type="button" class="diag-card diag-card-green" data-eq="counter_printer">
            <span class="diag-kicker diag-kicker-green">BROTHER HL PRINTER</span>
            <strong>Oklahoma 701-6 &amp; 722-1</strong>
            <span>Fills locally • Keeps SHA-256 hash only</span>
          </button>
        </div>
        <div class="diag-trio">
          <button type="button" class="diag-card" data-eq="esp32_dial"><strong>Dial + LED Sign</strong><span>CrowPanel + 64×32</span></button>
          <button type="button" class="diag-card" data-eq="clerk_esp_1"><strong>3× Station ESP32s</strong><span>Waveshare 4" Touch</span></button>
          <button type="button" class="diag-card" data-eq="kiosk_tablet"><strong>Board + Kiosk + Forms</strong><span>Chrome managed policy</span></button>
        </div>
      </div>

      <div class="diag-bridge-pill">⇅ WIREGUARD TUNNEL • STRICT ZOD • ZERO FORMS DATA CROSSES ⇅</div>

      <div class="diag-group diag-group-blue">
        <div class="diag-group-title diag-kicker-blue">THE EDGE (PUBLIC CLOUD) &amp; EXISTING COX VOICE</div>
        <div class="diag-pair">
          <button type="button" class="diag-card diag-card-blue" data-eq="mini_pc">
            <span class="diag-kicker diag-kicker-blue">PUBLIC EDGE SERVER</span>
            <strong>/join, /t/:token, /remind</strong>
            <span>Zero forms data (test-enforced)</span>
          </button>
          <button type="button" class="diag-card diag-card-sky" data-action="reminders">
            <span class="diag-kicker diag-kicker-sky">EDGE REMINDERS DB</span>
            <strong>${activeRem} Active Reminder(s)</strong>
            <span>mobile + month + label (+12m)</span>
          </button>
        </div>
        <button type="button" class="diag-card diag-card-green" data-eq="cox_phone">
          <span class="diag-kicker diag-kicker-green">COX BUSINESS VOICEMANAGER — VOICE UNTOUCHED</span>
          <strong>Voice calls still ring your current desk phones on (405) 341-1400</strong>
          <span>SMS/MMS routed via Hosted SMS LOA + A2P 10DLC</span>
        </button>
      </div>
    </div>
  `;

  bindDiagramHandlers(container, handlers);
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
 * OVERVIEW DIAGRAM A — Ultra-clean ASD-STE100 3-Step Lobby Line Flow (Desktop SVG + Mobile Stack)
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

  const mobileSteps = steps.map((s, idx) => {
    const isCurrent = s.n === activeStep;
    const isPast = s.n < activeStep;
    const cls = isCurrent ? "diag-card-active-blue" : isPast ? "diag-card-green-tint" : "";
    return `
      <button type="button" class="diag-card ${cls}" data-ov-jump="${s.n}">
        <strong>${s.title}</strong>
        <span>${s.sub}</span>
      </button>
      ${idx < steps.length - 1 ? `<div class="diag-arrow">↓</div>` : ""}
    `;
  }).join("");

  const pub = engine.getPublicWait();
  const statusLine = `Lobby line now: ${engine.getWaitingTickets().length} waiting • Wait time: ${pub ? pub.text : "Closed"} • Works on its own (optional link to Tool C for texts)`;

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

    <div class="diag-stack" aria-label="Three steps of the lobby line and wait system">
      ${mobileSteps}
      <div class="diag-opt-note">${esc(statusLine)}</div>
    </div>
  `;
}

/**
 * OVERVIEW DIAGRAM B — Ultra-clean 2-Box ASD-STE100 Privacy Picture (Desktop SVG + Mobile Stack)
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

    <div class="diag-stack" aria-label="Private office data versus public website data">
      <div class="diag-group diag-group-green">
        <div class="diag-group-title diag-kicker-green">Inside your office (Private)</div>
        <ul class="diag-list">
          <li>Oklahoma title forms (701-6 and 722-1)</li>
          <li>Customer names, addresses, and vehicle numbers</li>
          <li>Your counter printer and office computer</li>
        </ul>
        <div class="diag-foot-green">This data never goes to the public website.</div>
      </div>
      <div class="diag-bridge-pill">NO FORMS LEAVE YOUR OFFICE</div>
      <div class="diag-group diag-group-blue">
        <div class="diag-group-title diag-kicker-blue">On the website and phone line (Public)</div>
        <ul class="diag-list">
          <li>Current wait time and open hours</li>
          <li>Ticket numbers and turn text messages</li>
          <li>Yearly tag reminders (phone, month, and car name)</li>
        </ul>
        <div class="diag-foot-blue">Your current Cox desk phones keep working as usual.</div>
      </div>
    </div>
  `;
}
