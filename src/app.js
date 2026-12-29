/**
 * Broadway Tag Agency — Live Demonstration Controller
 *
 * Uses focused, live-updating SVG diagrams for each stage instead of 3D,
 * with instant switching between:
 *   - "overview" (plain-English view for the agency owner)
 *   - "tech"     (Technical View — Box/Edge/ESP-NOW protocols & live code log)
 */

import {
  AgencyEngine,
  EQUIPMENT_CATALOG,
  POSTED_LIMIT_MS,
  remainingText,
  signLines,
} from "./agency-engine.js";
import {
  getEquipmentInfo,
  renderIntakeDiagram,
  renderProcessingDiagram,
  renderSystemDiagram,
} from "./diagrams.js";

const engine = new AgencyEngine();
const $ = (id) => document.getElementById(id);

const urlMode = new URLSearchParams(window.location.search).get("view");
let viewMode = urlMode === "tech" ? "tech" : "overview";
let activeModalTicketId = null;
let selectedEquipmentId = null;
let autoPlayTimers = [];

function isOverview() {
  return viewMode === "overview";
}

function setViewMode(mode) {
  viewMode = mode === "tech" ? "tech" : "overview";
  document.body.classList.toggle("view-overview", isOverview());
  document.body.classList.toggle("view-tech", !isOverview());
  $("mode-overview").classList.toggle("active", isOverview());
  $("mode-tech").classList.toggle("active", !isOverview());

  const u = new URL(window.location.href);
  u.searchParams.set("view", viewMode);
  window.history.replaceState({}, "", u);

  $("sc-autoplay").textContent = autoPlayTimers.length > 0
    ? "■ Stop Demo"
    : isOverview() ? "▶ Watch a Full Day" : "▶ Auto-Play Full Flow";
  $("sc-walkin").textContent = isOverview() ? "1. Walk-In Title Customer" : "1. Kiosk + Form Tablet + Print";
  $("sc-online-skip").textContent = isOverview() ? "2. Join Line from Home" : "2. Online Join + Skip → HERE";
  $("sc-dial").textContent = isOverview() ? "3. Update Wait-Time Dial" : "3. Wall Dial + 60× Amber";
  $("sc-reminders").textContent = isOverview() ? "4. Annual Tag Reminders" : "4. STOP + Renewal Batch";

  if (!$("equip-detail-bar").hidden && selectedEquipmentId) {
    inspectEquipment(selectedEquipmentId, false);
  }
  renderAll();
}

