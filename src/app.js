/**
 * Broadway Tag Agency — Live Demonstration Controller
 * Wired to the real ../tags-src protocols (CrowPanel 1.28" Wall Dial,
 * Outdoor LED Sign, Waveshare 4" ESP32 Stations, LilyGO ESP-NOW Gateway,
 * Box <-> Edge SMS & Renewal Reminders, and Brother Counter Printer).
 */

import {
  AgencyEngine,
  EQUIPMENT_CATALOG,
  POSTED_LIMIT_MS,
  remainingText,
  signLines,
} from "./agency-engine.js";
import { AgencyScene3D } from "./scene3d.js";

const engine = new AgencyEngine();
const $ = (id) => document.getElementById(id);

let selectedCustomerId = "cust_sarah";
let activeModalTicketId = null;
let autoPlayTimers = [];

const scene3d = new AgencyScene3D(
  $("scene-container"),
  $("scene-labels"),
  engine,
  {
    onSelectEquipment: (eqId) => showEquipmentToast(eqId),
    onSelectCustomer: (custId) => {
      selectedCustomerId = custId;
      renderAll();
    },
  }
);

function clearAutoPlay() {
  autoPlayTimers.forEach((t) => clearTimeout(t));
  autoPlayTimers = [];
  $("sc-autoplay").textContent = "▶ Auto-Play Full Demo";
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

function pickIdleCustomer() {
  const openIds = new Set(
    engine.tickets
      .filter((t) => ["booked", "waiting", "called", "missed"].includes(t.state))
      .map((t) => t.customerId)
  );
  return engine.getCustomerList().find((c) => !openIds.has(c.id)) || engine.getCustomer("cust_sarah");
}

function openFormModal({ customerId, ticketId = null, source = "Form Tablet (/start)" }) {
  const cust = engine.getCustomer(customerId);
  const tk = ticketId ? engine.tickets.find((t) => t.id === ticketId) : null;
  activeModalTicketId = tk ? tk.id : null;

  $("fm-title").textContent = tk
    ? `Form Tablet (/start) — Ticket #${tk.number} (${tk.code}) • ${cust ? cust.shortName : ""}`
    : "Oklahoma Vehicle Title Forms (701-6 & 722-1)";
  $("fm-sub").textContent = cust
    ? `${cust.vehicle} • ${source} • Prints to Brother Counter Printer (Box keeps SHA-256 only)`
    : "Live Oklahoma 701-6 & 722-1 generator";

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

function showEquipmentToast(eqId) {
  const eq = EQUIPMENT_CATALOG[eqId];
  if (!eq) return;
  $("et-name").textContent = eq.name;
  $("et-role").textContent = eq.role;
  $("et-specs").textContent = eq.specs;
  $("et-cost").textContent = eq.cost;

  const actionBtn = $("et-action");
  if (eqId.startsWith("form_tablet")) {
    actionBtn.hidden = false;
    actionBtn.textContent = "Open 701-6 / 722-1 on Tablet";
    actionBtn.onclick = () => {
      const tk = engine.tickets.find((t) => t.assignedTablet === eqId && t.forms === "in progress")
        || engine.tickets.find((t) => t.customerId === selectedCustomerId);
      openFormModal({
        customerId: tk ? tk.customerId : selectedCustomerId,
        ticketId: tk ? tk.id : null,
        source: eq.shortName,
      });
    };
  } else if (eqId === "kiosk_tablet") {
    actionBtn.hidden = false;
    actionBtn.textContent = "Simulate Kiosk Check-In";
    actionBtn.onclick = () => {
      const c = pickIdleCustomer();
      selectedCustomerId = c.id;
      engine.createTicket(c.id, { source: "kiosk" });
    };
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

  $("equip-toast").hidden = false;
}

/** Draws the exact CrowPanel 1.28" 240×240 round dial canvas in the left panel */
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

  const bezel = $("dial-bezel");
  bezel.className = `crowpanel-bezel ${pending ? "led-blue" : state === "fresh" ? "led-green" : "led-amber"}`;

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

  // Outdoor 64x32 LED sign mini preview + metadata
  const pub = engine.getPublicWait();
  const [l1, l2] = signLines(pub);
  $("sign-line1").textContent = l1;
  $("sign-line2").textContent = l2 || "—";
  $("dial-meta").textContent = `Public: ${pub ? `${pub.text} (${pub.source})` : "Closed"} • Calc Est: ${engine.getCalculatedEstimateMinutes()}m`;
  $("dial-hold").textContent = d.speed === 60 ? "Clock: 60× ON" : "Hold: 60× Clock";
}

function renderTelemetry() {
  const s = engine.edgeStats;
  const total = s.inboundCount + s.outboundCount;
  $("stat-sms").textContent = `Edge SMS: ${total} ($${s.estimatedCostUsd.toFixed(3)})${s.stoppedBlocked ? ` • ${s.stoppedBlocked} Blocked` : ""}`;
  $("stat-server").textContent = `Box: 16 GB • ESP-NOW 5/6 • Tailscale OK • Backup: ${engine.backupState.lastRun}`;
}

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
        ? `<span class="badge badge-green">Called #${cur.number}</span>`
        : `<span class="badge badge-blue">Ready</span>`;

    const oledText = cur
      ? `#${cur.number} ${cur.shortName} (${cur.vehicles}v)<br>${cur.serviceId} • forms: ${cur.forms}`
      : st.paused
        ? `STATION PAUSED • ${waitingCount} WAITING`
        : `IDLE • ${waitingCount} WAITING IN LINE`;

    card.innerHTML = `
      <div class="clerk-esp-top">
        <strong>${st.name} — ${st.clerkName}</strong>
        ${badge}
      </div>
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
}

function renderTicketsList() {
  const list = $("case-list");
  if (engine.tickets.length === 0) {
    list.innerHTML = `<div class="empty-state">No tickets yet. Click <strong>+ Kiosk</strong>, <strong>+ Online</strong>, or a Demo Case above.</div>`;
    return;
  }

  list.innerHTML = "";
  const sorted = [...engine.tickets].reverse();
  for (const t of sorted) {
    const pos = engine.getTicketPosition(t.id);
    const badgeMap = {
      booked: ["Booked (Online)", "badge-blue"],
      waiting: [t.priority > 0 ? `#${pos} Waiting (Priority!)` : `#${pos} Waiting`, "badge-amber"],
      called: [`Called → ${t.stationName}`, "badge-green"],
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
      <div class="case-meta">${t.serviceName} • ${t.source} • forms: <strong>${t.forms}</strong></div>
      <div class="case-actions"></div>
    `;

    const actions = item.querySelector(".case-actions");
    const bPhone = document.createElement("button");
    bPhone.type = "button"; bPhone.className = "btn btn-xs"; bPhone.textContent = "Phone";
    bPhone.onclick = () => { selectedCustomerId = t.customerId; renderAll(); };
    actions.appendChild(bPhone);

    if (t.needsForms && ["booked", "waiting", "called"].includes(t.state)) {
      if (t.forms === "none") {
        const bStart = document.createElement("button");
        bStart.type = "button"; bStart.className = "btn btn-xs btn-primary"; bStart.textContent = "Start Form Tablet";
        bStart.onclick = () => engine.startFormOnTablet(t.id);
        actions.appendChild(bStart);
      }
      const bOpen = document.createElement("button");
      bOpen.type = "button"; bOpen.className = "btn btn-xs"; bOpen.textContent = "Open 701-6 ↗";
      bOpen.onclick = () => openFormModal({
        customerId: t.customerId, ticketId: t.id,
        source: t.assignedTablet ? EQUIPMENT_CATALOG[t.assignedTablet].shortName : "Form Tablet (/start)",
      });
      actions.appendChild(bOpen);
      if (t.forms !== "printed") {
        const bPrint = document.createElement("button");
        bPrint.type = "button"; bPrint.className = "btn btn-xs"; bPrint.textContent = "🖨 Print";
        bPrint.onclick = () => engine.printFormsForTicket(t.id, engine.currentNextMonthYm());
        actions.appendChild(bPrint);
      }
    }

    if (t.state === "called" && t.stationId) {
      const bDone = document.createElement("button");
      bDone.type = "button"; bDone.className = "btn btn-xs btn-primary"; bDone.textContent = "✓ Done";
      bDone.onclick = () => engine.stationAction(t.stationId, "DONE");
      actions.appendChild(bDone);
    }

    list.appendChild(item);
  }
}

function renderRemindersTab() {
  const activeCount = engine.reminders.filter((r) => !r.stoppedAt && !engine.isStopped(r.mobile)).length;
  $("rem-count").textContent = String(activeCount);
  const wrap = $("reminder-list");
  if (engine.reminders.length === 0) {
    wrap.innerHTML = `<div class="empty-state">No renewal reminders on Edge yet.</div>`;
    return;
  }
  wrap.innerHTML = engine.reminders.map((r) => {
    const cust = engine.getCustomer(r.customerId);
    const stopped = Boolean(r.stoppedAt) || engine.isStopped(r.mobile);
    return `
      <div class="rem-card ${stopped ? "stopped" : ""}">
        <div class="rem-top">
          <span>${escapeHtml(r.label)}</span>
          <span class="badge ${stopped ? "badge-red" : "badge-green"}">${stopped ? "STOPPED" : engine.formatMonthName(r.month)}</span>
        </div>
        <div class="muted-small">${cust ? cust.shortName : ""} • ${r.mobile}</div>
        <div class="muted-small">${r.lastSentAt ? `Last sent: ${r.lastSentAt} (rolled +12m)` : "Pending due batch"}</div>
      </div>`;
  }).join("");
}

function renderCustomerTabs() {
  const wrap = $("customer-tabs");
  wrap.innerHTML = "";
  for (const cust of engine.getCustomerList()) {
    const stopped = engine.isStopped(cust.mobile);
    const openTk = [...engine.tickets].reverse().find((t) => t.customerId === cust.id);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `cust-tab ${cust.id === selectedCustomerId ? "active" : ""}`;
    const sub = stopped
      ? "STOPPED (All SMS off)"
      : openTk
        ? `#${openTk.number} ${openTk.state} • ${cust.messages.length} SMS`
        : `${cust.messages.length} SMS`;
    btn.innerHTML = `<strong>${cust.firstName} ${cust.lastName}</strong><span>${sub}</span>`;
    btn.onclick = () => {
      selectedCustomerId = cust.id;
      renderCustomerTabs();
      renderCustomerPhone();
    };
    wrap.appendChild(btn);
  }
}

