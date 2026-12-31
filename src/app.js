/**
 * Broadway Tag Agency — Live Demonstration Controller
 *
 * Two distinct experiences powered by the exact same live AgencyEngine:
 *   - "overview" (ASD-STE100 plain English, 5-step guided story, zero clutter)
 *   - "tech"     (Full engineering workbench: 4 interactive phones, 3 ESP32 stations,
 *                 Box <-> Edge diagrams, renewal DB, and live protocol log)
 */

import {
  AGENCY_CONFIG,
  AgencyEngine,
  EQUIPMENT_CATALOG,
  POSTED_LIMIT_MS,
  REMINDER_CONSENT,
  fillWords,
  formatMobileDisplay,
  remainingText,
  signLines,
} from "./agency-engine.js?v=11";
import {
  getEquipmentInfo,
  renderFormTableDiagram,
  renderIntakeDiagram,
  renderOverviewFlowDiagram,
  renderOverviewPrivacyDiagram,
  renderProcessingDiagram,
  renderSmsSystemDiagram,
  renderSystemDiagram,
} from "./diagrams.js?v=11";
import { renderAdminWebUi, renderAgentWebUi } from "./web-uis.js?v=11";

const engine = new AgencyEngine();
const $ = (id) => document.getElementById(id);

const urlMode = new URLSearchParams(window.location.search).get("view");
const VALID_MODES = new Set(["overview", "agent", "admin", "tech"]);
let viewMode = VALID_MODES.has(urlMode) ? urlMode : "overview";
let ovStep = 1;
let activeModalTicketId = null;
let selectedEquipmentId = null;
let autoPlayTimers = [];

const agentUiState = {
  stationId: "clerk_esp_2",
  confirmSkipTicketId: null,
  quickWaitMin: null,
  flashMsg: "",
};

const adminUiState = {
  tab: "wait",
  waitSelectMin: null,
  draftAgencyName: null,
  draftWords: null,
  textsProblems: {},
  textsSaved: false,
  hoursSaved: false,
};

// Shared state for the live Lobby Form Tablet UI (supports standalone forms-only OR ticket-linked!)
const tabletState = {
  screen: "live", // "start" | "live" | "printed"  (starts on "live" so the real forms UI is immediately visible!)
  flowLabel: "Title transfer from a private sale (Forms 701-6 and 722-1)",
  linkedTicketId: null, // null = standalone forms-only visitor (no line needed)
  lastHash: null,
  reminderSaved: false,
};

// Shared state for the standalone SMS & Tag Reminders module (/remind + Staff Counter Opt-In)
const smsUiState = {
  tab: "web", // "web" | "staff"
  selectedMobile: "+14055550134",
  mobileInput: "",
  monthInput: "",
  labelInput: "",
  staffName: "Heather",
  consentChecked: false,
  problems: {},
  successMsg: "",
};

const OV_STEPS = {
  1: {
    title: "Step 1: Customer checks in",
    body: "A walk-in customer taps the check-in stand in the lobby. The system gives the customer a ticket number and puts them in line. No phone or text message is needed.",
  },
  2: {
    title: "Step 2: Clerk calls the next customer",
    body: "A clerk presses Call next on their counter pad. The lobby TV chimes and shows the customer's name to come to the counter, without specifying a window number. If you also connect Tool C, the customer gets a text to come to the counter too.",
  },
  3: {
    title: "Step 3: Staff sets the wait time",
    body: "Staff turns the wall dial to choose the wait time in 5-minute steps. One press updates the lobby TV, the front window sign, and the website at one time. After 2 hours, the light ring turns amber to remind staff to confirm it.",
  },
};

function isOverview() {
  return viewMode === "overview";
}

