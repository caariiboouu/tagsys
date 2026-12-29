/**
 * Broadway Tag Agency — Demonstration Site Controller
 * Connects the real AgencyEngine logic, Isometric Three.js Scene,
 * Customer Phone SMS UI, Clerk Ticket Queue, ESP32 Hardware Controls,
 * and Live Initiated Client Form Modal (./forms-app/index.html).
 */

import { AgencyEngine, EQUIPMENT_CATALOG, SNIPPETS } from "./agency-engine.js";
import { AgencyScene3D } from "./scene3d.js";

const engine = new AgencyEngine();

let selectedCustomerId = "cust_sarah";
let selectedTicketId = null;
let activeModalCaseId = null;
let autoPlayTimers = [];

// DOM refs
const $ = (id) => document.getElementById(id);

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
  const id = setTimeout(() => {
    fn();
  }, delayMs);
  autoPlayTimers.push(id);
}

function openFormModal({ customerId, caseId = null, source = "Client Device" }) {
  const cust = engine.getCustomer(customerId);
  activeModalCaseId = caseId;
  $("fm-title").textContent = cust
    ? `Initiated Client Forms (701-6 & 722-1) — ${cust.name}`
    : "Oklahoma Vehicle Title Forms (701-6 & 722-1)";
  $("fm-sub").textContent = cust
    ? `${cust.vehicle} • Initiated via ${source} • Zero-server client PDF generation`
    : "Live client-side Service Oklahoma form generator";

  const completeBtn = $("fm-complete-btn");
  const kase = caseId ? engine.cases.find((c) => c.id === caseId) : null;
  if (kase && kase.stage === "filling_forms") {
    completeBtn.hidden = false;
  } else {
    completeBtn.hidden = true;
  }

  // Load the REAL Oklahoma 701-6 & 722-1 form filler in the modal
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
    actionBtn.textContent = "Open Live Form on Tablet";
    actionBtn.onclick = () => {
      const activeFormCase = engine.cases.find((c) => c.assignedTablet === eqId && c.stage === "filling_forms");
      openFormModal({
        customerId: activeFormCase ? activeFormCase.customerId : selectedCustomerId,
        caseId: activeFormCase ? activeFormCase.id : null,
        source: eq.shortName,
      });
    };
  } else if (eqId === "kiosk_tablet") {
    actionBtn.hidden = false;
    actionBtn.textContent = "Simulate Walk-In Check-In";
    actionBtn.onclick = () => {
      const nextCust = pickIdleCustomer();
      selectedCustomerId = nextCust.id;
      engine.checkInCustomer(nextCust.id, { channel: "Kiosk Tablet" });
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

function pickIdleCustomer() {
  const activeIds = new Set(engine.getActiveQueueCases().map((c) => c.customerId));
  return engine.getCustomerList().find((c) => !activeIds.has(c.id)) || engine.getCustomer("cust_sarah");
}

function stageMeta(stage) {
  switch (stage) {
    case "checked_in": return { label: "Checked In", badge: "badge-blue", idx: 0 };
    case "filling_forms": return { label: "Filling 701-6/722-1", badge: "badge-green", idx: 1 };
    case "waiting": return { label: "Waiting in Lobby", badge: "badge-amber", idx: 2 };
    case "at_window": return { label: "At Counter", badge: "badge-purple", idx: 3 };
    case "done": return { label: "Completed", badge: "badge-green", idx: 4 };
    default: return { label: stage, badge: "", idx: 0 };
  }
}

function renderTelemetry() {
  const s = engine.twilioStats;
  const totalMsgs = s.inboundCount + s.outboundCount;
  $("stat-sms").textContent = `Twilio SMS: ${totalMsgs} ($${s.estimatedCostUsd.toFixed(3)})${s.blockedOptOutCount ? ` • ${s.blockedOptOutCount} STOP Blocked` : ""}`;
  $("stat-server").textContent = `Mini PC: 2.4 / 16 GB • Tailscale OK • Backup: ${engine.backupState.lastRun}`;
}

function renderCases() {
  const list = $("case-list");
  if (engine.cases.length === 0) {
    list.innerHTML = `<div class="empty-state">No customers in lobby yet. Click <strong>▶ Auto-Play Full Demo</strong> or <strong>1. Walk-In Title</strong> above.</div>`;
    return;
  }

  list.innerHTML = "";
  for (const kase of engine.cases) {
    const sm = stageMeta(kase.stage);
    const el = document.createElement("div");
    el.className = "case-item";

    const dots = [0, 1, 2, 3, 4]
      .map((i) => `<span class="step-dot ${i < sm.idx ? "done" : i === sm.idx ? "active" : ""}"></span>`)
      .join("");

    el.innerHTML = `
      <div class="case-top">
        <span class="case-code">${kase.ticketCode} • ${kase.customerName}</span>
        <span class="badge ${sm.badge}">${sm.label}${kase.assignedWindow ? ` (Win ${kase.assignedWindow})` : ""}</span>
      </div>
      <div class="case-meta">${kase.serviceType} • via ${kase.channel}</div>
      <div class="case-steps">${dots}</div>
      <div class="case-actions"></div>
    `;

    const actions = el.querySelector(".case-actions");

    const phoneBtn = document.createElement("button");
    phoneBtn.type = "button";
    phoneBtn.className = "btn btn-xs";
    phoneBtn.textContent = "View Phone";
    phoneBtn.onclick = () => {
      selectedCustomerId = kase.customerId;
      renderCustomerPhone();
      renderCustomerTabs();
    };
    actions.appendChild(phoneBtn);

    if (kase.stage === "checked_in" && kase.needsForms) {
      const formBtn = document.createElement("button");
      formBtn.type = "button";
      formBtn.className = "btn btn-xs btn-primary";
      formBtn.textContent = "Walk to Form Tablet";
      formBtn.onclick = () => engine.startFormSession(kase.id, "Lobby Form Tablet");
      actions.appendChild(formBtn);
    }

    if (kase.stage === "filling_forms" || kase.needsForms) {
      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "btn btn-xs";
      openBtn.textContent = "Open Client Form ↗";
      openBtn.onclick = () => openFormModal({
        customerId: kase.customerId,
        caseId: kase.id,
        source: kase.assignedTablet ? EQUIPMENT_CATALOG[kase.assignedTablet].shortName : "SMS Form Link",
      });
      actions.appendChild(openBtn);
    }

    if (kase.stage === "filling_forms") {
      const readyBtn = document.createElement("button");
      readyBtn.type = "button";
      readyBtn.className = "btn btn-xs btn-primary";
      readyBtn.textContent = "Finish Forms";
      readyBtn.onclick = () => engine.completeFormSession(kase.id);
      actions.appendChild(readyBtn);
    }

    list.appendChild(el);
  }
}

function renderEsp32Controls() {
  // Rotary Dial OLED
  const waiting = engine.getWaitingCases();
  const sel = waiting[engine.dial.selectedIndex] || waiting[0];
  $("dial-target").textContent = sel ? `${sel.ticketCode} • ${sel.customerName.split(" ")[0]}` : "Queue Empty";
  $("dial-mode").textContent = sel
    ? "Press: Dispatch to Next Open Window"
    : `Rush Mode: ${engine.dial.rushMode ? "ON" : "OFF"} (Press to toggle)`;

  // Clerk 1-3 ESP32 Modules
  const container = $("clerk-esp-list");
  container.innerHTML = "";
  for (const clerk of engine.clerks) {
    const activeCase = clerk.activeCaseId ? engine.cases.find((c) => c.id === clerk.activeCaseId) : null;
    const card = document.createElement("div");
    card.className = "clerk-esp-card";
    card.innerHTML = `
      <div class="clerk-esp-top">
        <strong>Window ${clerk.windowNum} — ${clerk.name}</strong>
        <span class="badge ${activeCase ? "badge-green" : "badge-blue"}">${activeCase ? "Serving" : "Ready"}</span>
      </div>
      <div class="clerk-oled">${activeCase ? `SERVING ${activeCase.ticketCode} (${activeCase.customerName.split(" ")[0]})` : `IDLE • ${waiting.length} WAITING`}</div>
      <div class="clerk-keys">
        <button type="button" class="esp-key esp-key-next">NEXT</button>
        <button type="button" class="esp-key esp-key-recall">RECALL</button>
        <button type="button" class="esp-key esp-key-done">DONE</button>
      </div>
    `;
    const [bNext, bRecall, bDone] = card.querySelectorAll(".esp-key");
    bNext.onclick = () => engine.clerkEspPress(clerk.id, "NEXT");
    bRecall.onclick = () => engine.clerkEspPress(clerk.id, "RECALL");
    bDone.onclick = () => engine.clerkEspPress(clerk.id, "DONE");
    container.appendChild(card);
  }
}

function renderCustomerTabs() {
  const wrap = $("customer-tabs");
  wrap.innerHTML = "";
  for (const cust of engine.getCustomerList()) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `cust-tab ${cust.id === selectedCustomerId ? "active" : ""}`;
    const statusText = cust.optedOut
      ? "STOP Opted Out"
      : `${cust.messages.length} SMS • ${cust.renewalOptIn ? "RENEW ON" : "No Renew"}`;
    btn.innerHTML = `<strong>${cust.name}</strong><span>${statusText}</span>`;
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

  const renewMonth = engine.monthNames[cust.renewalMonth];
  const badge = $("phone-renewal-badge");
  if (cust.optedOut) {
    badge.className = "badge badge-red";
    badge.textContent = "STOP Opted Out";
  } else if (cust.renewalOptIn) {
    badge.className = "badge badge-green";
    badge.textContent = `RENEW: ${renewMonth}`;
  } else {
    badge.className = "badge";
    badge.textContent = "Not Enrolled";
  }

  const activeCase = engine.cases.find((c) => c.customerId === cust.id && c.stage !== "done");
  $("phone-meta-bar").innerHTML = `
    <span><strong>${cust.name}</strong> • ${cust.vehicle}</span>
    <span>${activeCase ? activeCase.ticketCode : cust.phone}</span>
  `;

  const box = $("phone-messages");
  if (cust.messages.length === 0) {
    box.innerHTML = `<div class="empty-state">No texts yet for ${cust.name}. Tap a quick reply below (e.g. <strong>CHECKIN</strong> or <strong>RENEW</strong>) or launch a Demo Case.</div>`;
    return;
  }

  box.innerHTML = "";
  for (const m of cust.messages) {
    const b = document.createElement("div");
    b.className = `sms-bubble ${m.direction === "outbound" ? "sms-outbound" : "sms-inbound"}`;
    b.innerHTML = `
      <div>${escapeHtml(m.body)}</div>
      <div class="sms-meta">
        <span>${m.sourceLabel || (m.direction === "inbound" ? "Customer" : "Twilio")}</span>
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
        caseId: activeCase ? activeCase.id : null,
        source: "Customer Phone SMS Link",
      });
      b.appendChild(cta);
    }
    box.appendChild(b);
  }
  box.scrollTop = box.scrollHeight;
}

function renderTickets() {
  const openTickets = engine.tickets.filter((t) => t.status !== "resolved");
  $("ticket-count").textContent = String(openTickets.length);

  const list = $("ticket-list");
  if (engine.tickets.length === 0) {
    list.innerHTML = `<div class="empty-state">Queue empty.</div>`;
    $("ticket-detail").innerHTML = `<div class="empty-state">No SMS support tickets yet. Send a customer question from the phone on the right (or click <strong>2. SMS Check-In + Clerk Ticket</strong>) to test the shared 2–5 clerk inbox.</div>`;
    return;
  }

  if (!selectedTicketId || !engine.tickets.some((t) => t.id === selectedTicketId)) {
    selectedTicketId = engine.tickets[0].id;
  }

  list.innerHTML = "";
  for (const t of engine.tickets) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = `ticket-row ${t.id === selectedTicketId ? "active" : ""}`;
    const bClass =
      t.status === "new" ? "badge-amber"
      : t.status === "resolved" ? "badge-green"
      : "badge-blue";
    row.innerHTML = `
      <div class="ticket-row-top">
        <span>${t.id} • ${t.customerName.split(" ")[0]}</span>
        <span class="badge ${bClass}">${t.status.toUpperCase()}</span>
      </div>
      <div class="ticket-row-sub">${escapeHtml(t.subject)}</div>
    `;
    row.onclick = () => {
      selectedTicketId = t.id;
      selectedCustomerId = t.customerId;
      renderAll();
    };
    list.appendChild(row);
  }

  const ticket = engine.tickets.find((t) => t.id === selectedTicketId);
  if (!ticket) return;

  const clerkId = $("active-clerk-select").value;
  const cust = engine.getCustomer(ticket.customerId);
  const assignedClerk = engine.clerks.find((c) => c.id === ticket.assignedClerkId);

  const detail = $("ticket-detail");
  detail.innerHTML = `
    <div class="card-head" style="margin-bottom:4px;">
      <div>
        <strong>${ticket.id} — ${ticket.customerName}</strong>
        <span style="color:#64748b;font-size:11.5px;"> (${ticket.phone}) • ${assignedClerk ? `Claimed by ${assignedClerk.name}` : "Unassigned"}</span>
      </div>
      <div style="display:flex;gap:6px;">
        <button type="button" class="btn btn-xs" id="tk-claim">Claim</button>
        <button type="button" class="btn btn-xs btn-primary" id="tk-resolve">${ticket.status === "resolved" ? "Resolved ✓" : "Resolve"}</button>
      </div>
    </div>
    <div style="font-size:12px;color:#334155;background:#f8fafc;padding:7px 9px;border-radius:7px;border:1px solid #e2e8f0;">
      <strong>Latest customer SMS:</strong> ${escapeHtml((cust.messages.filter((m) => m.direction === "inbound").slice(-1)[0] || {}).body || ticket.subject)}
    </div>
    <div>
      <div style="font-size:11px;font-weight:700;color:#64748b;margin-bottom:4px;">1-Click Clerk Snippets:</div>
      <div class="ticket-snippets" id="tk-snippets"></div>
    </div>
    <form class="ticket-reply-form" id="tk-reply-form">
      <input type="text" id="tk-reply-input" placeholder="Type clerk reply to send via (405) 341-1400...">
      <button type="submit" class="btn btn-xs btn-primary">Send SMS</button>
    </form>
  `;

  detail.querySelector("#tk-claim").onclick = () => engine.assignTicket(ticket.id, $("active-clerk-select").value);
  detail.querySelector("#tk-resolve").onclick = () => engine.resolveTicket(ticket.id);

  const snipWrap = detail.querySelector("#tk-snippets");
  for (const [key, snip] of Object.entries(SNIPPETS)) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-xs";
    b.textContent = `${key} (${snip.label})`;
    b.onclick = () => {
      engine.replyToTicket(ticket.id, $("active-clerk-select").value, snip.body, {
        snippetKey: key,
        attachesForm: snip.attachesForm,
      });
    };
    snipWrap.appendChild(b);
  }

  detail.querySelector("#tk-reply-form").onsubmit = (e) => {
    e.preventDefault();
    const inp = detail.querySelector("#tk-reply-input");
    if (!inp.value.trim()) return;
    engine.replyToTicket(ticket.id, $("active-clerk-select").value, inp.value);
    inp.value = "";
  };
}

function renderEventLog() {
  $("log-count").textContent = String(engine.events.length);
  const wrap = $("event-log");
  if (engine.events.length === 0) {
    wrap.innerHTML = `<div class="empty-state">Engine events, MQTT hardware triggers, and Twilio webhook calls will stream here live.</div>`;
    return;
  }
  wrap.innerHTML = engine.events
    .slice(0, 35)
    .map(
      (ev) => `
      <div class="log-row cat-${ev.category}">
        <div class="log-top">
          <span>${escapeHtml(ev.title)}</span>
          <span style="color:#64748b;font-weight:500;">${ev.ts}</span>
        </div>
        <div style="color:#334155;">${escapeHtml(ev.detail)}</div>
        ${ev.rule ? `<span class="log-rule">${escapeHtml(ev.rule)}</span>` : ""}
      </div>`
    )
    .join("");
}

function renderEquipmentGrid() {
  const grid = $("equip-grid");
  if (grid.childElementCount > 0) return;
  for (const eq of Object.values(EQUIPMENT_CATALOG)) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "equip-mini";
    card.innerHTML = `<strong>${eq.shortName}</strong><span>${eq.category} • ${eq.cost}</span>`;
    card.onclick = () => {
      scene3d.selectEquipment(eq.id);
    };
    grid.appendChild(card);
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderAll() {
  renderTelemetry();
  renderCases();
  renderEsp32Controls();
  renderCustomerTabs();
  renderCustomerPhone();
  renderTickets();
  renderEventLog();
  renderEquipmentGrid();
}

// Subscribe UI to real engine updates
engine.subscribe(() => renderAll());

// Bind Scenario Buttons
$("sc-walkin").onclick = () => {
  clearAutoPlay();
  selectedCustomerId = "cust_sarah";
  const kase = engine.checkInCustomer("cust_sarah", {
    channel: "Kiosk Tablet",
    serviceType: "Title Transfer (701-6 + 722-1)",
    needsForms: true,
  });
  scheduleStep(1300, () => {
    engine.startFormSession(kase.id, "Form Tablet #1");
  });
  scheduleStep(3400, () => {
    engine.completeFormSession(kase.id);
  });
  scheduleStep(4800, () => {
    engine.clerkEspPress("clerk_esp_1", "NEXT", kase.id);
  });
};

$("sc-sms-ticket").onclick = () => {
  clearAutoPlay();
  selectedCustomerId = "cust_elena";
  engine.receiveInboundSms("cust_elena", "CHECKIN");
  scheduleStep(1400, () => {
    engine.receiveInboundSms("cust_elena", "My spouse is also on the out-of-state title — do they need to sign?");
  });
  scheduleStep(3200, () => {
    const tk = engine.tickets.find((t) => t.customerId === "cust_elena" && t.status !== "resolved");
    if (tk) {
      engine.replyToTicket(tk.id, "clerk_esp_2", SNIPPETS["/title-docs"].body, {
        snippetKey: "/title-docs",
      });
    }
  });
};

$("sc-renewal").onclick = () => {
  clearAutoPlay();
  selectedCustomerId = "cust_marcus";
  // Fire February batch (Month index 1 — Sarah, Marcus, and Dave are due; Dave skipped if STOPped!)
  engine.runRenewalReminderBatch(1);
  scheduleStep(1800, () => {
    engine.receiveInboundSms("cust_marcus", "Thanks! Can I stop by Saturday morning for my F-150 tag?");
  });
};

$("sc-stop").onclick = () => {
  clearAutoPlay();
  selectedCustomerId = "cust_dave";
  engine.receiveInboundSms("cust_dave", "STOP");
  scheduleStep(1500, () => {
    // Prove Twilio Advanced Opt-Out blocks renewal batch from texting Dave
    engine.runRenewalReminderBatch(1);
  });
};

$("sc-autoplay").onclick = () => {
  if (autoPlayTimers.length > 0) {
    clearAutoPlay();
    return;
  }
  engine.reset();
  $("sc-autoplay").textContent = "■ Stop Auto-Play";

  // 1. Dave opts out first to demonstrate compliance
  scheduleStep(400, () => {
    selectedCustomerId = "cust_dave";
    engine.receiveInboundSms("cust_dave", "STOP");
  });
  // 2. Monthly renewal cron runs (Sarah & Marcus get reminders; Dave is blocked/skipped!)
  scheduleStep(2100, () => {
    selectedCustomerId = "cust_marcus";
    engine.runRenewalReminderBatch(1);
  });
  // 3. Sarah walks in to Kiosk Tablet for Title Transfer
  scheduleStep(3800, () => {
    selectedCustomerId = "cust_sarah";
    const c1 = engine.checkInCustomer("cust_sarah", { channel: "Kiosk Tablet", needsForms: true });
    scheduleStep(1600, () => engine.startFormSession(c1.id, "Form Tablet #1"));
    scheduleStep(4000, () => engine.completeFormSession(c1.id));
    scheduleStep(5600, () => engine.clerkEspPress("clerk_esp_1", "NEXT", c1.id));
    scheduleStep(9500, () => engine.clerkEspPress("clerk_esp_1", "DONE"));
  });
  // 4. Elena checks in remotely via SMS + asks a clerk question
  scheduleStep(5200, () => {
    selectedCustomerId = "cust_elena";
    engine.receiveInboundSms("cust_elena", "CHECKIN");
  });
  scheduleStep(7200, () => {
    engine.receiveInboundSms("cust_elena", "Do I need an odometer reading for my out-of-state title?");
  });
  // 5. Manager turns ESP32 Dial & dispatches Elena to Window 2
  scheduleStep(9200, () => {
    engine.rotateEsp32Dial(1);
  });
  scheduleStep(10600, () => {
    engine.pressEsp32Dial();
  });
  // 6. Nightly encrypted backup pulse
  scheduleStep(12400, () => {
    engine.runNightlyBackup();
    clearAutoPlay();
  });
};

$("sc-reset").onclick = () => {
  clearAutoPlay();
  engine.reset();
  selectedCustomerId = "cust_sarah";
  selectedTicketId = null;
  renderAll();
};

$("btn-backup").onclick = () => engine.runNightlyBackup();

$("btn-spawn-walkin").onclick = () => {
  const c = pickIdleCustomer();
  selectedCustomerId = c.id;
  engine.checkInCustomer(c.id, { channel: "Kiosk Tablet" });
};

// ESP32 Dial buttons
$("dial-left").onclick = () => engine.rotateEsp32Dial(-1);
$("dial-right").onclick = () => engine.rotateEsp32Dial(1);
$("dial-press").onclick = () => engine.pressEsp32Dial();

// Camera preset pills
document.querySelectorAll(".pill[data-cam]").forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll(".pill[data-cam]").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    scene3d.setCameraPreset(btn.dataset.cam);
  };
});

$("toggle-labels").onchange = (e) => scene3d.setShowLabels(e.target.checked);
$("et-close").onclick = () => { $("equip-toast").hidden = true; };

// Lower tabs
document.querySelectorAll(".tab-btn[data-tab]").forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-pane").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    $(`tab-${btn.dataset.tab}`).classList.add("active");
  };
});

// Architecture diagram node click focuses 3D equipment
document.querySelectorAll(".arch-node[data-focus-eq]").forEach((btn) => {
  btn.onclick = () => scene3d.selectEquipment(btn.dataset.focusEq);
});

// Customer Phone quick replies + composer
document.querySelectorAll(".qchip[data-quick]").forEach((chip) => {
  chip.onclick = () => engine.receiveInboundSms(selectedCustomerId, chip.dataset.quick);
});

$("phone-composer").onsubmit = (e) => {
  e.preventDefault();
  const inp = $("phone-input");
  if (!inp.value.trim()) return;
  engine.receiveInboundSms(selectedCustomerId, inp.value);
  inp.value = "";
};

// Live Form Modal
$("btn-open-live-form").onclick = () => {
  const activeCase = engine.cases.find((c) => c.customerId === selectedCustomerId && c.stage !== "done");
  openFormModal({
    customerId: selectedCustomerId,
    caseId: activeCase ? activeCase.id : null,
    source: "Live Demo Preview",
  });
};
$("fm-close").onclick = closeFormModal;
$("form-modal").onclick = (e) => {
  if (e.target === $("form-modal")) closeFormModal();
};
$("fm-complete-btn").onclick = () => {
  if (activeModalCaseId) engine.completeFormSession(activeModalCaseId);
  closeFormModal();
};

// Initial render + seed a rich live opening state (Sarah at Form Tablet #1, Marcus at Window 2, Elena with open SMS ticket)
renderAll();
setTimeout(() => {
  const c1 = engine.checkInCustomer("cust_sarah", {
    channel: "Kiosk Tablet",
    serviceType: "Title Transfer (701-6 + 722-1)",
    needsForms: true,
  });
  engine.startFormSession(c1.id, "Form Tablet #1");

  const c2 = engine.checkInCustomer("cust_marcus", {
    channel: "Kiosk Tablet",
    serviceType: "Annual Tag Renewal",
    needsForms: false,
  });
  engine.clerkEspPress("clerk_esp_2", "NEXT", c2.id);

  engine.receiveInboundSms("cust_elena", "Hi! My spouse is on our out-of-state title too — do we both need to come in?");
  selectedCustomerId = "cust_sarah";
  renderAll();
}, 250);
