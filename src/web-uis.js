/**
 * Broadway Tag Agency — Full Web Agent UI (/station) & Full Admin Panel (/admin/*)
 *
 * Faithful browser-based implementation of ../tags-src/views/station.eta and
 * ../tags-src/views/admin-*.eta — proving that ESP32 clerk pads and the wall dial
 * are 100% OPTIONAL. Every action runs live against the shared AgencyEngine.
 */

import {
  SERVICES,
  WAIT_MAX,
  WAIT_STEP,
  WORD_PLACEHOLDERS,
  WORD_TITLES,
  remainingText,
  signLines,
} from "./agency-engine.js?v=11";

function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function waitStepOptions(selectedMin) {
  const opts = [];
  for (let m = 0; m <= WAIT_MAX; m += WAIT_STEP) {
    opts.push(`<option value="${m}" ${Number(selectedMin) === m ? "selected" : ""}>${m} minutes</option>`);
  }
  return opts.join("");
}

// ============================================================================
// 1. AGENT WEB UI (/station) — Full Browser Alternative to ESP32 Clerk Pads + Dial
// ============================================================================
export function renderAgentWebUi(container, engine, uiState, callbacks = {}) {
  if (!container) return;

  const st = engine.stations.find((s) => s.id === uiState.stationId) || engine.stations[0];
  uiState.stationId = st.id;

  const current = st.activeTicketId
    ? engine.tickets.find((t) => t.id === st.activeTicketId && t.state === "called")
    : null;
  if (!current) uiState.confirmSkipTicketId = null;

  const line = engine.getLineTickets();
  const waitingCount = engine.getWaitingTickets().length;
  const missed = engine.tickets.filter((t) => t.state === "missed");
  const calledAll = engine.tickets.filter((t) => t.state === "called");
  const pub = engine.getPublicWait();
  const [sign1, sign2] = signLines(pub);
  const postedMin = engine.dial.postedMinutes;
  const selectedWait = uiState.quickWaitMin !== null ? uiState.quickWaitMin : (postedMin !== null ? postedMin : engine.getCalculatedEstimateMinutes());

  const stationTabs = engine.stations.map((s) => {
    const busy = s.activeTicketId && engine.tickets.find((t) => t.id === s.activeTicketId && t.state === "called");
    const statusDot = s.paused ? "Paused" : busy ? `Serving #${busy.number}` : "Ready";
    return `
      <button type="button" class="webui-st-tab ${s.id === st.id ? "active" : ""} ${s.paused ? "is-paused" : ""}" data-pick-station="${s.id}">
        <strong>${esc(s.name)} — ${esc(s.clerkName)}</strong>
        <span>${esc(statusDot)}</span>
      </button>
    `;
  }).join("");

  const tvServingText = !engine.agencyOpen
    ? "Agency Closed"
    : calledAll.length > 0
      ? calledAll.slice(0, 2).map((t) => `${engine.getScreenName(t)} — Please come to the counter`).join("  •  ")
      : "Counter open — Check in at stand";

  const skipBlock = uiState.confirmSkipTicketId === current?.id && current
    ? `
      <button type="button" class="btn btn-danger webui-ctrl-btn" data-ag-skip-confirm="1">Press again to skip ${esc(engine.getScreenName(current))}</button>
      <button type="button" class="btn webui-ctrl-btn" data-ag-skip-cancel="1">Do not skip</button>
    `
    : `<button type="button" class="btn webui-ctrl-btn webui-btn-amber" data-ag-skip="1" ${current ? "" : "disabled"}>Skip</button>`;

  const lineRowsHtml = line.length === 0
    ? `<div class="empty-state">Nobody is waiting in the lobby line.</div>`
    : `
      <div class="webui-table-wrap">
        <table class="webui-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Customer</th>
              <th>Service</th>
              <th>Vehicles</th>
              <th>Forms</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${line.map((t) => `
              <tr>
                <td data-label="#"><strong>#${t.number}</strong></td>
                <td data-label="Customer">
                  <strong>${esc(engine.getScreenName(t))}</strong>
                  ${t.priority > 0 ? `<span class="badge badge-amber" style="margin-left:4px;">Priority</span>` : ""}
                </td>
                <td data-label="Service">${esc(t.serviceName)}</td>
                <td data-label="Vehicles">${t.vehicles}</td>
                <td data-label="Forms"><span class="badge ${t.forms === "printed" ? "badge-green" : t.forms === "in progress" ? "badge-blue" : ""}">${esc(t.forms)}</span></td>
                <td data-label="Status">
                  <span class="badge ${t.state === "waiting" ? "badge-green" : "badge-blue"}">
                    ${t.state === "waiting" ? "Waiting in lobby" : "Booked online (not here yet)"}
                  </span>
                </td>
                <td data-label="Action">
                  ${t.state === "waiting"
                    ? `<button type="button" class="btn btn-xs btn-primary" data-ag-call-one="${t.id}" ${st.paused ? "disabled" : ""}>Call this one</button>`
                    : `<button type="button" class="btn btn-xs" data-ag-checkin="${t.id}">Check in (arrived)</button>`}
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;

  const missedHtml = missed.length === 0 ? "" : `
    <div class="webui-card webui-missed-card">
      <div class="webui-card-head">
        <h3>Missed customers (${missed.length})</h3>
        <span class="badge badge-red">30-min front-of-line grace</span>
      </div>
      <div class="webui-missed-list">
        ${missed.map((t) => `
          <div class="webui-missed-row">
            <div>
              <strong>#${t.number} ${esc(engine.getScreenName(t))}</strong>
              <span class="muted-small"> • ${esc(t.serviceName)}</span>
            </div>
            <button type="button" class="btn btn-xs btn-primary" data-ag-return="${t.id}">Back in line (Priority #1)</button>
          </div>
        `).join("")}
      </div>
    </div>
  `;

  container.innerHTML = `
    <div class="webui-page">
      <!-- Intro Banner -->
      <section class="webui-banner webui-banner-blue">
        <div>
          <span class="zone-tag zone-tag-blue">AGENT WEB UI • /station</span>
          <h2>Browser queue manager — works on any desk computer or tablet (no ESP32 hardware required)</h2>
          <p>Clerks open <code>/station</code> in a browser tab alongside Service Oklahoma. One click calls the next customer to the counter, chimes the lobby TV, and updates wait times—using the exact same live engine as the optional hardware pads and wall dial.</p>
        </div>
        <div class="webui-banner-actions">
          <button type="button" class="btn btn-sm" data-ag-spawn="kiosk">+ Add walk-in</button>
          <button type="button" class="btn btn-sm" data-ag-spawn="online">+ Add online join</button>
          <button type="button" class="btn btn-sm btn-primary" data-goto-admin="wait">Open Full Admin Panel →</button>
        </div>
      </section>

      <!-- Station Picker -->
      <div class="webui-st-tabs" role="tablist" aria-label="Pick clerk desk">${stationTabs}</div>

      <!-- Main Split: Current Customer + Controls (Left) & Live TV + Web Wait Control (Right) -->
      <div class="webui-agent-grid">
        <div class="webui-card">
          <div class="webui-card-head">
            <div>
              <span class="muted-small" style="font-weight:700;text-transform:uppercase;">Active Desk</span>
              <h3 style="font-size:18px;margin-top:2px;">${esc(st.name)} — ${esc(st.clerkName)}</h3>
            </div>
            <span class="badge ${st.paused ? "badge-amber" : current ? "badge-green" : "badge-blue"}">
              ${st.paused ? "PAUSED" : current ? `Serving #${current.number}` : "Ready for next"}
            </span>
          </div>

          ${uiState.flashMsg ? `<div class="webui-notice">${esc(uiState.flashMsg)}</div>` : ""}

          <div class="webui-current-box ${current ? "has-cust" : ""}">
            <div class="webui-current-label">CURRENTLY CALLED TO COUNTER</div>
            ${current ? `
              <div class="webui-current-name">${esc(engine.getScreenName(current))}</div>
              <div class="webui-current-meta">
                Ticket <strong>#${current.number}</strong> • ${esc(current.serviceName)} •
                ${current.vehicles} ${current.vehicles === 1 ? "vehicle" : "vehicles"} •
                Forms: <strong>${esc(current.forms)}</strong>
                ${current.calledAtText ? ` • Called at ${esc(current.calledAtText)}` : ""}
              </div>
              <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm btn-primary" data-ag-done="1">✓ Complete visit</button>
                ${current.needsForms ? `<button type="button" class="btn btn-sm" data-ag-open-form="${current.id}">Open 701-6 / 722-1 forms ↗</button>` : ""}
              </div>
            ` : `
              <div class="webui-current-empty">No customer is called at this desk.</div>
              <div class="webui-current-meta">${waitingCount} ${waitingCount === 1 ? "customer" : "customers"} waiting in the lobby.</div>
            `}
          </div>

          <div class="webui-ctrl-row">
            <button type="button" class="btn webui-ctrl-btn webui-btn-green" data-ag-next="1" ${st.paused ? "disabled" : ""}>Next customer</button>
            <button type="button" class="btn webui-ctrl-btn webui-btn-blue" data-ag-recall="1" ${current ? "" : "disabled"}>Recall</button>
            ${skipBlock}
            <button type="button" class="btn webui-ctrl-btn" data-ag-pause="1">${st.paused ? "Open this desk" : "Pause desk"}</button>
          </div>
        </div>

        <!-- Right: Live Lobby TV + Browser Wait-Time Alternative to the Wall Dial -->
        <div class="webui-right-stack">
          <div class="webui-card">
            <div class="webui-card-head">
              <h3>Live Lobby TV Preview (/board)</h3>
              <span class="badge ${engine.agencyOpen ? "badge-green" : "badge-red"}">${engine.agencyOpen ? "OPEN" : "CLOSED"}</span>
            </div>
            <div class="ov-tv-preview">
              <div class="ov-tv-bar">
                <span>${esc(engine.agencyName.toUpperCase())} — LOBBY TV</span>
                <span>Wait: ${esc(pub ? pub.text : "Closed")}</span>
              </div>
              <div class="ov-tv-body">
                <div>
                  <div class="ov-tv-label">NOW SERVING</div>
                  <div class="ov-tv-serving">${esc(tvServingText)}</div>
                </div>
                <div>
                  <div class="ov-tv-label">WAITING IN LOBBY</div>
                  <div class="ov-tv-waiting">${waitingCount} ${waitingCount === 1 ? "customer" : "customers"} waiting</div>
                </div>
              </div>
            </div>
          </div>

          <div class="webui-card">
            <div class="webui-card-head">
              <div>
                <h3>Web Wait-Time Control (No Wall Dial Needed)</h3>
                <span class="muted-small">Updates Lobby TV, Front Window Sign &amp; website together.</span>
              </div>
              <div class="led-sign-mini" style="min-width:110px;padding:4px 8px;">
                <div class="led-line1" style="font-size:10px;">${esc(sign1)}</div>
                <div class="led-line2" style="font-size:12px;">${esc(sign2 || "—")}</div>
              </div>
            </div>
            <div class="webui-wait-inline">
              <select data-ag-wait-sel aria-label="Wait minutes">${waitStepOptions(selectedWait)}</select>
              <button type="button" class="btn btn-sm btn-primary" data-ag-wait-post="1">Post wait</button>
              <button type="button" class="btn btn-sm" data-ag-wait-confirm="1" ${postedMin === null ? "disabled" : ""}>Confirm ${postedMin !== null ? `${postedMin}m` : ""}</button>
              <button type="button" class="btn btn-sm" data-ag-wait-clear="1" ${postedMin === null ? "disabled" : ""}>Auto estimate</button>
            </div>
            <div class="muted-small" style="margin-top:6px;">
              Public now: <strong>${esc(pub ? `${pub.text} (${pub.source})` : "Closed")}</strong> •
              Calculated line estimate: <strong>${engine.getCalculatedEstimateMinutes()} min</strong>
              ${postedMin !== null ? ` • Freshness: ${esc(remainingText(engine.getDialRemainingMinutes()))}` : ""}
            </div>
          </div>
        </div>
      </div>

      <!-- The Line Table -->
      <div class="webui-card">
        <div class="webui-card-head">
          <h3>The line: ${waitingCount} waiting${line.length > waitingCount ? ` (${line.length - waitingCount} booked online)` : ""}</h3>
          <span class="muted-small">Click <strong>Call this one</strong> to call any waiting customer out of order.</span>
        </div>
        ${lineRowsHtml}
      </div>

      ${missedHtml}
    </div>
  `;

  // Bindings
  container.querySelectorAll("[data-pick-station]").forEach((btn) => {
    btn.onclick = () => {
      uiState.stationId = btn.dataset.pickStation;
      uiState.confirmSkipTicketId = null;
      uiState.flashMsg = "";
      renderAgentWebUi(container, engine, uiState, callbacks);
    };
  });
  container.querySelector("[data-ag-next]")?.addEventListener("click", () => {
    uiState.confirmSkipTicketId = null;
    const tk = engine.stationAction(st.id, "NEXT");
    uiState.flashMsg = tk ? `Called ${engine.getScreenName(tk)} (#${tk.number}) to the counter.` : "Nobody is waiting in the lobby.";
    renderAgentWebUi(container, engine, uiState, callbacks);
  });
  container.querySelector("[data-ag-recall]")?.addEventListener("click", () => {
    const tk = engine.stationAction(st.id, "RECALL");
    if (tk) uiState.flashMsg = `Re-chimed Lobby TV for ${engine.getScreenName(tk)}.`;
    renderAgentWebUi(container, engine, uiState, callbacks);
  });
  container.querySelector("[data-ag-skip]")?.addEventListener("click", () => {
    if (current) {
      uiState.confirmSkipTicketId = current.id;
      renderAgentWebUi(container, engine, uiState, callbacks);
    }
  });
  container.querySelector("[data-ag-skip-cancel]")?.addEventListener("click", () => {
    uiState.confirmSkipTicketId = null;
    renderAgentWebUi(container, engine, uiState, callbacks);
  });
  container.querySelector("[data-ag-skip-confirm]")?.addEventListener("click", () => {
    uiState.confirmSkipTicketId = null;
    const tk = engine.stationAction(st.id, "SKIP");
    if (tk) uiState.flashMsg = `Marked ${engine.getScreenName(tk)} as missed (30-min front-of-line grace started).`;
    renderAgentWebUi(container, engine, uiState, callbacks);
  });
  container.querySelector("[data-ag-pause]")?.addEventListener("click", () => {
    uiState.confirmSkipTicketId = null;
    engine.stationAction(st.id, "PAUSE");
    uiState.flashMsg = st.paused ? `${st.name} paused — wait estimate adjusted.` : `${st.name} is now open.`;
    renderAgentWebUi(container, engine, uiState, callbacks);
  });
  container.querySelector("[data-ag-done]")?.addEventListener("click", () => {
    uiState.confirmSkipTicketId = null;
    const tk = engine.stationAction(st.id, "DONE");
    if (tk) uiState.flashMsg = `Completed visit for ${engine.getScreenName(tk)} (#${tk.number}).`;
    renderAgentWebUi(container, engine, uiState, callbacks);
  });
  container.querySelectorAll("[data-ag-call-one]").forEach((btn) => {
    btn.onclick = () => {
      uiState.confirmSkipTicketId = null;
      const tk = engine.stationAction(st.id, "NEXT", btn.dataset.agCallOne);
      if (tk) uiState.flashMsg = `Called ${engine.getScreenName(tk)} (#${tk.number}) to the counter.`;
      renderAgentWebUi(container, engine, uiState, callbacks);
    };
  });
  container.querySelectorAll("[data-ag-checkin]").forEach((btn) => {
    btn.onclick = () => {
      const tk = engine.stationCheckInBooked(btn.dataset.agCheckin);
      if (tk) uiState.flashMsg = `Checked in ${engine.getScreenName(tk)} (#${tk.number}) into the lobby line.`;
    };
  });
  container.querySelectorAll("[data-ag-return]").forEach((btn) => {
    btn.onclick = () => {
      const tk = engine.stationReturnMissed(st.id, btn.dataset.agReturn);
      if (tk) uiState.flashMsg = `Returned ${engine.getScreenName(tk)} to the front of the line.`;
    };
  });
  container.querySelector("[data-ag-open-form]")?.addEventListener("click", (e) => {
    const tk = engine.tickets.find((t) => t.id === e.currentTarget.dataset.agOpenForm);
    if (tk) callbacks.onOpenForm?.(tk);
  });
  container.querySelectorAll("[data-ag-spawn]").forEach((btn) => {
    btn.onclick = () => callbacks.onSpawn?.(btn.dataset.agSpawn);
  });
  container.querySelector("[data-goto-admin]")?.addEventListener("click", (e) => {
    callbacks.onGoAdmin?.(e.currentTarget.dataset.gotoAdmin);
  });

  const waitSel = container.querySelector("[data-ag-wait-sel]");
  if (waitSel) {
    waitSel.onchange = () => { uiState.quickWaitMin = Number(waitSel.value); };
  }
  container.querySelector("[data-ag-wait-post]")?.addEventListener("click", () => {
    const mins = waitSel ? Number(waitSel.value) : 15;
    uiState.quickWaitMin = mins;
    engine.adminPostWait(mins, `${st.name} browser (/station)`);
    uiState.flashMsg = `Posted ${mins} minutes wait to TV, window sign, and website.`;
  });
  container.querySelector("[data-ag-wait-confirm]")?.addEventListener("click", () => {
    engine.adminConfirmWait(`${st.name} browser (/station)`);
    uiState.flashMsg = `Confirmed posted wait — 2-hour freshness timer reset.`;
  });
  container.querySelector("[data-ag-wait-clear]")?.addEventListener("click", () => {
    uiState.quickWaitMin = null;
    engine.clearPostedWait(`${st.name} browser (/station)`);
    uiState.flashMsg = `Cleared posted wait — now showing automatic line estimate.`;
  });
}