function setViewMode(mode, adminTab = null) {
  viewMode = VALID_MODES.has(mode) ? mode : "overview";
  if (adminTab) adminUiState.tab = adminTab;

  document.body.classList.toggle("view-overview", viewMode === "overview");
  document.body.classList.toggle("view-agent", viewMode === "agent");
  document.body.classList.toggle("view-admin", viewMode === "admin");
  document.body.classList.toggle("view-tech", viewMode === "tech");

  $("mode-overview").classList.toggle("active", viewMode === "overview");
  $("mode-agent").classList.toggle("active", viewMode === "agent");
  $("mode-admin").classList.toggle("active", viewMode === "admin");
  $("mode-tech").classList.toggle("active", viewMode === "tech");

  const u = new URL(window.location.href);
  u.searchParams.set("view", viewMode);
  window.history.replaceState({}, "", u);

  renderAll();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function clearAutoPlay() {
  autoPlayTimers.forEach((t) => clearTimeout(t));
  autoPlayTimers = [];
  if ($("sc-autoplay")) $("sc-autoplay").textContent = "▶ Auto-Play Full Flow";
  if ($("ov-play-all")) $("ov-play-all").textContent = "▶ Play all 3 steps";
}

function scheduleStep(delayMs, fn) {
  autoPlayTimers.push(setTimeout(fn, delayMs));
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function hexColorCss(num) {
  return `#${Number(num).toString(16).padStart(6, "0")}`;
}

function pickIdleCustomer() {
  const openIds = new Set(
    engine.tickets
      .filter((t) => ["booked", "waiting", "called", "missed"].includes(t.state))
      .map((t) => t.customerId)
  );
  return engine.getCustomerList().find((c) => !openIds.has(c.id)) || engine.getCustomer("cust_sarah");
}

function openFormModal({ customerId, ticketId = null, source = "Form Tablet" }) {
  const cust = engine.getCustomer(customerId);
  const tk = ticketId ? engine.tickets.find((t) => t.id === ticketId) : null;
  activeModalTicketId = tk ? tk.id : null;

  if (isOverview()) {
    $("fm-title").textContent = "Oklahoma Vehicle Title Forms (701-6 and 722-1)";
    $("fm-sub").textContent = cust
      ? `Example customer: ${cust.firstName} ${cust.lastName} (${cust.vehicle}). Answer each question one time.`
      : "Answer each question one time. The finished forms print at your counter.";
  } else {
    $("fm-title").textContent = tk
      ? `Form Tablet (/start) — Ticket #${tk.number} (${tk.code}) • ${cust ? cust.shortName : ""}`
      : "Oklahoma Vehicle Title Forms (701-6 & 722-1)";
    $("fm-sub").textContent = cust
      ? `${cust.vehicle} • ${source} • Prints to Brother Counter Printer (Box keeps SHA-256 only)`
      : "Live Oklahoma 701-6 & 722-1 generator";
  }

  $("fm-print-btn").hidden = false;
  $("fm-rem-wrap").hidden = !tk;

  const iframe = $("form-iframe");
  if (!iframe.src || iframe.src === "about:blank") {
    iframe.src = "./forms-app/index.html";
  }
  $("form-modal").hidden = false;
}

function closeFormModal() {
  $("form-modal").hidden = true;
}

// ============================================================================
// DIAL CANVAS HELPER (shared by Overview dial and Technical View dial)
// ============================================================================
function drawCrowPanelCanvas(canvas, bezelEl) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const cx = w / 2;
  const r = cx - 10;

  const d = engine.dial;
  const state = engine.getDialPostedState();
  const pending = d.pendingMinutes !== null;
  const shown = pending ? d.pendingMinutes : d.postedMinutes;
  const accent = pending ? "#40a0ff" : state === "fresh" ? "#00dc50" : "#ffb000";

  if (bezelEl) {
    bezelEl.className = `crowpanel-bezel ${pending ? "led-blue" : state === "fresh" ? "led-green" : "led-amber"}`;
  }

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, w, w);

  ctx.lineWidth = 10;
  ctx.strokeStyle = "#282828";
  ctx.beginPath();
  ctx.arc(cx, cx, r, 0, Math.PI * 2);
  ctx.stroke();

  let frac = 0;
  if (pending) frac = Math.min(1, d.pendingMinutes / 60);
  else if (d.postedMinutes !== null) frac = Math.max(0, Math.min(1, engine.getDialRemainingMs() / POSTED_LIMIT_MS));

  if (frac > 0) {
    ctx.strokeStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, cx, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#969696";
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText("WAIT", cx, 42);

  ctx.fillStyle = accent;
  ctx.font = "bold 48px system-ui, sans-serif";
  ctx.fillText(shown !== null ? String(shown) : "--", cx, 86);

  ctx.fillStyle = "#969696";
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.fillText("min", cx, 116);

  ctx.fillStyle = "#ffffff";
  ctx.font = "600 12px system-ui, sans-serif";
  const sub = pending
    ? "Press to set"
    : d.postedMinutes === null
      ? "Auto wait"
      : remainingText(engine.getDialRemainingMinutes());
  ctx.fillText(sub, cx, 138);

  const showFlash = d.flashText && Date.now() < d.flashUntilRealMs;
  if (showFlash) {
    ctx.fillStyle = accent;
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.fillText(d.flashText, cx, 156);
  } else if (d.speed !== 1) {
    ctx.fillStyle = "#ffb000";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.fillText("Clock 60x", cx, 156);
  }
}

// ============================================================================
// LIVE FORM ENTRY TABLET UI (Overview & Technical View)
// Shows the exact tablet interface: "What do you need today?" -> real forms UI -> "Your forms are printing"
// ============================================================================
function renderFormTablet(mountEl, mode) {
  if (!mountEl) return;
  const isOv = mode === "overview";
  const linkedTk = tabletState.linkedTicketId
    ? engine.tickets.find((t) => t.id === tabletState.linkedTicketId)
    : null;

  const statusTag = linkedTk
    ? `Ticket #${linkedTk.number} (${linkedTk.shortName}${isOv ? "" : ` • ${linkedTk.code}`})`
    : isOv ? "Forms only (no line ticket)" : "Standalone /session (no line ticket)";

  // Preserve live iframe across unrelated state re-renders when already showing screen === 'live'
  const existingIframe = mountEl.querySelector("iframe.tablet-iframe");
  if (tabletState.screen === "live" && existingIframe && mountEl.dataset.renderedMode === mode && mountEl.dataset.renderedTicket === String(tabletState.linkedTicketId || "")) {
    const badge = mountEl.querySelector(".tablet-live-status");
    if (badge) badge.textContent = statusTag;
    return;
  }

  mountEl.dataset.renderedMode = mode;
  mountEl.dataset.renderedTicket = String(tabletState.linkedTicketId || "");

  mountEl.innerHTML = `
    <div class="tablet-frame">
      <div class="tablet-topbar">
        <div class="tablet-topbar-left">
          <span class="tablet-cam-dot"></span>
          <span>${isOv ? "Form Table Tablet • Autofill Off" : "Form Tablet (/ or /start) • Chrome Autofill Policy Disabled"}</span>
        </div>
        <div class="tablet-topbar-right">
          <div class="tablet-nav-tabs" role="tablist">
            <button type="button" class="tablet-tab ${tabletState.screen === "start" ? "active" : ""}" data-tscr="start">1. Start screen</button>
            <button type="button" class="tablet-tab ${tabletState.screen === "live" ? "active" : ""}" data-tscr="live">2. Live title forms</button>
            <button type="button" class="tablet-tab ${tabletState.screen === "printed" ? "active" : ""}" data-tscr="printed">3. Print confirmation</button>
          </div>
          <button type="button" class="btn btn-xs btn-ghost" data-texpand="1">Expand ↗</button>
        </div>
      </div>
      <div class="tablet-screen"></div>
    </div>
  `;

  mountEl.querySelectorAll(".tablet-tab").forEach((btn) => {
    btn.onclick = () => {
      tabletState.screen = btn.dataset.tscr;
      mountEl.dataset.renderedMode = "";
      renderFormTablet(mountEl, mode);
    };
  });
  mountEl.querySelector("[data-texpand]").onclick = () => {
    openFormModal({
      customerId: linkedTk ? linkedTk.customerId : "cust_sarah",
      ticketId: linkedTk ? linkedTk.id : null,
      source: "Form Table Tablet",
    });
  };

  const screenEl = mountEl.querySelector(".tablet-screen");

  if (tabletState.screen === "start") {
    const activeCodes = engine.tickets.filter((t) => ["booked", "waiting", "called"].includes(t.state));
    screenEl.innerHTML = `
      <div class="tablet-start-body">
        <div>
          <h3>What do you need today?</h3>
          <p>${isOv ? "Choose a form below to start right away without joining the line. Or enter your check-in code." : "Standalone walk-up creates a form session on The Box (/session) with no line ticket. Or enter a 6-character /start code."}</p>
        </div>
        <div class="tablet-start-grid">
          <div class="tablet-flow-list">
            <button type="button" class="tablet-flow-btn" data-flow="private-sale">
              <strong>Title transfer from a private sale</strong>
              <span>Makes Oklahoma Forms 701-6 and 722-1. Answer shared questions one time. No line ticket needed.</span>
            </button>
            <button type="button" class="tablet-flow-btn" data-flow="title-only">
              <strong>Application for a certificate of title</strong>
              <span>Makes Oklahoma Form 701-6. Prints directly at the counter printer.</span>
            </button>
          </div>
          <div class="tablet-code-box">
            <h4>Optional: enter a lobby code</h4>
            <p style="font-size:12px;">${isOv ? "Only if you also use Tool A. Enter the 6-letter code to attach your forms to your ticket." : "Optional POST /start — links form session to a lobby ticket so clerk pad shows forms: in progress → printed."}</p>
            <form class="tablet-code-form">
              <input type="text" maxlength="7" placeholder="e.g. A93BKV" value="${linkedTk ? linkedTk.code : ""}" autocomplete="off">
              <button type="submit" class="btn btn-primary btn-sm">Start</button>
            </form>
            <div class="tablet-code-picks"></div>
          </div>
        </div>
      </div>
    `;

    screenEl.querySelector('[data-flow="private-sale"]').onclick = () => {
      tabletState.linkedTicketId = null;
      tabletState.flowLabel = "Title transfer from a private sale (Forms 701-6 and 722-1)";
      tabletState.screen = "live";
      tabletState.reminderSaved = false;
      mountEl.dataset.renderedMode = "";
      renderFormTablet(mountEl, mode);
    };
    screenEl.querySelector('[data-flow="title-only"]').onclick = () => {
      tabletState.linkedTicketId = null;
      tabletState.flowLabel = "Application for a certificate of title (Form 701-6)";
      tabletState.screen = "live";
      tabletState.reminderSaved = false;
      mountEl.dataset.renderedMode = "";
      renderFormTablet(mountEl, mode);
    };

    const picks = screenEl.querySelector(".tablet-code-picks");
    for (const tk of activeCodes.slice(0, 4)) {
      const p = document.createElement("button");
      p.type = "button";
      p.className = "qchip";
      p.textContent = `${tk.shortName} (${tk.code})`;
      p.onclick = () => {
        tabletState.linkedTicketId = tk.id;
        tabletState.flowLabel = tk.serviceName;
        tabletState.screen = "live";
        tabletState.reminderSaved = false;
        engine.startFormOnTablet(tk.id, "form_tablet_1");
        mountEl.dataset.renderedMode = "";
        renderFormTablet(mountEl, mode);
      };
      picks.appendChild(p);
    }

    const codeForm = screenEl.querySelector(".tablet-code-form");
    codeForm.onsubmit = (e) => {
      e.preventDefault();
      const raw = codeForm.querySelector("input").value.trim().toUpperCase();
      const match = engine.tickets.find((t) => t.code === raw);
      if (match) {
        tabletState.linkedTicketId = match.id;
        tabletState.flowLabel = match.serviceName;
        engine.startFormOnTablet(match.id, "form_tablet_1");
      } else {
        tabletState.linkedTicketId = null;
      }
      tabletState.screen = "live";
      mountEl.dataset.renderedMode = "";
      renderFormTablet(mountEl, mode);
    };
    return;
  }

  if (tabletState.screen === "live") {
    screenEl.innerHTML = `
      <div class="tablet-live-bar">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-xs" data-tback="1">← What do you need?</button>
          <span class="badge badge-green tablet-live-status">${escapeHtml(statusTag)}</span>
          <span style="font-size:11.5px;color:#065f46;font-weight:600;">${escapeHtml(tabletState.flowLabel)}</span>
        </div>
        <button type="button" class="btn btn-sm btn-primary" data-tprint="1">Print my forms at counter</button>
      </div>
      <iframe class="tablet-iframe" title="Lobby Form Tablet — Oklahoma 701-6 and 722-1" src="./forms-app/index.html"></iframe>
    `;
    screenEl.querySelector("[data-tback]").onclick = () => {
      tabletState.screen = "start";
      mountEl.dataset.renderedMode = "";
      renderFormTablet(mountEl, mode);
    };
    screenEl.querySelector("[data-tprint]").onclick = () => {
      if (linkedTk) {
        engine.printFormsForTicket(linkedTk.id, null);
        tabletState.lastHash = linkedTk.printedHash;
      } else {
        const res = engine.printStandaloneForms(tabletState.flowLabel, null);
        tabletState.lastHash = res.hash;
      }
      tabletState.screen = "printed";
      tabletState.reminderSaved = false;
      mountEl.dataset.renderedMode = "";
      renderFormTablet(mountEl, mode);
    };
    return;
  }

  // Screen 3: "Your forms are printing" (matches views/complete.eta!)
  screenEl.innerHTML = `
    <div class="tablet-done-body">
      <div class="tablet-done-check">✓</div>
      <h3>Your forms are printing</h3>
      <p>Take them from the counter and sign them with a pen.${isOv ? "" : ` (Box printed to Brother HL and kept SHA-256 ${tabletState.lastHash || "a9c4"}… only)`}</p>
      <div class="tablet-rem-offer">
        <strong>Optional: get a yearly tag reminder text</strong>
        <p style="font-size:12px;">${isOv ? "Enter your mobile number and car name. We send one text 30 days before your tag expires next year." : "Sends 3 fields only (mobile, month, label) over Box→Edge reminder.add. Box keeps no copy."}</p>
        ${tabletState.reminderSaved
          ? `<span class="badge badge-green">Reminder saved! You will get one text 30 days before renewal.</span>`
          : `<form class="tablet-rem-row">
              <input type="text" name="label" placeholder="Car name (e.g. 2022 Civic)" value="2022 Honda Civic">
              <button type="submit" class="btn btn-sm btn-primary">Add yearly reminder</button>
            </form>`}
      </div>
      <div style="display:flex;gap:8px;margin-top:4px;">
        <button type="button" class="btn btn-sm" data-tagain="1">Print them again</button>
        <button type="button" class="btn btn-sm btn-primary" data-treset="1">Start again (Next customer)</button>
      </div>
    </div>
  `;

  const remForm = screenEl.querySelector(".tablet-rem-row");
  if (remForm) {
    remForm.onsubmit = (e) => {
      e.preventDefault();
      const label = remForm.querySelector("input").value.trim() || "Vehicle";
      if (linkedTk) {
        engine.addReminderFromBox(linkedTk.customerId, engine.currentNextMonthYm(), label, "forms");
      } else {
        engine.addReminderSignup({
          mobileRaw: "+14055550177",
          month: engine.currentNextMonthYm(),
          label,
          consentChecked: true,
          source: "forms",
        });
      }
      tabletState.reminderSaved = true;
      mountEl.dataset.renderedMode = "";
      renderFormTablet(mountEl, mode);
    };
  }
  screenEl.querySelector("[data-tagain]").onclick = () => {
    if (linkedTk) engine.printFormsForTicket(linkedTk.id, null);
    else engine.printStandaloneForms(tabletState.flowLabel, null);
  };
  screenEl.querySelector("[data-treset]").onclick = () => {
    tabletState.linkedTicketId = null;
    tabletState.screen = "start";
    tabletState.reminderSaved = false;
    mountEl.dataset.renderedMode = "";
    renderFormTablet(mountEl, mode);
  };
}

// ============================================================================
// STANDALONE SMS TEXTING & TAG REMINDER MODULE (Overview & Technical View)
// Supports Customer Self-Signup Web Form (/remind) + Tag Employee Counter Opt-In
// + Live Reminder Scheduler + Standalone Phone Preview (STOP / HELP)
// ============================================================================
function renderSmsModule(mountEl, mode, forceFormRebuild = false) {
  if (!mountEl) return;
  const isOv = mode === "overview";
  const months = engine.getNextMonths(12);
  if (!smsUiState.monthInput) smsUiState.monthInput = engine.currentNextMonthYm();

  const needsFullBuild = forceFormRebuild || mountEl.dataset.smsMode !== mode || !mountEl.querySelector("[data-sms-left]");
  if (needsFullBuild) {
    mountEl.dataset.smsMode = mode;
    mountEl.innerHTML = `
      <div class="sms-mod-grid">
        <div class="sms-panel" data-sms-left></div>
        <div class="sms-right-col" data-sms-right></div>
      </div>
    `;
  }

  const leftEl = mountEl.querySelector("[data-sms-left]");
  const rightEl = mountEl.querySelector("[data-sms-right]");

  if (needsFullBuild || mountEl.dataset.smsTab !== smsUiState.tab) {
    mountEl.dataset.smsTab = smsUiState.tab;
    const isStaff = smsUiState.tab === "staff";
    const consentText = isStaff
      ? (isOv
          ? `The customer asked for yearly tag reminders and agreed to get text messages from ${AGENCY_CONFIG.phone}. They can reply STOP at any time.`
          : `Explicit customer opt-in recorded (${REMINDER_CONSENT.version}, source: 'counter') — 1 text/year 30d early from ${AGENCY_CONFIG.phone}. Reply STOP to stop.`)
      : fillWords(REMINDER_CONSENT.words, { agency: AGENCY_CONFIG.name });

    const monthOpts = months.map((m) =>
      `<option value="${m.value}" ${smsUiState.monthInput === m.value ? "selected" : ""}>${m.text}</option>`
    ).join("");

    leftEl.innerHTML = `
      <div class="sms-tabs" role="tablist">
        <button type="button" class="sms-tab-btn ${!isStaff ? "active" : ""}" data-smstab="web">
          ${isOv ? "1. Customer Web Form" : "1. Customer Self-Signup (/remind)"}
        </button>
        <button type="button" class="sms-tab-btn ${isStaff ? "active" : ""}" data-smstab="staff">
          ${isOv ? "2. Tag Employee Counter Opt-In" : "2. Staff Counter Opt-In (source: counter)"}
        </button>
      </div>
      <form class="sms-form-body" data-sms-form autocomplete="off">
        <div class="sms-form-head">
          <div>
            <h3>${isStaff
              ? (isOv ? "Sign up a customer at the counter" : "Tag Employee Counter Reminder Opt-In")
              : (isOv ? "Get a text before your tag expires" : "Public Web Form — GET / POST /remind")}</h3>
            <p>${isStaff
              ? (isOv ? "Ask the customer if they want a yearly tag reminder text. Enter only 3 items: phone, month, and car name." : "Clerk enters 3 values only after asking customer permission. Logs clerk name, timestamp, and REMINDER_CONSENT version on Edge.")
              : (isOv ? "We send one text message each year, 30 days before your tag expires. We keep only your phone number, the month, and a short car name." : "Runs standalone on Edge (works even when the Box is offline). Stores 3 fields only + consents row; max 5 reminders/number.")}</p>
          </div>
          <button type="button" class="btn btn-xs" data-sms-sample>Fill example</button>
        </div>

        ${isStaff ? `
          <div class="sms-field">
            <label>Tag employee at counter</label>
            <select data-sms-staff>
              <option value="Heather" ${smsUiState.staffName === "Heather" ? "selected" : ""}>Heather (Counter)</option>
              <option value="Jordan" ${smsUiState.staffName === "Jordan" ? "selected" : ""}>Jordan (Counter)</option>
              <option value="Maya" ${smsUiState.staffName === "Maya" ? "selected" : ""}>Maya (Counter)</option>
            </select>
          </div>
        ` : ""}

        <div class="sms-field-row">
          <div class="sms-field">
            <label>Mobile number</label>
            <input type="text" inputmode="tel" maxlength="20" placeholder="(405) 555-0199" value="${escapeHtml(smsUiState.mobileInput)}" data-sms-mobile>
            ${smsUiState.problems.mobile ? `<div class="sms-field-err">${escapeHtml(smsUiState.problems.mobile)}</div>` : ""}
          </div>
          <div class="sms-field">
            <label>Month when tag expires</label>
            <select data-sms-month>${monthOpts}</select>
            ${smsUiState.problems.month ? `<div class="sms-field-err">${escapeHtml(smsUiState.problems.month)}</div>` : ""}
          </div>
        </div>

        <div class="sms-field">
          <label>Short name for the vehicle (example: "the Camry")</label>
          <input type="text" maxlength="20" placeholder="Blue Honda Accord" value="${escapeHtml(smsUiState.labelInput)}" data-sms-label>
          ${smsUiState.problems.label ? `<div class="sms-field-err">${escapeHtml(smsUiState.problems.label)}</div>` : ""}
        </div>

        <label class="sms-consent-box">
          <input type="checkbox" ${smsUiState.consentChecked ? "checked" : ""} data-sms-consent>
          <span>${escapeHtml(consentText)}</span>
        </label>
        ${smsUiState.problems.consent ? `<div class="sms-field-err">${escapeHtml(smsUiState.problems.consent)}</div>` : ""}

        ${smsUiState.successMsg ? `<div class="sms-feedback-ok"><strong>Saved ✓</strong> ${escapeHtml(smsUiState.successMsg)}</div>` : ""}

        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <button type="submit" class="btn btn-primary" style="background:#7c3aed;border-color:#7c3aed;">
            ${isStaff ? (isOv ? "Add customer reminder" : "Save Staff Opt-In → Edge") : (isOv ? "Send me a reminder" : "Submit POST /remind")}
          </button>
          <span class="muted-small">${isOv ? "Checkbox always starts unchecked." : "Spec 9.4: unchecked by default • STOP enforced"}</span>
        </div>

        <div class="sms-qr-strip">
          <div class="sms-qr-box" aria-hidden="true">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="#0f172a">
              <rect x="2" y="2" width="7" height="7" rx="1"/><rect x="4" y="4" width="3" height="3" fill="#fff"/>
              <rect x="15" y="2" width="7" height="7" rx="1"/><rect x="17" y="4" width="3" height="3" fill="#fff"/>
              <rect x="2" y="15" width="7" height="7" rx="1"/><rect x="4" y="17" width="3" height="3" fill="#fff"/>
              <rect x="11" y="11" width="3" height="3"/><rect x="16" y="12" width="3" height="2"/>
              <rect x="12" y="16" width="3" height="3"/><rect x="17" y="16" width="5" height="2"/><rect x="19" y="19" width="3" height="3"/>
            </svg>
          </div>
          <div>
            <strong>${isStaff ? (isOv ? "Or let the customer scan a counter QR code" : "Alternative: Counter QR → /remind") : (isOv ? "Customers can also scan a QR sign at your counter" : "QR / Link on counter & receipts: /remind")}</strong>
            <div>${isOv ? "Customers scan with their phone camera and tap the box themselves at any time." : "Self-service opt-in needs zero clerk typing and works 24/7 even when the office is closed."}</div>
          </div>
        </div>
      </form>
    `;

    leftEl.querySelectorAll("[data-smstab]").forEach((btn) => {
      btn.onclick = () => {
        smsUiState.tab = btn.dataset.smstab;
        smsUiState.problems = {};
        smsUiState.successMsg = "";
        renderSmsModule(mountEl, mode, true);
      };
    });

    const mobileIn = leftEl.querySelector("[data-sms-mobile]");
    const monthIn = leftEl.querySelector("[data-sms-month]");
    const labelIn = leftEl.querySelector("[data-sms-label]");
    const consentIn = leftEl.querySelector("[data-sms-consent]");
    const staffIn = leftEl.querySelector("[data-sms-staff]");

    mobileIn.oninput = () => { smsUiState.mobileInput = mobileIn.value; };
    monthIn.onchange = () => { smsUiState.monthInput = monthIn.value; };
    labelIn.oninput = () => { smsUiState.labelInput = labelIn.value; };
    consentIn.onchange = () => { smsUiState.consentChecked = consentIn.checked; };
    if (staffIn) staffIn.onchange = () => { smsUiState.staffName = staffIn.value; };

    leftEl.querySelector("[data-sms-sample]").onclick = () => {
      smsUiState.mobileInput = isStaff ? "(405) 555-0177" : "(405) 555-0155";
      smsUiState.monthInput = engine.currentNextMonthYm();
      smsUiState.labelInput = isStaff ? "Silver Chevy Tahoe" : "Blue Honda Accord";
      smsUiState.consentChecked = true;
      smsUiState.problems = {};
      smsUiState.successMsg = "";
      renderSmsModule(mountEl, mode, true);
    };

    leftEl.querySelector("[data-sms-form]").onsubmit = (e) => {
      e.preventDefault();
      const res = engine.addReminderSignup({
        mobileRaw: smsUiState.mobileInput,
        month: smsUiState.monthInput,
        label: smsUiState.labelInput,
        consentChecked: smsUiState.consentChecked,
        source: isStaff ? "counter" : "website",
        staffName: isStaff ? smsUiState.staffName : null,
      });
      if (!res.ok) {
        smsUiState.problems = res.problems;
        smsUiState.successMsg = "";
        renderSmsModule(mountEl, mode, true);
        return;
      }
      smsUiState.selectedMobile = res.reminder.mobile;
      smsUiState.problems = {};
      smsUiState.successMsg = res.message;
      smsUiState.mobileInput = "";
      smsUiState.labelInput = "";
      smsUiState.consentChecked = false;
      renderSmsModule(mountEl, mode, true);
    };
  }

  // Always update Right Column (Reminders List + Live Standalone Phone + Tech Consent Log)
  const activeCount = engine.reminders.filter((r) => !r.stoppedAt && !engine.isStopped(r.mobile)).length;
  const selPhone = engine.getPhoneRecordByMobile(smsUiState.selectedMobile)
    || engine.getPhoneRecordByMobile("+14055550134")
    || engine.getCustomer("cust_marcus");
  if (selPhone) smsUiState.selectedMobile = selPhone.mobile;
  const selStopped = selPhone ? engine.isStopped(selPhone.mobile) : false;

  const remRowsHtml = engine.reminders.map((r) => {
    const stopped = Boolean(r.stoppedAt) || engine.isStopped(r.mobile);
    const selected = r.mobile === smsUiState.selectedMobile;
    const srcText = r.source === "counter"
      ? `Clerk: ${r.staffName || "Staff"}`
      : r.source === "forms"
        ? "Form Table"
        : (isOv ? "Web form" : "Web /remind");
    return `
      <button type="button" class="sms-rem-row ${selected ? "selected" : ""} ${stopped ? "stopped" : ""}" data-pick-mobile="${escapeHtml(r.mobile)}">
        <div class="sms-rem-row-main">
          <strong>${escapeHtml(r.label)}</strong>
          <span>${escapeHtml(formatMobileDisplay(r.mobile))} • ${escapeHtml(srcText)}${r.lastSentAt ? ` • Sent ${r.lastSentAt} (+12m)` : ""}</span>
        </div>
        <div class="sms-rem-row-meta">
          <span class="badge ${stopped ? "badge-red" : "badge-green"}">${stopped ? "STOPPED" : engine.formatMonthName(r.month)}</span>
        </div>
      </button>
    `;
  }).join("");

  const msgs = selPhone ? selPhone.messages : [];
  const msgsHtml = msgs.length === 0
    ? `<div class="empty-state">${isOv
        ? `No texts yet for ${escapeHtml(selPhone ? selPhone.phoneDisplay : "")}. Press <strong>Send due reminders now</strong> above to test a yearly reminder.`
        : `No messages yet for ${escapeHtml(selPhone ? selPhone.phoneDisplay : "")}. Click <strong>Send Due Reminders Now</strong> to run sendDueReminders({ ignoreHours: true }).`}</div>`
    : msgs.slice(-6).map((m) => `
        <div class="sms-bubble ${m.direction === "outbound" ? "sms-outbound" : "sms-inbound"}">
          <div>${escapeHtml(m.body)}</div>
          <div class="sms-meta"><span>${m.kind}</span><span>${m.ts}</span></div>
        </div>
      `).join("");

  const consentLogHtml = !isOv ? `
    <div class="sms-panel">
      <div class="sms-rem-head">
        <h3>Edge Consent Audit Trail (consents table)</h3>
        <span class="badge">${engine.consents.length} logged</span>
      </div>
      <div class="sms-consent-log">
        ${engine.consents.slice(0, 8).map((c) => `
          <div class="sms-consent-row">
            <span>${escapeHtml(formatMobileDisplay(c.mobile))} • ${escapeHtml(c.source)}${c.staffName ? `(${escapeHtml(c.staffName)})` : ""}</span>
            <span>${escapeHtml(c.wordingVersion)} • ${escapeHtml(c.at)}</span>
          </div>
        `).join("")}
      </div>
    </div>
  ` : "";

  rightEl.innerHTML = `
    <div class="sms-panel">
      <div class="sms-rem-head">
        <h3>${isOv ? "Signed-up tag reminders" : "Edge Reminders Table (3 Fields Only)"}</h3>
        <span class="badge badge-purple">${activeCount} active</span>
      </div>
      <div class="sms-rem-rows">${remRowsHtml}</div>
    </div>

    <div class="sms-phone-shell">
      <div class="sms-phone-top">
        <strong>${escapeHtml(selPhone ? selPhone.phoneDisplay : "(405) 555-0134")} ${selPhone && selPhone.label ? `(${escapeHtml(selPhone.label)})` : ""}</strong>
        <span style="color:${selStopped ? "#fca5a5" : "#c4b5fd"};font-weight:700;">${selStopped ? "STOPPED" : `From ${AGENCY_CONFIG.phone}`}</span>
      </div>
      <div class="sms-phone-msgs">${msgsHtml}</div>
      <div class="sms-phone-controls">
        <button type="button" class="btn btn-xs btn-danger" data-sms-quick="STOP">Reply STOP</button>
        <button type="button" class="btn btn-xs" data-sms-quick="HELP">Reply HELP</button>
        ${selStopped ? `<button type="button" class="btn btn-xs" data-sms-unstop>Re-enable (demo)</button>` : ""}
        <input type="text" placeholder="Type STOP or HELP..." data-sms-reply-in>
        <button type="button" class="btn btn-xs btn-primary" data-sms-reply-send>Send</button>
      </div>
    </div>
    ${consentLogHtml}
  `;

  rightEl.querySelectorAll("[data-pick-mobile]").forEach((btn) => {
    btn.onclick = () => {
      smsUiState.selectedMobile = btn.dataset.pickMobile;
      renderSmsModule(mountEl, mode, false);
    };
  });
  rightEl.querySelectorAll("[data-sms-quick]").forEach((btn) => {
    btn.onclick = () => {
      if (selPhone) engine.receiveSmsFromMobile(selPhone.mobile, btn.dataset.smsQuick);
    };
  });
  const unstopBtn = rightEl.querySelector("[data-sms-unstop]");
  if (unstopBtn && selPhone) {
    unstopBtn.onclick = () => engine.clearStopByMobileForDemo(selPhone.mobile);
  }
  const replyIn = rightEl.querySelector("[data-sms-reply-in]");
  const sendReply = () => {
    if (selPhone && replyIn.value.trim()) {
      engine.receiveSmsFromMobile(selPhone.mobile, replyIn.value.trim());
      replyIn.value = "";
    }
  };
  rightEl.querySelector("[data-sms-reply-send]").onclick = sendReply;
  replyIn.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); sendReply(); } };
}