function renderCustomerPhone() {
  const cust = engine.getCustomer(selectedCustomerId);
  if (!cust) return;
  const openTk = [...engine.tickets].reverse().find((t) => t.customerId === cust.id && !["done", "left"].includes(t.state));
  const stopped = engine.isStopped(cust.mobile);

  $("btn-clear-stop").hidden = !stopped;
  $("phone-meta-bar").innerHTML = `
    <span><strong>${cust.shortName}</strong> • ${cust.vehicle}</span>
    <span>${openTk ? `#${openTk.number} (${openTk.code})` : cust.phoneDisplay}</span>
  `;

  const box = $("phone-messages");
  if (cust.messages.length === 0) {
    box.innerHTML = `<div class="empty-state">No SMS messages yet for ${cust.firstName}. Click <strong>Join Line Online</strong> above or run a Demo Case.</div>`;
    return;
  }

  box.innerHTML = "";
  for (const m of cust.messages) {
    const b = document.createElement("div");
    b.className = `sms-bubble ${m.direction === "outbound" ? "sms-outbound" : "sms-inbound"}`;
    b.innerHTML = `
      <div>${escapeHtml(m.body)}</div>
      <div class="sms-meta">
        <span>${m.kind}</span>
        <span>${m.ts} • ${m.segments} seg</span>
      </div>
    `;
    if (m.attachesForm) {
      const cta = document.createElement("button");
      cta.type = "button";
      cta.className = "sms-form-cta";
      cta.textContent = "📄 Open Oklahoma Forms 701-6 & 722-1";
      cta.onclick = () => openFormModal({
        customerId: cust.id,
        ticketId: openTk ? openTk.id : null,
        source: "Customer Phone /start",
      });
      b.appendChild(cta);
    }
    box.appendChild(b);
  }
  box.scrollTop = box.scrollHeight;
}

function renderEventLog() {
  $("log-count").textContent = String(engine.events.length);
  const wrap = $("event-log");
  if (engine.events.length === 0) {
    wrap.innerHTML = `<div class="empty-state">Live ESP-NOW frames, Box↔Edge messages, CrowPanel dial turns, and SMS rules stream here.</div>`;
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
  if (grid.childElementCount > 0) return;
  for (const eq of Object.values(EQUIPMENT_CATALOG)) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "equip-mini";
    card.innerHTML = `<strong>${eq.shortName}</strong><span>${eq.category} • ${eq.cost}</span>`;
    card.onclick = () => scene3d.selectEquipment(eq.id);
    grid.appendChild(card);
  }
}

function renderAll() {
  renderTelemetry();
  renderCrowPanelDial();
  renderClerkStations();
  renderTicketsList();
  renderRemindersTab();
  renderCustomerTabs();
  renderCustomerPhone();
  renderEventLog();
  renderEquipmentGrid();
}

engine.subscribe((type) => {
  if (type === "dial_tick") {
    renderCrowPanelDial();
    return;
  }
  renderAll();
});

// CrowPanel 1.28" Wall Dial Controls
$("dial-ccw").onclick = () => engine.turnWallDial(-1);
$("dial-cw").onclick = () => engine.turnWallDial(1);
$("dial-press").onclick = () => engine.pressWallDial();
$("dial-hold").onclick = () => engine.holdWallDial60x();
$("dial-amber").onclick = () => engine.fastForwardDialToEnding();
$("dial-clear").onclick = () => engine.clearPostedWait();

// Spawn buttons & Backup
$("btn-backup").onclick = () => engine.runNightlyBackup();
$("btn-spawn-kiosk").onclick = () => {
  const c = pickIdleCustomer();
  selectedCustomerId = c.id;
  engine.createTicket(c.id, { source: "kiosk" });
};
$("btn-spawn-online").onclick = () => {
  const c = pickIdleCustomer();
  selectedCustomerId = c.id;
  engine.createTicket(c.id, { source: "online" });
};
$("btn-online-join").onclick = () => {
  engine.createTicket(selectedCustomerId, { source: "online" });
};
$("btn-send-reminders").onclick = () => engine.sendDueRemindersNow();

// Demo Scenarios
$("sc-walkin").onclick = () => {
  clearAutoPlay();
  selectedCustomerId = "cust_sarah";
  const tk = engine.createTicket("cust_sarah", { source: "kiosk", serviceId: "title-private-sale" });
  scheduleStep(1100, () => engine.startFormOnTablet(tk.id, "form_tablet_1"));
  scheduleStep(2800, () => engine.printFormsForTicket(tk.id, engine.currentNextMonthYm()));
  scheduleStep(4300, () => engine.stationAction("clerk_esp_1", "NEXT", tk.id));
};

$("sc-online-skip").onclick = () => {
  clearAutoPlay();
  selectedCustomerId = "cust_elena";
  const tk = engine.createTicket("cust_elena", { source: "online", serviceId: "title" });
  scheduleStep(1200, () => engine.receiveCustomerSms("cust_elena", "HERE"));
  scheduleStep(2600, () => engine.stationAction("clerk_esp_3", "NEXT", tk.id));
  scheduleStep(4200, () => engine.stationAction("clerk_esp_3", "SKIP"));
  scheduleStep(5800, () => engine.receiveCustomerSms("cust_elena", "HERE"));
};

$("sc-dial").onclick = () => {
  clearAutoPlay();
  scene3d.setCameraPreset("hardware");
  engine.turnWallDial(1);
  scheduleStep(700, () => engine.turnWallDial(1));
  scheduleStep(1500, () => engine.pressWallDial());
  scheduleStep(2700, () => engine.fastForwardDialToEnding());
  scheduleStep(3800, () => {
    if (engine.dial.speed === 1) engine.holdWallDial60x();
  });
};

$("sc-reminders").onclick = () => {
  clearAutoPlay();
  selectedCustomerId = "cust_dave";
  engine.receiveCustomerSms("cust_dave", "STOP");
  scheduleStep(1400, () => {
    selectedCustomerId = "cust_marcus";
    engine.sendDueRemindersNow();
  });
};

$("sc-autoplay").onclick = () => {
  if (autoPlayTimers.length > 0) {
    clearAutoPlay();
    return;
  }
  engine.reset();
  $("sc-autoplay").textContent = "■ Stop Auto-Play";

  scheduleStep(300, () => {
    engine.turnWallDial(1);
  });
  scheduleStep(1100, () => {
    engine.pressWallDial();
  });
  scheduleStep(2100, () => {
    selectedCustomerId = "cust_sarah";
    const t1 = engine.createTicket("cust_sarah", { source: "kiosk", serviceId: "title-private-sale" });
    scheduleStep(1300, () => engine.startFormOnTablet(t1.id, "form_tablet_1"));
    scheduleStep(3200, () => engine.printFormsForTicket(t1.id, engine.currentNextMonthYm()));
    scheduleStep(4700, () => engine.stationAction("clerk_esp_1", "NEXT", t1.id));
    scheduleStep(8500, () => engine.stationAction("clerk_esp_1", "DONE"));
  });
  scheduleStep(3600, () => {
    selectedCustomerId = "cust_elena";
    const t2 = engine.createTicket("cust_elena", { source: "online", serviceId: "title" });
    scheduleStep(1500, () => engine.receiveCustomerSms("cust_elena", "HERE"));
    scheduleStep(3300, () => engine.stationAction("clerk_esp_2", "NEXT", t2.id));
    scheduleStep(4900, () => engine.stationAction("clerk_esp_2", "SKIP"));
    scheduleStep(6500, () => engine.receiveCustomerSms("cust_elena", "HERE"));
  });
  scheduleStep(8200, () => {
    selectedCustomerId = "cust_dave";
    engine.receiveCustomerSms("cust_dave", "STOP");
  });
  scheduleStep(9600, () => {
    selectedCustomerId = "cust_marcus";
    engine.sendDueRemindersNow();
  });
  scheduleStep(11200, () => {
    engine.runNightlyBackup();
    clearAutoPlay();
  });
};

$("sc-reset").onclick = () => {
  clearAutoPlay();
  engine.reset();
  selectedCustomerId = "cust_sarah";
  renderAll();
};

// Camera & Tabs
document.querySelectorAll(".pill[data-cam]").forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll(".pill[data-cam]").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    scene3d.setCameraPreset(btn.dataset.cam);
  };
});
$("toggle-labels").onchange = (e) => scene3d.setShowLabels(e.target.checked);
$("et-close").onclick = () => { $("equip-toast").hidden = true; };

document.querySelectorAll(".tab-btn[data-tab]").forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-pane").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    $(`tab-${btn.dataset.tab}`).classList.add("active");
  };
});

document.querySelectorAll(".arch-node[data-focus-eq]").forEach((btn) => {
  btn.onclick = () => scene3d.selectEquipment(btn.dataset.focusEq);
});

// Phone Quick Replies & Composer
document.querySelectorAll(".qchip[data-quick]").forEach((chip) => {
  chip.onclick = () => engine.receiveCustomerSms(selectedCustomerId, chip.dataset.quick);
});
$("btn-clear-stop").onclick = () => engine.clearStopForDemo(selectedCustomerId);

$("phone-composer").onsubmit = (e) => {
  e.preventDefault();
  const inp = $("phone-input");
  if (!inp.value.trim()) return;
  engine.receiveCustomerSms(selectedCustomerId, inp.value);
  inp.value = "";
};

// Form Modal
$("btn-open-live-form").onclick = () => {
  const tk = engine.tickets.find((t) => t.customerId === selectedCustomerId && !["done", "left"].includes(t.state));
  openFormModal({
    customerId: selectedCustomerId,
    ticketId: tk ? tk.id : null,
    source: "Form Tablet (/start)",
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

// Opening live state: Sarah at Form Tablet #1, Marcus served at Window 2, Elena booked online!
renderAll();
setTimeout(() => {
  const t1 = engine.createTicket("cust_sarah", { source: "kiosk", serviceId: "title-private-sale" });
  engine.startFormOnTablet(t1.id, "form_tablet_1");

  const t2 = engine.createTicket("cust_marcus", { source: "kiosk", serviceId: "renewal" });
  engine.stationAction("clerk_esp_2", "NEXT", t2.id);

  engine.createTicket("cust_elena", { source: "online", serviceId: "title" });
  selectedCustomerId = "cust_sarah";
  renderAll();
}, 250);