// ============================================================================
// 2. FULL ADMIN PANEL (/admin/*) — Complete Management Interface
// ============================================================================
const ADMIN_TABS = [
  { id: "wait", label: "Wait time", route: "/admin/wait" },
  { id: "line", label: "Line", route: "/admin/line" },
  { id: "texts", label: "Texts", route: "/admin/texts" },
  { id: "hours", label: "Hours", route: "/admin/hours" },
  { id: "forms", label: "Forms & Print", route: "/admin/forms" },
  { id: "devices", label: "Devices", route: "/admin/devices" },
  { id: "report", label: "Report", route: "/admin/report" },
];

export function renderAdminWebUi(container, engine, uiState, callbacks = {}) {
  if (!container) return;

  const activeTab = ADMIN_TABS.some((t) => t.id === uiState.tab) ? uiState.tab : "wait";
  uiState.tab = activeTab;

  const navHtml = ADMIN_TABS.map((t) => `
    <button type="button" class="admin-tab-btn ${t.id === activeTab ? "active" : ""}" data-admtab="${t.id}">
      <span>${t.label}</span>
      <small>${t.route}</small>
    </button>
  `).join("");

  let bodyHtml = "";

  if (activeTab === "wait") {
    const pub = engine.getPublicWait();
    const [s1, s2] = signLines(pub);
    const posted = engine.dial.postedMinutes;
    const est = engine.getCalculatedEstimateMinutes();
    const pickMin = uiState.waitSelectMin !== null ? uiState.waitSelectMin : (posted !== null ? posted : est);

    bodyHtml = `
      <div class="adm-two-col">
        <div class="webui-card">
          <div class="webui-card-head">
            <div>
              <h3>Posted Wait Time (Web Alternative to Wall Dial)</h3>
              <span class="muted-small">Works 100% from a browser if you do not install a wall dial—or stays in sync if you do.</span>
            </div>
            <span class="badge ${engine.agencyOpen ? "badge-green" : "badge-red"}">${engine.agencyOpen ? "Agency OPEN" : "Agency CLOSED"}</span>
          </div>

          <div class="adm-wait-status">
            <div>
              <div class="muted-small">SHOWN EVERYWHERE RIGHT NOW</div>
              <div style="font-size:20px;font-weight:800;margin-top:2px;">${esc(pub ? pub.text : "Closed (no wait shown)")}</div>
              <div class="muted-small" style="margin-top:2px;">
                ${pub ? (pub.source === "posted" ? `Posted at ${pub.atText} • ${remainingText(engine.getDialRemainingMinutes())}` : `Calculated from lobby line`) : "Public website & sign show CLOSED."}
                • Line estimate: <strong>${est} min</strong>
              </div>
            </div>
            <div class="led-sign-mini" style="min-width:130px;">
              <div class="led-line1">${esc(s1)}</div>
              <div class="led-line2">${esc(s2 || "—")}</div>
            </div>
          </div>

          <div class="adm-wait-form">
            <label class="sms-field" style="flex:1;min-width:160px;">
              <span>Wait time (0 to 180 minutes, 5-min steps)</span>
              <select data-adm-wait-min>${waitStepOptions(pickMin)}</select>
            </label>
            <div class="adm-btn-group">
              <button type="button" class="btn btn-primary" data-adm-wait-post="1">Post this wait</button>
              <button type="button" class="btn" data-adm-wait-confirm="1" ${posted === null ? "disabled" : ""}>Confirm ${posted !== null ? `${posted} min` : ""}</button>
              <button type="button" class="btn" data-adm-wait-clear="1" ${posted === null ? "disabled" : ""}>Clear (use auto estimate)</button>
            </div>
          </div>

          <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line-soft);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <span class="muted-small">Override agency open/closed status for testing or weather closures:</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-xs ${engine.agencyOpen ? "btn-primary" : ""}" data-adm-open="1">Open</button>
              <button type="button" class="btn btn-xs ${!engine.agencyOpen ? "btn-danger" : ""}" data-adm-open="0">Closed</button>
            </div>
          </div>
        </div>

        <div class="webui-card">
          <div class="webui-card-head">
            <h3>The last changes (Audit Log)</h3>
            <span class="badge">${engine.waitChanges.length} entries</span>
          </div>
          <div class="webui-table-wrap">
            <table class="webui-table">
              <thead><tr><th>When</th><th>Change</th><th>By</th></tr></thead>
              <tbody>
                ${engine.waitChanges.slice(0, 10).map((c) => `
                  <tr>
                    <td data-label="When">${esc(c.atText)}</td>
                    <td data-label="Change"><strong>${esc(c.text)}</strong></td>
                    <td data-label="By">${esc(c.by)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } else if (activeTab === "line") {
    const rows = [...engine.tickets].reverse();
    bodyHtml = `
      <div class="webui-card">
        <div class="webui-card-head">
          <div>
            <h3>The line today (/admin/line)</h3>
            <span class="muted-small">Correct a typo in a customer's name, hide a name on the public TV for privacy, or remove a ticket.</span>
          </div>
          <button type="button" class="btn btn-xs" data-adm-spawn="kiosk">+ Add test walk-in</button>
        </div>
        ${rows.length === 0 ? `<div class="empty-state">Nobody got a ticket today.</div>` : `
          <div class="webui-table-wrap">
            <table class="webui-table">
              <thead>
                <tr><th>#</th><th>Correct Name</th><th>On Lobby TV</th><th>Service</th><th>State</th><th>Desk</th><th>Actions</th></tr>
              </thead>
              <tbody>
                ${rows.map((t) => `
                  <tr>
                    <td data-label="#"><strong>#${t.number}</strong></td>
                    <td data-label="Correct Name">
                      <form class="adm-inline-name" data-adm-name-form="${t.id}">
                        <input type="text" name="first" value="${esc(t.firstName)}" maxlength="20" aria-label="First name">
                        <input type="text" name="last" value="${esc(t.lastName)}" maxlength="20" aria-label="Last name">
                        <button type="submit" class="btn btn-xs">Correct</button>
                      </form>
                    </td>
                    <td data-label="On Lobby TV"><strong>${esc(engine.getScreenName(t))}</strong></td>
                    <td data-label="Service">${esc(t.serviceName)} (${t.vehicles}v)</td>
                    <td data-label="State"><span class="badge ${t.state === "called" ? "badge-green" : t.state === "waiting" ? "badge-amber" : t.state === "missed" ? "badge-red" : ""}">${esc(t.state)}</span></td>
                    <td data-label="Desk">${esc(t.stationName || "—")}</td>
                    <td data-label="Actions">
                      <div style="display:flex;gap:5px;flex-wrap:wrap;">
                        <button type="button" class="btn btn-xs" data-adm-hide="${t.id}">${t.nameHidden ? "Show name" : "Hide name"}</button>
                        ${["booked", "waiting", "called", "missed"].includes(t.state)
                          ? `<button type="button" class="btn btn-xs btn-danger" data-adm-remove="${t.id}">Remove</button>` : ""}
                      </div>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;
  } else if (activeTab === "texts") {
    const draftAgency = uiState.draftAgencyName ?? engine.agencyName;
    const draftWords = uiState.draftWords ?? { ...engine.words };
    const probs = uiState.textsProblems || {};

    bodyHtml = `
      <div class="webui-card">
        <div class="webui-card-head">
          <div>
            <h3>The texts and the website (/admin/texts)</h3>
            <span class="muted-small">Changes saved here push straight to the Edge and update live text messages immediately. Notice <code>called</code> already says <em>"Please come to the counter"</em> without specifying a window number.</span>
          </div>
        </div>
        ${uiState.textsSaved ? `<div class="sms-feedback-ok" style="margin-bottom:12px;"><strong>Saved ✓</strong> The Edge received the new words. Next text messages sent in the demo will use them right away.</div>` : ""}
        <form data-adm-texts-form class="adm-texts-form">
          <div class="sms-field">
            <label>The name of the agency</label>
            <input type="text" name="agencyName" maxlength="80" value="${esc(draftAgency)}">
            ${probs.agencyName ? `<div class="sms-field-err">${esc(probs.agencyName)}</div>` : ""}
          </div>
          <div class="adm-texts-grid">
            ${Object.keys(WORD_PLACEHOLDERS).map((kind) => `
              <div class="adm-word-card">
                <label><strong>${esc(WORD_TITLES[kind])}</strong> <code>${kind}</code></label>
                <textarea name="${kind}" rows="2" maxlength="320">${esc(draftWords[kind])}</textarea>
                <div class="muted-small">Allowed places: ${WORD_PLACEHOLDERS[kind].map((p) => `<code>{${p}}</code>`).join(" ")}</div>
                ${probs[kind] ? `<div class="sms-field-err">${esc(probs[kind])}</div>` : ""}
              </div>
            `).join("")}
          </div>
          <div>
            <button type="submit" class="btn btn-primary">Save text wording</button>
          </div>
        </form>
      </div>
    `;
  } else if (activeTab === "hours") {
    bodyHtml = `
      <div class="webui-card">
        <div class="webui-card-head">
          <div>
            <h3>Office hours (/admin/hours)</h3>
            <span class="muted-small">The kiosk, Lobby TV, window sign, and website use these hours. Unchecked days are closed.</span>
          </div>
        </div>
        ${uiState.hoursSaved ? `<div class="sms-feedback-ok" style="margin-bottom:12px;"><strong>Saved ✓</strong> The office hours are saved and synced.</div>` : ""}
        <form data-adm-hours-form>
          <div class="webui-table-wrap">
            <table class="webui-table">
              <thead><tr><th>Day</th><th>Open</th><th>Opens at</th><th>Closes at</th></tr></thead>
              <tbody>
                ${engine.hours.map((h) => `
                  <tr>
                    <td data-label="Day"><strong>${esc(h.name)}</strong></td>
                    <td data-label="Open"><input type="checkbox" name="open-${h.key}" ${h.open ? "checked" : ""}></td>
                    <td data-label="Opens at"><input type="time" name="from-${h.key}" value="${esc(h.from)}"></td>
                    <td data-label="Closes at"><input type="time" name="to-${h.key}" value="${esc(h.to)}"></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
          <div style="margin-top:12px;">
            <button type="submit" class="btn btn-primary">Save the hours</button>
          </div>
        </form>
      </div>
    `;
  } else if (activeTab === "forms") {
    bodyHtml = `
      <div class="adm-two-col">
        <div class="webui-card">
          <div class="webui-card-head">
            <h3>Form Delivery Settings (/admin)</h3>
            <span class="badge badge-green">${engine.deliveryMode === "print" ? "Direct Counter Print" : "PDF File Link"}</span>
          </div>
          <div class="adm-radio-list">
            <label class="adm-radio-card ${engine.deliveryMode === "print" ? "selected" : ""}">
              <input type="radio" name="adm-delivery" value="print" ${engine.deliveryMode === "print" ? "checked" : ""}>
              <div>
                <strong>Send the forms to the counter printer (Recommended)</strong>
                <div class="muted-small">Prints straight to your Brother counter printer. Keeps SHA-256 hash only—zero PDF files stored on disk.</div>
              </div>
            </label>
            <label class="adm-radio-card ${engine.deliveryMode === "pdf" ? "selected" : ""}">
              <input type="radio" name="adm-delivery" value="pdf" ${engine.deliveryMode === "pdf" ? "checked" : ""}>
              <div>
                <strong>Make a PDF file</strong>
                <div class="muted-small">Gives the customer a download link if the counter printer is offline.</div>
              </div>
            </label>
          </div>

          <h3 style="margin:16px 0 8px;font-size:14px;">Form Visibility (/admin/forms)</h3>
          <div class="webui-table-wrap">
            <table class="webui-table">
              <thead><tr><th>Form</th><th>Questions</th><th>Status</th><th></th></tr></thead>
              <tbody>
                ${engine.formCatalog.map((f) => `
                  <tr>
                    <td data-label="Form"><strong>${esc(f.id)}</strong><div class="muted-small">${esc(f.title)} (${esc(f.revision)})</div></td>
                    <td data-label="Questions">${f.questions}</td>
                    <td data-label="Status"><span class="badge ${f.visible ? "badge-green" : "badge-amber"}">${f.visible ? "Visible" : "Hidden"}</span></td>
                    <td data-label="Toggle"><button type="button" class="btn btn-xs" data-adm-form-vis="${f.id}">${f.visible ? "Hide" : "Show"}</button></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="webui-card">
          <div class="webui-card-head">
            <h3>Completed Forms (/admin/records)</h3>
            <span class="badge">${engine.completedRecords.length} packets</span>
          </div>
          <p class="muted-small" style="margin:0 0 10px;">The box keeps answers + SHA-256 of printed bytes (no PDF stored). Pressing <strong>Make again</strong> re-fills and verifies the hash matches what the customer signed.</p>
          <div class="webui-table-wrap">
            <table class="webui-table">
              <thead><tr><th>Customer</th><th>Flow</th><th>When</th><th>Hash</th><th></th></tr></thead>
              <tbody>
                ${engine.completedRecords.slice(0, 8).map((r) => `
                  <tr>
                    <td data-label="Customer"><strong>${esc(r.customerName)}</strong></td>
                    <td data-label="Flow">${esc(r.flowName)}</td>
                    <td data-label="When">${esc(r.createdAt)}</td>
                    <td data-label="Hash"><code>${esc(r.sha256.slice(0, 8))}…</code></td>
                    <td data-label="Reprint"><button type="button" class="btn btn-xs" data-adm-reprint="${r.id}">Make again</button></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } else if (activeTab === "devices") {
    bodyHtml = `
      <div class="webui-card">
        <div class="webui-card-head">
          <div>
            <h3>Devices &amp; Optional ESP32 Hardware (/admin/devices)</h3>
            <span class="muted-small">All ESP32 call pads and the wall dial are <strong>optional</strong>—the Agent Web UI (<code>/station</code>) and Wait Control (<code>/admin/wait</code>) run in any browser with zero extra hardware.</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="muted-small">ESP-NOW Channel:</span>
            <select data-adm-channel style="padding:4px 6px;border-radius:6px;border:1px solid var(--line);">
              ${Array.from({ length: 13 }, (_, i) => i + 1).map((ch) => `<option value="${ch}" ${engine.espnowChannel === ch ? "selected" : ""}>Ch ${ch}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="webui-table-wrap">
          <table class="webui-table">
            <thead><tr><th>Device</th><th>Role</th><th>Optional?</th><th>Status</th><th>ESP-NOW MAC</th><th></th></tr></thead>
            <tbody>
              ${engine.devices.map((d) => `
                <tr>
                  <td data-label="Device"><strong>${esc(d.name)}</strong></td>
                  <td data-label="Role"><code>${esc(d.role)}</code></td>
                  <td data-label="Optional?"><span class="badge ${d.optional ? "badge-blue" : ""}">${d.optional ? "Optional" : "Core"}</span></td>
                  <td data-label="Status"><span class="badge ${d.revoked ? "badge-red" : "badge-green"}">${d.revoked ? "Revoked" : d.lastSeen}</span></td>
                  <td data-label="ESP-NOW"><code>${esc(d.espnow || "Browser / LAN")}</code></td>
                  <td data-label="Action"><button type="button" class="btn btn-xs ${d.revoked ? "" : "btn-danger"}" data-adm-revoke="${d.id}">${d.revoked ? "Restore" : "Revoke"}</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (activeTab === "report") {
    const byService = SERVICES.map((svc) => ({
      name: svc.name,
      count: engine.tickets.filter((t) => t.serviceId === svc.id).length,
    }));
    const missedCnt = engine.tickets.filter((t) => t.state === "missed").length;
    const activeRem = engine.reminders.filter((r) => !r.stoppedAt && !engine.isStopped(r.mobile)).length;

    bodyHtml = `
      <div class="adm-two-col">
        <div class="webui-card">
          <div class="webui-card-head">
            <h3>Alarms (/admin/report)</h3>
            <span class="badge">${engine.alarms.filter((a) => !a.seenAt).length} unseen</span>
          </div>
          <div class="webui-table-wrap">
            <table class="webui-table">
              <thead><tr><th>When</th><th>What</th><th>From</th><th></th></tr></thead>
              <tbody>
                ${engine.alarms.map((a) => `
                  <tr>
                    <td data-label="When">${esc(a.atText)}</td>
                    <td data-label="What">${esc(a.text)}</td>
                    <td data-label="From">${a.source === "edge" ? "The website" : "The box"}</td>
                    <td data-label="Status">${a.seenAt ? `<span class="muted-small">Seen ${esc(a.seenAt)}</span>` : `<button type="button" class="btn btn-xs" data-adm-seen="${a.id}">Seen</button>`}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="webui-card">
          <div class="webui-card-head">
            <h3>Today's Numbers</h3>
            <span class="badge badge-blue">Live</span>
          </div>
          <div class="adm-stats-grid">
            <div class="adm-stat-box"><span>Total tickets</span><strong>${engine.tickets.length}</strong></div>
            <div class="adm-stat-box"><span>Missed tickets</span><strong>${missedCnt}</strong></div>
            <div class="adm-stat-box"><span>Texts sent</span><strong>${engine.edgeStats.outboundCount}</strong></div>
            <div class="adm-stat-box"><span>STOP numbers</span><strong>${engine.stoppedMobiles.size}</strong></div>
            <div class="adm-stat-box"><span>Active reminders</span><strong>${activeRem}</strong></div>
            <div class="adm-stat-box"><span>Forms printed</span><strong>${engine.completedRecords.length}</strong></div>
          </div>
          <div class="webui-table-wrap" style="margin-top:10px;">
            <table class="webui-table">
              <thead><tr><th>Service</th><th>Tickets today</th></tr></thead>
              <tbody>
                ${byService.map((s) => `<tr><td data-label="Service">${esc(s.name)}</td><td data-label="Tickets"><strong>${s.count}</strong></td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="webui-page">
      <section class="webui-banner webui-banner-purple">
        <div>
          <span class="zone-tag zone-tag-purple">FULL ADMIN PANEL • /admin</span>
          <h2>Complete office administration — local on The Box (no admin login exposed to the internet)</h2>
          <p>Manage wait times without a hardware dial, edit the live line, customize text message wording, set hours, switch counter printing vs. PDF mode, inspect optional ESP32 devices, and view daily reports.</p>
        </div>
        <div class="webui-banner-actions">
          <button type="button" class="btn btn-sm btn-primary" data-goto-agent="1">Open Agent UI (/station) →</button>
        </div>
      </section>

      <nav class="admin-tab-bar" aria-label="Admin sections">${navHtml}</nav>
      ${bodyHtml}
    </div>
  `;

  // Bindings
  container.querySelectorAll("[data-admtab]").forEach((btn) => {
    btn.onclick = () => {
      uiState.tab = btn.dataset.admtab;
      uiState.textsSaved = false;
      uiState.hoursSaved = false;
      uiState.textsProblems = {};
      renderAdminWebUi(container, engine, uiState, callbacks);
    };
  });
  container.querySelector("[data-goto-agent]")?.addEventListener("click", () => callbacks.onGoAgent?.());

  // Wait tab bindings
  const wSel = container.querySelector("[data-adm-wait-min]");
  if (wSel) wSel.onchange = () => { uiState.waitSelectMin = Number(wSel.value); };
  container.querySelector("[data-adm-wait-post]")?.addEventListener("click", () => {
    const mins = wSel ? Number(wSel.value) : 15;
    uiState.waitSelectMin = mins;
    engine.adminPostWait(mins, "Admin web (/admin/wait)");
  });
  container.querySelector("[data-adm-wait-confirm]")?.addEventListener("click", () => {
    engine.adminConfirmWait("Admin web (/admin/wait)");
  });
  container.querySelector("[data-adm-wait-clear]")?.addEventListener("click", () => {
    uiState.waitSelectMin = null;
    engine.clearPostedWait("Admin web (/admin/wait)");
  });
  container.querySelectorAll("[data-adm-open]").forEach((btn) => {
    btn.onclick = () => engine.adminSetAgencyOpen(btn.dataset.admOpen === "1");
  });

  // Line tab bindings
  container.querySelector("[data-adm-spawn]")?.addEventListener("click", () => callbacks.onSpawn?.("kiosk"));
  container.querySelectorAll("[data-adm-name-form]").forEach((form) => {
    form.onsubmit = (e) => {
      e.preventDefault();
      engine.adminUpdateTicketName(form.dataset.admNameForm, form.elements.first.value, form.elements.last.value);
    };
  });
  container.querySelectorAll("[data-adm-hide]").forEach((btn) => {
    btn.onclick = () => engine.adminToggleTicketHideName(btn.dataset.admHide);
  });
  container.querySelectorAll("[data-adm-remove]").forEach((btn) => {
    btn.onclick = () => engine.adminRemoveTicket(btn.dataset.admRemove);
  });

  // Texts tab bindings
  const textsForm = container.querySelector("[data-adm-texts-form]");
  if (textsForm) {
    textsForm.onsubmit = (e) => {
      e.preventDefault();
      const newAgency = textsForm.elements.agencyName.value;
      const newWords = {};
      for (const kind of Object.keys(WORD_PLACEHOLDERS)) {
        newWords[kind] = textsForm.elements[kind].value;
      }
      const res = engine.adminSaveTexts(newAgency, newWords);
      if (!res.ok) {
        uiState.draftAgencyName = newAgency;
        uiState.draftWords = newWords;
        uiState.textsProblems = res.problems;
        uiState.textsSaved = false;
        renderAdminWebUi(container, engine, uiState, callbacks);
      } else {
        uiState.draftAgencyName = null;
        uiState.draftWords = null;
        uiState.textsProblems = {};
        uiState.textsSaved = true;
        renderAdminWebUi(container, engine, uiState, callbacks);
      }
    };
  }

  // Hours tab bindings
  const hoursForm = container.querySelector("[data-adm-hours-form]");
  if (hoursForm) {
    hoursForm.onsubmit = (e) => {
      e.preventDefault();
      const rows = engine.hours.map((h) => ({
        ...h,
        open: Boolean(hoursForm.elements[`open-${h.key}`].checked),
        from: hoursForm.elements[`from-${h.key}`].value || h.from,
        to: hoursForm.elements[`to-${h.key}`].value || h.to,
      }));
      uiState.hoursSaved = true;
      engine.adminSaveHours(rows);
    };
  }

  // Forms & Delivery tab bindings
  container.querySelectorAll('input[name="adm-delivery"]').forEach((rad) => {
    rad.onchange = () => engine.adminSetDeliveryMode(rad.value);
  });
  container.querySelectorAll("[data-adm-form-vis]").forEach((btn) => {
    btn.onclick = () => engine.adminToggleFormVisible(btn.dataset.admFormVis);
  });
  container.querySelectorAll("[data-adm-reprint]").forEach((btn) => {
    btn.onclick = () => engine.adminReprintRecord(btn.dataset.admReprint);
  });

  // Devices tab bindings
  container.querySelectorAll("[data-adm-revoke]").forEach((btn) => {
    btn.onclick = () => engine.adminToggleDeviceRevoke(btn.dataset.admRevoke);
  });
  const chSel = container.querySelector("[data-adm-channel]");
  if (chSel) chSel.onchange = () => engine.adminSetEspnowChannel(Number(chSel.value));

  // Report tab bindings
  container.querySelectorAll("[data-adm-seen]").forEach((btn) => {
    btn.onclick = () => engine.adminMarkAlarmSeen(btn.dataset.admSeen);
  });
}