// ============================================================================
// OVERVIEW MODE RENDERING (ASD-STE100 — CALM, CLEAR, ZERO CLUTTER)
// ============================================================================
function runOverviewStep(stepNum) {
  ovStep = stepNum;
  document.querySelectorAll(".ov-step-btn").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.ovStep) === stepNum);
  });

  if (stepNum === 1) {
    engine.createTicket("cust_sarah", { source: "kiosk", serviceId: "title-private-sale" });
  } else if (stepNum === 2) {
    const t1 = engine.createTicket("cust_sarah", { source: "kiosk", serviceId: "title-private-sale" });
    engine.stationAction("clerk_esp_1", "NEXT", t1.id);
    const t2 = engine.createTicket("cust_marcus", { source: "kiosk", serviceId: "renewal" });
    engine.stationAction("clerk_esp_2", "NEXT", t2.id);
  } else if (stepNum === 3) {
    engine.turnWallDial(1);
    setTimeout(() => engine.pressWallDial(), 650);
  }
  renderOverview();
}

function renderOverview() {
  const stepInfo = OV_STEPS[ovStep] || OV_STEPS[1];
  $("ov-step-title").textContent = stepInfo.title;
  $("ov-step-body").textContent = stepInfo.body;

  renderOverviewFlowDiagram($("ov-diagram-flow"), ovStep, engine);
  $("ov-diagram-flow").querySelectorAll("[data-ov-jump]").forEach((el) => {
    el.addEventListener("click", () => {
      clearAutoPlay();
      runOverviewStep(Number(el.dataset.ovJump));
    });
  });

  renderOverviewPrivacyDiagram($("ov-diagram-privacy"));
  renderFormTableDiagram($("ov-diagram-formtable"), engine, "overview", {});
  renderSmsSystemDiagram($("ov-diagram-sms"), engine, "overview", {});

  // Simple Lobby TV preview inside Overview
  const pub = engine.getPublicWait();
  $("ov-tv-wait").textContent = `Wait: ${pub ? pub.text : "Closed"}`;
  const called = engine.tickets.filter((t) => t.state === "called");
  $("ov-tv-serving").textContent = !engine.agencyOpen
    ? "Agency closed"
    : called.length > 0
      ? called.slice(0, 2).map((t) => `${engine.getScreenName(t)} — Please come to the counter`).join("  •  ")
      : "Counter open";
  const wCount = engine.getWaitingTickets().length;
  $("ov-tv-waiting").textContent = wCount === 1 ? "1 customer waiting" : `${wCount} customers waiting`;

  // Simple Wall Dial + Window Sign inside Overview
  drawCrowPanelCanvas($("ov-dial-canvas"), $("ov-dial-bezel"));
  const [l1, l2] = signLines(pub);
  $("ov-sign-line1").textContent = l1;
  $("ov-sign-line2").textContent = l2 || "—";
  const pending = engine.dial.pendingMinutes !== null;
  $("ov-dial-note").textContent = pending
    ? `Ring is blue: press "Set wait" to post ${engine.dial.pendingMinutes} minutes to the lobby TV, window sign, and website.`
    : `Current wait everywhere: ${pub ? pub.text : "Closed"}. Turn the dial and press Set wait to change it.`;

  // Render standalone Tool B (Form Table) and standalone Tool C (SMS & Tag Reminders)
  renderFormTablet($("ov-form-tablet-mount"), "overview");
  renderSmsModule($("ov-sms-module-mount"), "overview");
}