function clearAutoPlay() {
  autoPlayTimers.forEach((t) => clearTimeout(t));
  autoPlayTimers = [];
  $("sc-autoplay").textContent = isOverview() ? "▶ Watch a Full Day" : "▶ Auto-Play Full Flow";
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

function friendlyFormsState(forms) {
  if (forms === "printed") return "Printed at counter";
  if (forms === "in progress") return "Filling out forms";
  return "No forms needed";
}

function openFormModal({ customerId, ticketId = null, source = "Form Tablet" }) {
  const cust = engine.getCustomer(customerId);
  const tk = ticketId ? engine.tickets.find((t) => t.id === ticketId) : null;
  activeModalTicketId = tk ? tk.id : null;

  if (isOverview()) {
    $("fm-title").textContent = tk
      ? `Customer Title Forms — ${cust ? cust.firstName + " " + cust.lastName : ""} (Ticket #${tk.number})`
      : "Oklahoma Vehicle Title Forms (701-6 & 722-1)";
    $("fm-sub").textContent = cust
      ? `${cust.vehicle} • Answer questions once, then print neatly at the counter printer`
      : "Answer questions once to fill both official Oklahoma title forms";
  } else {
    $("fm-title").textContent = tk
      ? `Form Tablet (/start) — Ticket #${tk.number} (${tk.code}) • ${cust ? cust.shortName : ""}`
      : "Oklahoma Vehicle Title Forms (701-6 & 722-1)";
    $("fm-sub").textContent = cust
      ? `${cust.vehicle} • ${source} • Prints to Brother Counter Printer (Box keeps SHA-256 only)`
      : "Live Oklahoma 701-6 & 722-1 generator";
  }

  $("fm-print-btn").hidden = !tk;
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

function inspectEquipment(eqId, shouldScroll = true) {
  const info = getEquipmentInfo(eqId, viewMode);
  if (!info) return;
  selectedEquipmentId = eqId;

  $("ed-name").textContent = info.name;
  $("ed-cost").textContent = info.cost;
  $("ed-role").textContent = info.role;
  $("ed-specs").textContent = info.specs;

  const actionBtn = $("ed-action");
  if (eqId.startsWith("form_tablet")) {
    actionBtn.hidden = false;
    actionBtn.textContent = isOverview() ? "Try Customer Forms" : "Open 701-6 / 722-1";
    actionBtn.onclick = () => {
      const tk = engine.tickets.find((t) => t.needsForms && !["done", "left"].includes(t.state)) || engine.tickets[0];
      openFormModal({ customerId: tk ? tk.customerId : "cust_sarah", ticketId: tk ? tk.id : null, source: info.shortName });
    };
  } else if (eqId === "kiosk_tablet") {
    actionBtn.hidden = false;
    actionBtn.textContent = isOverview() ? "Add Walk-In Customer" : "Simulate Kiosk Check-In";
    actionBtn.onclick = () => engine.createTicket(pickIdleCustomer().id, { source: "kiosk" });
  } else if (eqId === "esp32_dial") {
    actionBtn.hidden = false;
    actionBtn.textContent = "Turn Dial +5 min";
    actionBtn.onclick = () => engine.turnWallDial(1);
  } else if (eqId === "counter_printer") {
    actionBtn.hidden = false;
    actionBtn.textContent = isOverview() ? "Print Sample Forms" : "Test Counter Print";
    actionBtn.onclick = () => {
      const tk = engine.tickets.find((t) => t.needsForms && t.forms !== "printed") || engine.tickets[0];
      if (tk) engine.printFormsForTicket(tk.id, engine.currentNextMonthYm());
    };
  } else if (eqId === "mini_pc" && !isOverview()) {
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

/** Focused Live SVG Diagrams */
function renderDiagrams() {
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

  renderIntakeDiagram($("diagram-intake"), engine, viewMode, diagramHandlers);
  renderProcessingDiagram($("diagram-processing"), engine, viewMode, diagramHandlers);
  renderSystemDiagram($("diagram-system"), engine, viewMode, diagramHandlers);
}

/** CrowPanel 1.28" 240x240 round dial canvas */
function renderCrowPanelDial() {
  const canvas = $("dial-preview-canvas");
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const cx = w / 2;
  const r = cx - 10;

  const d = engine.dial;
  const state = engine.getDialPostedState();
  const pending = d.pendingMinutes !== null;
  const shown = pending ? d.pendingMinutes : d.postedMinutes;
  const accent = pending ? "#40a0ff" : state === "fresh" ? "#00dc50" : "#ffb000";

  $("dial-bezel").className = `crowpanel-bezel ${pending ? "led-blue" : state === "fresh" ? "led-green" : "led-amber"}`;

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
    ? "Press to post"
    : d.postedMinutes === null
      ? "No wait posted"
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

  const pub = engine.getPublicWait();
  const [l1, l2] = signLines(pub);
  $("sign-line1").textContent = l1;
  $("sign-line2").textContent = l2 || "—";

  if (isOverview()) {
    const src = pub?.source === "posted" ? "set by dial" : "auto-calculated from line";
    $("dial-meta").textContent = `Showing everywhere: ${pub ? `${pub.text} (${src})` : "Closed"}`;
    $("agent-wait-pill").textContent = `Current Wait: ${pub ? pub.text : "Closed"}`;
    $("dial-hold").textContent = d.speed === 60 ? "Fast Clock: ON" : "Speed Up Clock";
    $("dial-amber").textContent = "Preview Amber";
    $("dial-clear").textContent = "Auto Estimate";
  } else {
    $("dial-meta").textContent = `Public: ${pub ? `${pub.text} (${pub.source})` : "Closed"} • Calc Est: ${engine.getCalculatedEstimateMinutes()}m`;
    $("agent-wait-pill").textContent = `Public Wait: ${pub ? `${pub.text} (${pub.source})` : "Closed"}`;
    $("dial-hold").textContent = d.speed === 60 ? "Clock: 60× ON" : "Hold: 60× Clock";
    $("dial-amber").textContent = "→ Amber";
    $("dial-clear").textContent = "Clear";
  }
}

function renderTelemetry() {
  const s = engine.edgeStats;
  const total = s.inboundCount + s.outboundCount;
  if (isOverview()) {
    $("stat-sms").textContent = `Texts Sent: ${total} (~$${s.estimatedCostUsd.toFixed(2)})${s.stoppedBlocked ? ` • ${s.stoppedBlocked} Unsubscribed` : ""}`;
    $("stat-server").textContent = `Auto Nightly Backups: On`;
  } else {
    $("stat-sms").textContent = `Edge SMS: ${total} ($${s.estimatedCostUsd.toFixed(3)})${s.stoppedBlocked ? ` • ${s.stoppedBlocked} Blocked` : ""}`;
    $("stat-server").textContent = `Box: 16 GB • ESP-NOW 5/6 • Tailscale OK • Backup: ${engine.backupState.lastRun}`;
  }
}

/** ZONE 1: All 4 Customer Smartphones simultaneously */
function renderAllCustomerPhones() {
  const grid = $("phones-grid");
  grid.innerHTML = "";

  for (const cust of engine.getCustomerList()) {
    const openTk = [...engine.tickets].reverse().find((t) => t.customerId === cust.id);
    const activeTk = openTk && !["done", "left"].includes(openTk.state) ? openTk : null;
    const stopped = engine.isStopped(cust.mobile);

    let stateBadge = `<span class="badge">${isOverview() ? "At Home" : "Not in line"}</span>`;
    if (stopped) {
      stateBadge = `<span class="badge badge-red">${isOverview() ? "Opted Out" : "STOPPED"}</span>`;
    } else if (activeTk) {
      const pos = engine.getTicketPosition(activeTk.id);
      if (activeTk.state === "booked") stateBadge = `<span class="badge badge-blue">${isOverview() ? `#${activeTk.number} On the Way` : `#${activeTk.number} Booked`}</span>`;
      else if (activeTk.state === "waiting") stateBadge = `<span class="badge badge-amber">${isOverview() ? `#${activeTk.number} In Lobby (#${pos})` : `#${activeTk.number} Wait #${pos}`}</span>`;
      else if (activeTk.state === "called") stateBadge = `<span class="badge badge-green">#${activeTk.number} → ${activeTk.stationName}</span>`;
      else if (activeTk.state === "missed") stateBadge = `<span class="badge badge-red">${isOverview() ? `#${activeTk.number} Stepped Out` : `#${activeTk.number} Missed`}</span>`;
    } else if (openTk?.state === "done") {
      stateBadge = `<span class="badge badge-green">#${openTk.number} Done</span>`;
    } else if (openTk?.state === "left") {
      stateBadge = `<span class="badge">Left Line</span>`;
    }

    const unit = document.createElement("div");
    unit.className = "phone-unit";
    unit.dataset.customerId = cust.id;

    const frameExtra = stopped
      ? "phone-stopped"
      : activeTk?.state === "called"
        ? "phone-called"
        : "";

    unit.innerHTML = `
      <div class="phone-unit-head">
        <div class="phone-unit-who">
          <span class="cust-dot" style="background:${hexColorCss(cust.color)}"></span>
          <div style="min-width:0;">
            <strong>${cust.firstName} ${cust.lastName}</strong>
            <div class="phone-unit-veh">${cust.vehicle}${isOverview() ? "" : ` • ${cust.phoneDisplay}`}</div>
          </div>
        </div>
        ${stateBadge}
      </div>

      <div class="phone-intake-bar"></div>

      <div class="phone-frame ${frameExtra}">
        <div class="phone-notch">
          <span>5G</span>
          <span class="phone-speaker"></span>
          <span>94%</span>
        </div>
        <div class="phone-header">
          <div class="phone-header-left">
            <div class="phone-avatar">BT</div>
            <div>
              <div class="phone-contact">Broadway Tag Agency</div>
              <div class="phone-number">(405) 341-1400${isOverview() ? "" : " • Edge SMS"}</div>
            </div>
          </div>
          <span class="badge">${activeTk ? (isOverview() ? `#${activeTk.number}` : activeTk.code) : "SMS"}</span>
        </div>
        <div class="phone-messages"></div>
        <div class="phone-quick-replies">
          <button type="button" class="qchip qchip-ok" data-q="HERE">HERE</button>
          <button type="button" class="qchip" data-q="LEAVE">LEAVE</button>
          <button type="button" class="qchip" data-q="HELP">HELP</button>
          <button type="button" class="qchip qchip-danger" data-q="STOP">STOP</button>
          ${stopped ? `<button type="button" class="qchip" data-unstop="1">${isOverview() ? "Re-enable" : "Un-STOP"}</button>` : ""}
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
      bKiosk.type = "button"; bKiosk.className = "btn btn-xs";
      bKiosk.textContent = isOverview() ? "Walk-In Check-In" : "Walk-In (Kiosk)";
      bKiosk.onclick = () => engine.createTicket(cust.id, { source: "kiosk" });
      const bOnline = document.createElement("button");
      bOnline.type = "button"; bOnline.className = "btn btn-xs";
      bOnline.textContent = isOverview() ? "Join from Home" : "Join Online";
      bOnline.onclick = () => engine.createTicket(cust.id, { source: "online" });
      intakeBar.append(bKiosk, bOnline);
    } else {
      if (activeTk.needsForms && activeTk.forms === "none") {
        const bTab = document.createElement("button");
        bTab.type = "button"; bTab.className = "btn btn-xs btn-primary";
        bTab.textContent = isOverview() ? "Start Title Forms" : "Use Form Tablet";
        bTab.onclick = () => engine.startFormOnTablet(activeTk.id);
        intakeBar.appendChild(bTab);
      }
      if (activeTk.needsForms) {
        const bForm = document.createElement("button");
        bForm.type = "button"; bForm.className = "btn btn-xs";
        bForm.textContent = isOverview() ? "View Title Forms ↗" : "Open 701-6 ↗";
        bForm.onclick = () => openFormModal({
          customerId: cust.id, ticketId: activeTk.id,
          source: activeTk.assignedTablet
            ? (isOverview() ? EQUIPMENT_CATALOG[activeTk.assignedTablet].ownerShortName : EQUIPMENT_CATALOG[activeTk.assignedTablet].shortName)
            : "Form Tablet",
        });
        intakeBar.appendChild(bForm);
      }
      if (activeTk.needsForms && activeTk.forms !== "printed") {
        const bPrint = document.createElement("button");
        bPrint.type = "button"; bPrint.className = "btn btn-xs";
        bPrint.textContent = isOverview() ? "🖨 Print Forms" : "🖨 Print";
        bPrint.onclick = () => engine.printFormsForTicket(activeTk.id, engine.currentNextMonthYm());
        intakeBar.appendChild(bPrint);
      }
    }

    const msgBox = unit.querySelector(".phone-messages");
    if (cust.messages.length === 0) {
      msgBox.innerHTML = `<div class="empty-state">${isOverview() ? "No texts yet — click a demo button above to watch texts arrive." : "Waiting for intake or renewal reminder SMS…"}</div>`;
    } else {
      for (const m of cust.messages) {
        const b = document.createElement("div");
        b.className = `sms-bubble ${m.direction === "outbound" ? "sms-outbound" : "sms-inbound"}`;
        const metaRight = isOverview() ? m.ts : `${m.ts} • ${m.segments}s`;
        const metaLeft = isOverview() ? (m.direction === "inbound" ? cust.firstName : "Broadway Tag") : m.kind;
        b.innerHTML = `
          <div>${escapeHtml(m.body)}</div>
          <div class="sms-meta"><span>${metaLeft}</span><span>${metaRight}</span></div>
        `;
        if (m.attachesForm) {
          const cta = document.createElement("button");
          cta.type = "button"; cta.className = "sms-form-cta";
          cta.textContent = isOverview() ? "📄 Fill Out Oklahoma Title Forms" : "📄 Open Oklahoma 701-6 & 722-1";
          cta.onclick = () => openFormModal({
            customerId: cust.id, ticketId: activeTk ? activeTk.id : null,
            source: `${cust.shortName} Phone SMS`,
          });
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
}

/** ZONE 2: Clerk Call Pads + Active Line */
function renderClerkStations() {
  const wrap = $("clerk-esp-list");
  const waitingCount = engine.getWaitingTickets().length;
  wrap.innerHTML = "";

  for (const st of engine.stations) {
    const cur = st.activeTicketId ? engine.tickets.find((t) => t.id === st.activeTicketId && t.state === "called") : null;
    const card = document.createElement("div");
    card.className = `clerk-esp-card ${st.paused ? "paused" : ""}`;

    const badge = st.paused
      ? `<span class="badge badge-amber">Paused</span>`
      : cur
        ? `<span class="badge badge-green">Helping #${cur.number}</span>`
        : `<span class="badge badge-blue">Open</span>`;

    let oledText;
    if (isOverview()) {
      oledText = cur
        ? `Helping #${cur.number} ${cur.shortName}<br>${cur.serviceName} • ${friendlyFormsState(cur.forms)}`
        : st.paused
          ? `Window Paused<br>${waitingCount} waiting in lobby`
          : `Ready for next customer<br>${waitingCount} waiting in lobby`;
    } else {
      oledText = cur
        ? `#${cur.number} ${cur.shortName} (${cur.vehicles}v) • Code ${cur.code}<br>${cur.serviceId} • forms: ${cur.forms}`
        : st.paused
          ? `STATION PAUSED<br>${waitingCount} waiting in line`
          : `READY FOR NEXT CUSTOMER<br>${waitingCount} waiting in line`;
    }

    card.innerHTML = `
      <div class="clerk-esp-top">
        <strong>${st.name} — ${st.clerkName}</strong>
        ${badge}
      </div>
      <div class="clerk-oled">${oledText}</div>
      <div class="clerk-keys">
        <button type="button" class="esp-key esp-key-next">${isOverview() ? "Call Next" : "NEXT"}</button>
        <button type="button" class="esp-key esp-key-recall">${isOverview() ? "Ring Again" : "RECALL"}</button>
        <button type="button" class="esp-key esp-key-skip">${isOverview() ? "Skip" : "SKIP"}</button>
        <button type="button" class="esp-key esp-key-pause ${st.paused ? "active" : ""}">${st.paused ? (isOverview() ? "Re-open" : "UNPAUSE") : (isOverview() ? "Pause" : "PAUSE")}</button>
      </div>
    `;
    const [bNext, bRecall, bSkip, bPause] = card.querySelectorAll(".esp-key");
    bNext.onclick = () => engine.stationAction(st.id, "NEXT");
    bRecall.onclick = () => engine.stationAction(st.id, "RECALL");
    bSkip.onclick = () => engine.stationAction(st.id, "SKIP");
    bPause.onclick = () => engine.stationAction(st.id, "PAUSE");
    wrap.appendChild(card);
  }
}

function renderTicketsQueue() {
  const line = engine.getLineTickets();
  const called = engine.tickets.filter((t) => t.state === "called");
  $("queue-summary-badge").textContent = `${line.length} waiting • ${called.length} at counter`;

  const list = $("case-list");
  if (engine.tickets.length === 0) {
    list.innerHTML = `<div class="empty-state">Nobody in line right now.</div>`;
    return;
  }

  list.innerHTML = "";
  const sorted = [...engine.tickets].reverse();
  for (const t of sorted) {
    const pos = engine.getTicketPosition(t.id);
    const badgeMap = {
      booked: [isOverview() ? "Joined Online (On Way)" : "Booked (Online)", "badge-blue"],
      waiting: [t.priority > 0 ? `#${pos} Next Up (Returned!)` : `#${pos} Waiting in Lobby`, "badge-amber"],
      called: [`At ${t.stationName}`, "badge-green"],
      missed: [isOverview() ? "Stepped Out (Texted)" : "Missed (Reply HERE)", "badge-red"],
      done: ["Finished", "badge-green"],
      left: ["Left Line", ""],
    };
    const [bText, bClass] = badgeMap[t.state] || [t.state, ""];

    const item = document.createElement("div");
    item.className = "case-item";
    item.innerHTML = `
      <div class="case-top">
        <span class="case-code">#${t.number} • ${t.shortName}${isOverview() ? "" : ` <small style="color:#64748b;font-weight:600;">(${t.code})</small>`}</span>
        <span class="badge ${bClass}">${bText}</span>
      </div>
      <div class="case-meta">${t.serviceName} • ${isOverview() ? friendlyFormsState(t.forms) : `Intake: ${t.source} • Forms: <strong>${t.forms}</strong>`}</div>
      <div class="case-actions"></div>
    `;

    const actions = item.querySelector(".case-actions");
    if (t.state === "waiting") {
      const openSt = engine.stations.find((s) => !s.paused && !s.activeTicketId) || engine.stations[0];
      const bCall = document.createElement("button");
      bCall.type = "button"; bCall.className = "btn btn-xs btn-primary";
      bCall.textContent = `Call to ${openSt.name}`;
      bCall.onclick = () => engine.stationAction(openSt.id, "CALL", t.id);
      actions.appendChild(bCall);
    }
    if (t.state === "called" && t.stationId) {
      const bDone = document.createElement("button");
      bDone.type = "button"; bDone.className = "btn btn-xs btn-primary"; bDone.textContent = "✓ Mark Finished";
      bDone.onclick = () => engine.stationAction(t.stationId, "DONE");
      actions.appendChild(bDone);
    }
    if (t.needsForms && ["booked", "waiting", "called"].includes(t.state)) {
      const bOpen = document.createElement("button");
      bOpen.type = "button"; bOpen.className = "btn btn-xs";
      bOpen.textContent = isOverview() ? "View Customer Forms ↗" : "Inspect Form 701-6 ↗";
      bOpen.onclick = () => openFormModal({
        customerId: t.customerId, ticketId: t.id,
        source: t.assignedTablet ? EQUIPMENT_CATALOG[t.assignedTablet].shortName : "Form Tablet",
      });
      actions.appendChild(bOpen);
    }

    list.appendChild(item);
  }
}

/** ZONE 3: Reminders, Tech Event Log & Equipment Grid */
function renderReminders() {
  const activeCount = engine.reminders.filter((r) => !r.stoppedAt && !engine.isStopped(r.mobile)).length;
  $("rem-count").textContent = `${activeCount} enrolled`;
  const wrap = $("reminder-list");
  if (engine.reminders.length === 0) {
    wrap.innerHTML = `<div class="empty-state">No annual reminders enrolled yet.</div>`;
    return;
  }
  wrap.innerHTML = engine.reminders.map((r) => {
    const cust = engine.getCustomer(r.customerId);
    const stopped = Boolean(r.stoppedAt) || engine.isStopped(r.mobile);
    return `
      <div class="rem-card ${stopped ? "stopped" : ""}">
        <div class="rem-top">
          <span>${escapeHtml(r.label)}</span>
          <span class="badge ${stopped ? "badge-red" : "badge-green"}">${stopped ? (isOverview() ? "Unsubscribed" : "STOPPED") : engine.formatMonthName(r.month)}</span>
        </div>
        <div class="muted-small">${cust ? cust.firstName + " " + cust.lastName : ""}${isOverview() ? "" : ` • ${r.mobile}`}</div>
        <div class="muted-small">${r.lastSentAt ? `Reminder sent at ${r.lastSentAt} (scheduled for next year)` : stopped ? "Will be skipped automatically" : "Ready for next reminder run"}</div>
      </div>`;
  }).join("");
}

function renderEventLog() {
  $("log-count").textContent = `${engine.events.length} events`;
  const wrap = $("event-log");
  if (engine.events.length === 0) {
    wrap.innerHTML = `<div class="empty-state">Live ESP-NOW frames, Box↔Edge messages, dial turns, and SMS rules stream here.</div>`;
    return;
  }
  wrap.innerHTML = engine.events.slice(0, 40).map((ev) => `
    <div class="log-row cat-${ev.category}">
      <div class="log-top">
        <span>${escapeHtml(ev.title)}</span>
        <span style="color:#64748b;font-weight:500;">${ev.ts}</span>
      </div>
      <div style="color:#334155;">${escapeHtml(ev.detail)}</div>
      ${ev.rule ? `<span class="log-rule">${escapeHtml(ev.rule)}</span>` : ""}
    </div>`).join("");
}

function renderEquipmentGrid() {
  const grid = $("equip-grid");
  grid.innerHTML = "";
  for (const eq of Object.values(EQUIPMENT_CATALOG)) {
    const info = getEquipmentInfo(eq.id, viewMode);
    const card = document.createElement("button");
    card.type = "button";
    card.className = `equip-mini ${eq.id === selectedEquipmentId ? "active" : ""}`;
    card.dataset.eqId = eq.id;
    card.innerHTML = `<strong>${info.shortName}</strong><span>${info.category} • ${info.cost}</span>`;
    card.onclick = () => inspectEquipment(eq.id, false);
    grid.appendChild(card);
  }
}

function renderAll() {
  renderTelemetry();
  renderDiagrams();
  renderAllCustomerPhones();
  renderClerkStations();
  renderTicketsQueue();
  renderCrowPanelDial();
  renderReminders();
  renderEventLog();
  renderEquipmentGrid();
}

engine.subscribe((type) => {
  if (type === "dial_tick") {
    renderCrowPanelDial();
    renderDiagrams();
    return;
  }
  renderAll();
});

// View Mode Switcher
$("mode-overview").onclick = () => setViewMode("overview");
$("mode-tech").onclick = () => setViewMode("tech");

// Wall Dial Controls
$("dial-ccw").onclick = () => engine.turnWallDial(-1);
$("dial-cw").onclick = () => engine.turnWallDial(1);
$("dial-press").onclick = () => engine.pressWallDial();
$("dial-hold").onclick = () => engine.holdWallDial60x();
$("dial-amber").onclick = () => engine.fastForwardDialToEnding();
$("dial-clear").onclick = () => engine.clearPostedWait();

// Intake & System Triggers
$("btn-backup").onclick = () => engine.runNightlyBackup();
$("btn-spawn-kiosk").onclick = () => engine.createTicket(pickIdleCustomer().id, { source: "kiosk" });
$("btn-spawn-online").onclick = () => engine.createTicket(pickIdleCustomer().id, { source: "online" });
$("btn-send-reminders").onclick = () => engine.sendDueRemindersNow();
$("ed-close").onclick = () => {
  $("equip-detail-bar").hidden = true;
  selectedEquipmentId = null;
  renderEquipmentGrid();
};

// Demo Scenarios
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

// Live Form Modal
$("btn-open-live-form").onclick = () => {
  const tk = engine.tickets.find((t) => t.needsForms && !["done", "left"].includes(t.state)) || engine.tickets[0];
  openFormModal({
    customerId: tk ? tk.customerId : "cust_sarah",
    ticketId: tk ? tk.id : null,
    source: "Form Tablet",
  });
};
$("fm-close").onclick = closeFormModal;
$("form-modal").onclick = (e) => { if (e.target === $("form-modal")) closeFormModal(); };
$("fm-print-btn").onclick = () => {
  if (activeModalTicketId) {
    const optIn = $("fm-rem-optin").checked ? engine.currentNextMonthYm() : null;
    engine.printFormsForTicket(activeModalTicketId, optIn);
  }
  closeFormModal();
};

// Initialize view mode & rich opening state
setViewMode(viewMode);
setTimeout(() => {
  const t1 = engine.createTicket("cust_sarah", { source: "kiosk", serviceId: "title-private-sale" });
  engine.startFormOnTablet(t1.id, "form_tablet_1");

  const t2 = engine.createTicket("cust_marcus", { source: "kiosk", serviceId: "renewal" });
  engine.stationAction("clerk_esp_2", "NEXT", t2.id);

  engine.createTicket("cust_elena", { source: "online", serviceId: "title" });
  engine.receiveCustomerSms("cust_dave", "STOP");
  renderAll();
}, 250);