// ============================================================================
// TECHNICAL VIEW RENDERING (FULL ENGINEERING WORKBENCH)
// ============================================================================
function inspectEquipment(eqId, shouldScroll = true) {
  const info = getEquipmentInfo(eqId, "tech");
  if (!info) return;
  selectedEquipmentId = eqId;

  $("ed-name").textContent = info.name;
  $("ed-cost").textContent = info.cost;
  $("ed-role").textContent = info.role;
  $("ed-specs").textContent = info.specs;

  const actionBtn = $("ed-action");
  if (eqId.startsWith("form_tablet")) {
    actionBtn.hidden = false;
    actionBtn.textContent = "Open 701-6 / 722-1";
    actionBtn.onclick = () => {
      const tk = engine.tickets.find((t) => t.needsForms && !["done", "left"].includes(t.state)) || engine.tickets[0];
      openFormModal({ customerId: tk ? tk.customerId : "cust_sarah", ticketId: tk ? tk.id : null, source: info.shortName });
    };
  } else if (eqId === "kiosk_tablet") {
    actionBtn.hidden = false;
    actionBtn.textContent = "Simulate Kiosk Check-In";
    actionBtn.onclick = () => engine.createTicket(pickIdleCustomer().id, { source: "kiosk" });
  } else if (eqId === "esp32_dial") {
    actionBtn.hidden = false;
    actionBtn.textContent = "Turn Dial +5 min";
    actionBtn.onclick = () => engine.turnWallDial(1);
  } else if (eqId === "counter_printer") {
    actionBtn.hidden = false;
    actionBtn.textContent = "Test Counter Print";
    actionBtn.onclick = () => {
      const tk = engine.tickets.find((t) => t.needsForms && t.forms !== "printed") || engine.tickets[0];
      if (tk) engine.printFormsForTicket(tk.id, engine.currentNextMonthYm());
    };
  } else if (eqId === "mini_pc") {
    actionBtn.hidden = false;
    actionBtn.textContent = "Run Nightly Backup";
    actionBtn.onclick = () => engine.runNightlyBackup();
  } else {
    actionBtn.hidden = true;
  }

  $("equip-detail-bar").hidden = false;
  document.querySelectorAll(".equip-mini").forEach((el) => {
    el.classList.toggle("active", el.dataset.eqId === eqId);
  });
  if (shouldScroll) {
    $("equip-detail-bar").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function renderTechDiagrams() {
  const diagramHandlers = {
    onKiosk: () => engine.createTicket(pickIdleCustomer().id, { source: "kiosk" }),
    onOnline: () => engine.createTicket(pickIdleCustomer().id, { source: "online" }),
    onOpenForms: () => {
      const tk = engine.tickets.find((t) => t.needsForms && !["done", "left"].includes(t.state)) || engine.tickets[0];
      openFormModal({ customerId: tk ? tk.customerId : "cust_sarah", ticketId: tk ? tk.id : null, source: "Form Tablet" });
    },
    onInspectEquipment: (eqId) => inspectEquipment(eqId, true),
    onSendReminders: () => engine.sendDueRemindersNow(),
  };

  renderIntakeDiagram($("diagram-intake"), engine, "tech", diagramHandlers);
  renderProcessingDiagram($("diagram-processing"), engine, "tech", diagramHandlers);
  renderFormTableDiagram($("diagram-formtable"), engine, "tech", diagramHandlers);
  renderSmsSystemDiagram($("diagram-sms"), engine, "tech", diagramHandlers);
  renderSystemDiagram($("diagram-system"), engine, "tech", diagramHandlers);
}

function renderTechView() {
  const s = engine.edgeStats;
  const total = s.inboundCount + s.outboundCount;
  $("stat-sms").textContent = `Edge SMS: ${total} ($${s.estimatedCostUsd.toFixed(3)})${s.stoppedBlocked ? ` • ${s.stoppedBlocked} Blocked` : ""}`;
  $("stat-server").textContent = `Box: 16 GB • ESP-NOW 5/6 • Tailscale OK • Backup: ${engine.backupState.lastRun}`;

  renderTechDiagrams();

  // 4 Customer Phones
  const grid = $("phones-grid");
  grid.innerHTML = "";
  for (const cust of engine.getCustomerList()) {
    const openTk = [...engine.tickets].reverse().find((t) => t.customerId === cust.id);
    const activeTk = openTk && !["done", "left"].includes(openTk.state) ? openTk : null;
    const stopped = engine.isStopped(cust.mobile);

    let stateBadge = `<span class="badge">Not in line</span>`;
    if (stopped) stateBadge = `<span class="badge badge-red">STOPPED</span>`;
    else if (activeTk) {
      const pos = engine.getTicketPosition(activeTk.id);
      if (activeTk.state === "booked") stateBadge = `<span class="badge badge-blue">#${activeTk.number} Booked</span>`;
      else if (activeTk.state === "waiting") stateBadge = `<span class="badge badge-amber">#${activeTk.number} Wait #${pos}</span>`;
      else if (activeTk.state === "called") stateBadge = `<span class="badge badge-green">#${activeTk.number} → Counter</span>`;
      else if (activeTk.state === "missed") stateBadge = `<span class="badge badge-red">#${activeTk.number} Missed</span>`;
    } else if (openTk?.state === "done") stateBadge = `<span class="badge badge-green">#${openTk.number} Done</span>`;
    else if (openTk?.state === "left") stateBadge = `<span class="badge">Left Line</span>`;

    const unit = document.createElement("div");
    unit.className = "phone-unit";
    const frameExtra = stopped ? "phone-stopped" : activeTk?.state === "called" ? "phone-called" : "";

    unit.innerHTML = `
      <div class="phone-unit-head">
        <div class="phone-unit-who">
          <span class="cust-dot" style="background:${hexColorCss(cust.color)}"></span>
          <div style="min-width:0;">
            <strong>${cust.firstName} ${cust.lastName}</strong>
            <div class="phone-unit-veh">${cust.vehicle} • ${cust.phoneDisplay}</div>
          </div>
        </div>
        ${stateBadge}
      </div>
      <div class="phone-intake-bar"></div>
      <div class="phone-frame ${frameExtra}">
        <div class="phone-notch"><span>5G</span><span class="phone-speaker"></span><span>94%</span></div>
        <div class="phone-header">
          <div class="phone-header-left">
            <div class="phone-avatar">BT</div>
            <div>
              <div class="phone-contact">Broadway Tag Agency</div>
              <div class="phone-number">(405) 341-1400 • Edge SMS</div>
            </div>
          </div>
          <span class="badge">${activeTk ? activeTk.code : "SMS"}</span>
        </div>
        <div class="phone-messages"></div>
        <div class="phone-quick-replies">
          <button type="button" class="qchip qchip-ok" data-q="HERE">HERE</button>
          <button type="button" class="qchip" data-q="LEAVE">LEAVE</button>
          <button type="button" class="qchip" data-q="HELP">HELP</button>
          <button type="button" class="qchip qchip-danger" data-q="STOP">STOP</button>
          ${stopped ? `<button type="button" class="qchip" data-unstop="1">Un-STOP</button>` : ""}
        </div>
        <form class="phone-composer">
          <input type="text" placeholder="Reply as ${cust.firstName}..." autocomplete="off">
          <button type="submit" class="btn btn-primary btn-xs">Send</button>
        </form>
      </div>
    `;

    const intakeBar = unit.querySelector(".phone-intake-bar");
    if (!activeTk) {
      const bKiosk = document.createElement("button");
      bKiosk.type = "button"; bKiosk.className = "btn btn-xs"; bKiosk.textContent = "Walk-In (Kiosk)";
      bKiosk.onclick = () => engine.createTicket(cust.id, { source: "kiosk" });
      const bOnline = document.createElement("button");
      bOnline.type = "button"; bOnline.className = "btn btn-xs"; bOnline.textContent = "Join Online";
      bOnline.onclick = () => engine.createTicket(cust.id, { source: "online" });
      intakeBar.append(bKiosk, bOnline);
    } else {
      if (activeTk.needsForms && activeTk.forms === "none") {
        const bTab = document.createElement("button");
        bTab.type = "button"; bTab.className = "btn btn-xs btn-primary"; bTab.textContent = "Use Form Tablet";
        bTab.onclick = () => engine.startFormOnTablet(activeTk.id);
        intakeBar.appendChild(bTab);
      }
      if (activeTk.needsForms) {
        const bForm = document.createElement("button");
        bForm.type = "button"; bForm.className = "btn btn-xs"; bForm.textContent = "Open 701-6 ↗";
        bForm.onclick = () => openFormModal({ customerId: cust.id, ticketId: activeTk.id });
        intakeBar.appendChild(bForm);
      }
      if (activeTk.needsForms && activeTk.forms !== "printed") {
        const bPrint = document.createElement("button");
        bPrint.type = "button"; bPrint.className = "btn btn-xs"; bPrint.textContent = "🖨 Print";
        bPrint.onclick = () => engine.printFormsForTicket(activeTk.id, engine.currentNextMonthYm());
        intakeBar.appendChild(bPrint);
      }
    }

    const msgBox = unit.querySelector(".phone-messages");
    if (cust.messages.length === 0) {
      msgBox.innerHTML = `<div class="empty-state">Waiting for intake or renewal reminder SMS…</div>`;
    } else {
      for (const m of cust.messages) {
        const b = document.createElement("div");
        b.className = `sms-bubble ${m.direction === "outbound" ? "sms-outbound" : "sms-inbound"}`;
        b.innerHTML = `
          <div>${escapeHtml(m.body)}</div>
          <div class="sms-meta"><span>${m.kind}</span><span>${m.ts} • ${m.segments}s</span></div>
        `;
        if (m.attachesForm) {
          const cta = document.createElement("button");
          cta.type = "button"; cta.className = "sms-form-cta"; cta.textContent = "📄 Open Oklahoma 701-6 & 722-1";
          cta.onclick = () => openFormModal({ customerId: cust.id, ticketId: activeTk ? activeTk.id : null });
          b.appendChild(cta);
        }
        msgBox.appendChild(b);
      }
      msgBox.scrollTop = msgBox.scrollHeight;
    }

    unit.querySelectorAll(".qchip[data-q]").forEach((chip) => {
      chip.onclick = () => engine.receiveCustomerSms(cust.id, chip.dataset.q);
    });
    const unstopBtn = unit.querySelector(".qchip[data-unstop]");
    if (unstopBtn) unstopBtn.onclick = () => engine.clearStopForDemo(cust.id);
    const form = unit.querySelector(".phone-composer");
    form.onsubmit = (e) => {
      e.preventDefault();
      const inp = form.querySelector("input");
      if (!inp.value.trim()) return;
      engine.receiveCustomerSms(cust.id, inp.value);
      inp.value = "";
    };
    grid.appendChild(unit);
  }

  // Live Form Entry Tablet inside Stage 1
  renderFormTablet($("tech-form-tablet-mount"), "tech");

  // Clerk ESP32 Stations
  const wrap = $("clerk-esp-list");
  const waitingCount = engine.getWaitingTickets().length;
  wrap.innerHTML = "";
  for (const st of engine.stations) {
    const cur = st.activeTicketId ? engine.tickets.find((t) => t.id === st.activeTicketId && t.state === "called") : null;
    const card = document.createElement("div");
    card.className = `clerk-esp-card ${st.paused ? "paused" : ""}`;
    const badge = st.paused ? `<span class="badge badge-amber">Paused</span>` : cur ? `<span class="badge badge-green">Serving #${cur.number}</span>` : `<span class="badge badge-blue">Ready</span>`;
    const oledText = cur
      ? `#${cur.number} ${cur.shortName} (${cur.vehicles}v) • Code ${cur.code}<br>${cur.serviceId} • forms: ${cur.forms}`
      : st.paused ? `STATION PAUSED<br>${waitingCount} waiting in line` : `READY FOR NEXT CUSTOMER<br>${waitingCount} waiting in line`;
    card.innerHTML = `
      <div class="clerk-esp-top"><strong>${st.name} — ${st.clerkName}</strong>${badge}</div>
      <div class="clerk-oled">${oledText}</div>
      <div class="clerk-keys">
        <button type="button" class="esp-key esp-key-next">NEXT</button>
        <button type="button" class="esp-key esp-key-recall">RECALL</button>
        <button type="button" class="esp-key esp-key-skip">SKIP</button>
        <button type="button" class="esp-key esp-key-pause ${st.paused ? "active" : ""}">${st.paused ? "UNPAUSE" : "PAUSE"}</button>
      </div>
    `;
    const [bNext, bRecall, bSkip, bPause] = card.querySelectorAll(".esp-key");
    bNext.onclick = () => engine.stationAction(st.id, "NEXT");
    bRecall.onclick = () => engine.stationAction(st.id, "RECALL");
    bSkip.onclick = () => engine.stationAction(st.id, "SKIP");
    bPause.onclick = () => engine.stationAction(st.id, "PAUSE");
    wrap.appendChild(card);
  }

  // Active Queue
  const line = engine.getLineTickets();
  const called = engine.tickets.filter((t) => t.state === "called");
  $("queue-summary-badge").textContent = `${line.length} waiting • ${called.length} at counter`;
  const list = $("case-list");
  list.innerHTML = engine.tickets.length ? "" : `<div class="empty-state">Queue is empty.</div>`;
  for (const t of [...engine.tickets].reverse()) {
    const pos = engine.getTicketPosition(t.id);
    const badgeMap = {
      booked: ["Booked (Online)", "badge-blue"],
      waiting: [t.priority > 0 ? `#${pos} Waiting (Priority!)` : `#${pos} Waiting`, "badge-amber"],
      called: [`Called to Counter (${t.stationName})`, "badge-green"],
      missed: ["Missed (Reply HERE)", "badge-red"],
      done: ["Done", "badge-green"],
      left: ["Left Line", ""],
    };
    const [bText, bClass] = badgeMap[t.state] || [t.state, ""];
    const item = document.createElement("div");
    item.className = "case-item";
    item.innerHTML = `
      <div class="case-top">
        <span class="case-code">#${t.number} • ${t.shortName} <small style="color:#64748b;font-weight:600;">(${t.code})</small></span>
        <span class="badge ${bClass}">${bText}</span>
      </div>
      <div class="case-meta">${t.serviceName} • Intake: ${t.source} • Forms: <strong>${t.forms}</strong></div>
      <div class="case-actions"></div>
    `;
    const actions = item.querySelector(".case-actions");
    if (t.state === "waiting") {
      const openSt = engine.stations.find((s) => !s.paused && !s.activeTicketId) || engine.stations[0];
      const bCall = document.createElement("button");
      bCall.type = "button"; bCall.className = "btn btn-xs btn-primary"; bCall.textContent = `Call → ${openSt.name}`;
      bCall.onclick = () => engine.stationAction(openSt.id, "CALL", t.id);
      actions.appendChild(bCall);
    }
    if (t.state === "called" && t.stationId) {
      const bDone = document.createElement("button");
      bDone.type = "button"; bDone.className = "btn btn-xs btn-primary"; bDone.textContent = "✓ Complete Visit";
      bDone.onclick = () => engine.stationAction(t.stationId, "DONE");
      actions.appendChild(bDone);
    }
    if (t.needsForms && ["booked", "waiting", "called"].includes(t.state)) {
      const bOpen = document.createElement("button");
      bOpen.type = "button"; bOpen.className = "btn btn-xs"; bOpen.textContent = "Inspect Form 701-6 ↗";
      bOpen.onclick = () => openFormModal({ customerId: t.customerId, ticketId: t.id });
      actions.appendChild(bOpen);
    }
    list.appendChild(item);
  }

  // Tech Wall Dial + Sign
  drawCrowPanelCanvas($("dial-preview-canvas"), $("dial-bezel"));
  const pub = engine.getPublicWait();
  const [l1, l2] = signLines(pub);
  $("sign-line1").textContent = l1;
  $("sign-line2").textContent = l2 || "—";
  $("dial-meta").textContent = `Public: ${pub ? `${pub.text} (${pub.source})` : "Closed"} • Calc Est: ${engine.getCalculatedEstimateMinutes()}m`;
  $("agent-wait-pill").textContent = `Public Wait: ${pub ? `${pub.text} (${pub.source})` : "Closed"}`;
  $("dial-hold").textContent = engine.dial.speed === 60 ? "Clock: 60× ON" : "Hold: 60× Clock";

  // Reminders (Infrastructure summary) + Standalone SMS & Reminders Module
  renderSmsModule($("tech-sms-module-mount"), "tech");
  const activeCount = engine.reminders.filter((r) => !r.stoppedAt && !engine.isStopped(r.mobile)).length;
  $("rem-count").textContent = `${activeCount} enrolled`;
  $("reminder-list").innerHTML = engine.reminders.map((r) => {
    const cust = engine.getCustomer(r.customerId);
    const stopped = Boolean(r.stoppedAt) || engine.isStopped(r.mobile);
    return `
      <div class="rem-card ${stopped ? "stopped" : ""}">
        <div class="rem-top"><span>${escapeHtml(r.label)}</span><span class="badge ${stopped ? "badge-red" : "badge-green"}">${stopped ? "STOPPED" : engine.formatMonthName(r.month)}</span></div>
        <div class="muted-small">${cust ? cust.shortName : ""} • ${r.mobile}</div>
        <div class="muted-small">${r.lastSentAt ? `Sent ${r.lastSentAt} (rolled +12m)` : stopped ? "Skipped automatically" : "Due in next batch"}</div>
      </div>`;
  }).join("");

  // Event Log
  $("log-count").textContent = `${engine.events.length} events`;
  $("event-log").innerHTML = engine.events.slice(0, 40).map((ev) => `
    <div class="log-row cat-${ev.category}">
      <div class="log-top"><span>${escapeHtml(ev.title)}</span><span style="color:#64748b;font-weight:500;">${ev.ts}</span></div>
      <div style="color:#334155;">${escapeHtml(ev.detail)}</div>
      ${ev.rule ? `<span class="log-rule">${escapeHtml(ev.rule)}</span>` : ""}
    </div>`).join("");

  // Equipment Grid
  const eqGrid = $("equip-grid");
  eqGrid.innerHTML = "";
  for (const eq of Object.values(EQUIPMENT_CATALOG)) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `equip-mini ${eq.id === selectedEquipmentId ? "active" : ""}`;
    card.dataset.eqId = eq.id;
    card.innerHTML = `<strong>${eq.shortName}</strong><span>${eq.category} • ${eq.cost}</span>`;
    card.onclick = () => inspectEquipment(eq.id, false);
    eqGrid.appendChild(card);
  }
}

function renderAll() {
  if (viewMode === "overview") renderOverview();
  else if (viewMode === "agent") {
    renderAgentWebUi($("agent-root"), engine, agentUiState, {
      onSpawn: (src) => engine.createTicket(pickIdleCustomer().id, { source: src }),
      onGoAdmin: (tab) => setViewMode("admin", tab),
      onOpenForm: (tk) => openFormModal({ customerId: tk.customerId, ticketId: tk.id, source: "Agent Web UI" }),
    });
  } else if (viewMode === "admin") {
    renderAdminWebUi($("admin-root"), engine, adminUiState, {
      onSpawn: (src) => engine.createTicket(pickIdleCustomer().id, { source: src }),
      onGoAgent: () => setViewMode("agent"),
    });
  } else {
    renderTechView();
  }
}

engine.subscribe((type) => {
  if (type === "dial_tick") {
    if (viewMode === "overview") renderOverview();
    else if (viewMode === "tech") {
      drawCrowPanelCanvas($("dial-preview-canvas"), $("dial-bezel"));
      renderTechDiagrams();
    } else if (viewMode === "agent" || (viewMode === "admin" && adminUiState.tab === "wait")) {
      renderAll();
    }
    return;
  }
  renderAll();
});

// ============================================================================
// EVENT BINDINGS
// ============================================================================
$("mode-overview").onclick = () => setViewMode("overview");
$("mode-agent").onclick = () => setViewMode("agent");
$("mode-admin").onclick = () => setViewMode("admin");
$("mode-tech").onclick = () => setViewMode("tech");
$("ov-goto-agent").onclick = () => setViewMode("agent");
$("ov-goto-admin-wait").onclick = () => setViewMode("admin", "wait");
$("tech-goto-agent").onclick = () => setViewMode("agent");
$("tech-goto-admin-wait").onclick = () => setViewMode("admin", "wait");

// Overview Step Buttons & Simple Tool Controls
document.querySelectorAll(".ov-step-btn").forEach((btn) => {
  btn.onclick = () => {
    clearAutoPlay();
    runOverviewStep(Number(btn.dataset.ovStep));
  };
});

$("ov-play-all").onclick = () => {
  if (autoPlayTimers.length > 0) {
    clearAutoPlay();
    return;
  }
  engine.reset();
  $("ov-play-all").textContent = "■ Stop";
  runOverviewStep(1);
  scheduleStep(2400, () => runOverviewStep(2));
  scheduleStep(5000, () => {
    runOverviewStep(3);
    clearAutoPlay();
  });
};

$("ov-btn-send-rem").onclick = () => engine.sendDueRemindersNow();
$("btn-sms-send-due").onclick = () => engine.sendDueRemindersNow();

$("ov-open-forms").onclick = () => {
  const tk = engine.tickets.find((t) => t.needsForms && !["done", "left"].includes(t.state)) || engine.tickets[0];
  openFormModal({ customerId: tk ? tk.customerId : "cust_sarah", ticketId: tk ? tk.id : null });
};

$("ov-btn-call-next").onclick = () => {
  const openSt = engine.stations.find((s) => !s.paused && !s.activeTicketId) || engine.stations[0];
  engine.stationAction(openSt.id, "NEXT");
};
$("ov-btn-skip").onclick = () => {
  const busySt = engine.stations.find((s) => s.activeTicketId) || engine.stations[0];
  engine.stationAction(busySt.id, "SKIP");
};
$("ov-btn-add-walkin").onclick = () => engine.createTicket(pickIdleCustomer().id, { source: "kiosk" });
$("ov-dial-ccw").onclick = () => engine.turnWallDial(-1);
$("ov-dial-cw").onclick = () => engine.turnWallDial(1);
$("ov-dial-press").onclick = () => engine.pressWallDial();

// Technical View Controls
$("dial-ccw").onclick = () => engine.turnWallDial(-1);
$("dial-cw").onclick = () => engine.turnWallDial(1);
$("dial-press").onclick = () => engine.pressWallDial();
$("dial-hold").onclick = () => engine.holdWallDial60x();
$("dial-amber").onclick = () => engine.fastForwardDialToEnding();
$("dial-clear").onclick = () => engine.clearPostedWait();

$("btn-backup").onclick = () => engine.runNightlyBackup();
$("btn-spawn-kiosk").onclick = () => engine.createTicket(pickIdleCustomer().id, { source: "kiosk" });
$("btn-spawn-online").onclick = () => engine.createTicket(pickIdleCustomer().id, { source: "online" });
$("btn-send-reminders").onclick = () => engine.sendDueRemindersNow();
$("ed-close").onclick = () => {
  $("equip-detail-bar").hidden = true;
  selectedEquipmentId = null;
  renderTechView();
};

$("sc-walkin").onclick = () => {
  clearAutoPlay();
  const tk = engine.createTicket("cust_sarah", { source: "kiosk", serviceId: "title-private-sale" });
  scheduleStep(1100, () => engine.startFormOnTablet(tk.id, "form_tablet_1"));
  scheduleStep(2800, () => engine.printFormsForTicket(tk.id, engine.currentNextMonthYm()));
  scheduleStep(4300, () => engine.stationAction("clerk_esp_1", "NEXT", tk.id));
};

$("sc-online-skip").onclick = () => {
  clearAutoPlay();
  const tk = engine.createTicket("cust_elena", { source: "online", serviceId: "title" });
  scheduleStep(1200, () => engine.receiveCustomerSms("cust_elena", "HERE"));
  scheduleStep(2600, () => engine.stationAction("clerk_esp_3", "NEXT", tk.id));
  scheduleStep(4200, () => engine.stationAction("clerk_esp_3", "SKIP"));
  scheduleStep(5800, () => engine.receiveCustomerSms("cust_elena", "HERE"));
};

$("sc-dial").onclick = () => {
  clearAutoPlay();
  $("zone-agents").scrollIntoView({ behavior: "smooth" });
  engine.turnWallDial(1);
  scheduleStep(700, () => engine.turnWallDial(1));
  scheduleStep(1500, () => engine.pressWallDial());
  scheduleStep(2700, () => engine.fastForwardDialToEnding());
  scheduleStep(3800, () => { if (engine.dial.speed === 1) engine.holdWallDial60x(); });
};

$("sc-reminders").onclick = () => {
  clearAutoPlay();
  engine.receiveCustomerSms("cust_dave", "STOP");
  scheduleStep(1400, () => engine.sendDueRemindersNow());
};

$("sc-autoplay").onclick = () => {
  if (autoPlayTimers.length > 0) {
    clearAutoPlay();
    return;
  }
  engine.reset();
  $("sc-autoplay").textContent = "■ Stop Demo";
  scheduleStep(300, () => engine.turnWallDial(1));
  scheduleStep(1100, () => engine.pressWallDial());
  scheduleStep(2000, () => {
    const t1 = engine.createTicket("cust_sarah", { source: "kiosk", serviceId: "title-private-sale" });
    scheduleStep(1300, () => engine.startFormOnTablet(t1.id, "form_tablet_1"));
    scheduleStep(3200, () => engine.printFormsForTicket(t1.id, engine.currentNextMonthYm()));
    scheduleStep(4700, () => engine.stationAction("clerk_esp_1", "NEXT", t1.id));
    scheduleStep(8500, () => engine.stationAction("clerk_esp_1", "DONE"));
  });
  scheduleStep(3400, () => {
    const t2 = engine.createTicket("cust_elena", { source: "online", serviceId: "title" });
    scheduleStep(1500, () => engine.receiveCustomerSms("cust_elena", "HERE"));
    scheduleStep(3300, () => engine.stationAction("clerk_esp_2", "NEXT", t2.id));
    scheduleStep(4900, () => engine.stationAction("clerk_esp_2", "SKIP"));
    scheduleStep(6500, () => engine.receiveCustomerSms("cust_elena", "HERE"));
  });
  scheduleStep(8000, () => engine.receiveCustomerSms("cust_dave", "STOP"));
  scheduleStep(9500, () => engine.sendDueRemindersNow());
  scheduleStep(11200, () => {
    engine.runNightlyBackup();
    clearAutoPlay();
  });
};

$("sc-reset").onclick = () => {
  clearAutoPlay();
  engine.reset();
  renderAll();
};

// Form Modal
$("btn-open-live-form").onclick = () => {
  const tk = engine.tickets.find((t) => t.needsForms && !["done", "left"].includes(t.state)) || engine.tickets[0];
  openFormModal({ customerId: tk ? tk.customerId : "cust_sarah", ticketId: tk ? tk.id : null });
};
$("fm-close").onclick = closeFormModal;
$("form-modal").onclick = (e) => { if (e.target === $("form-modal")) closeFormModal(); };
$("fm-print-btn").onclick = () => {
  if (activeModalTicketId) {
    const optIn = $("fm-rem-optin").checked ? engine.currentNextMonthYm() : null;
    engine.printFormsForTicket(activeModalTicketId, optIn);
  } else {
    const res = engine.printStandaloneForms(tabletState.flowLabel);
    tabletState.lastHash = res.sha256;
    tabletState.reminderSaved = false;
    tabletState.screen = "printed";
    const ovMount = $("ov-form-tablet-mount");
    const techMount = $("tech-form-tablet-mount");
    if (ovMount) ovMount.dataset.renderedMode = "";
    if (techMount) techMount.dataset.renderedMode = "";
    renderAll();
  }
  closeFormModal();
};

// Seed initial live state & render active view
setViewMode(viewMode);
setTimeout(() => {
  const t1 = engine.createTicket("cust_sarah", { source: "kiosk", serviceId: "title-private-sale" });
  engine.startFormOnTablet(t1.id, "form_tablet_1");

  const t2 = engine.createTicket("cust_marcus", { source: "kiosk", serviceId: "renewal" });
  engine.stationAction("clerk_esp_2", "NEXT", t2.id);

  engine.createTicket("cust_elena", { source: "online", serviceId: "title" });
  engine.receiveCustomerSms("cust_dave", "STOP");
  renderAll();
}, 200);
