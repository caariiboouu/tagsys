/**
 * Broadway Tag Agency — Isometric Three.js 3D Agency Diorama
 *
 * Renders every physical piece of equipment, animated virtual customers
 * walking in and out, live-updating Display TV canvas, glowing signal packets,
 * and clickable equipment/customer inspection.
 */

import * as THREE from "../vendor/three.module.min.js";

const WAYPOINTS = {
  outside: new THREE.Vector3(4.3, 0, 5.9),
  door: new THREE.Vector3(3.4, 0, 4.1),
  kiosk: new THREE.Vector3(2.85, 0, 2.75),
  chairs: [
    new THREE.Vector3(0.55, 0, 3.15),
    new THREE.Vector3(1.25, 0, 3.15),
    new THREE.Vector3(1.95, 0, 3.15),
    new THREE.Vector3(2.65, 0, 3.15),
  ],
  tablets: {
    form_tablet_1: new THREE.Vector3(-4.05, 0, 2.85),
    form_tablet_2: new THREE.Vector3(-2.35, 0, 2.85),
    form_tablet_3: new THREE.Vector3(-0.75, 0, 2.85),
  },
  windows: {
    1: new THREE.Vector3(-2.2, 0, -0.35),
    2: new THREE.Vector3(0.0, 0, -0.35),
    3: new THREE.Vector3(2.2, 0, -0.35),
  },
};

const CAMERA_PRESETS = {
  overview: { target: new THREE.Vector3(0.0, 0.95, 0.15), azimuth: Math.PI / 4.2, polar: 0.98, zoom: 1.0 },
  hardware: { target: new THREE.Vector3(-3.8, 0.9, -2.5), azimuth: Math.PI / 3.2, polar: 0.92, zoom: 1.8 },
  counter: { target: new THREE.Vector3(0.0, 1.0, -1.6), azimuth: Math.PI / 5.5, polar: 0.96, zoom: 1.55 },
  lobby: { target: new THREE.Vector3(-0.2, 0.65, 2.2), azimuth: Math.PI / 3.8, polar: 0.94, zoom: 1.45 },
};

function makeRoundedCanvasLabel(lines, bg = "#0f172a", fg = "#f8fafc", accent = "#38bdf8", w = 256, h = 96) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(4, 4, w - 8, h - 8, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, i) => {
    ctx.fillStyle = i === 0 ? fg : accent;
    ctx.font = i === 0 ? "bold 26px system-ui, sans-serif" : "600 20px system-ui, sans-serif";
    const y = lines.length === 1 ? h / 2 : h * (i === 0 ? 0.38 : 0.72);
    ctx.fillText(line, w / 2, y);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AgencyScene3D {
  constructor(container, labelLayer, engine, callbacks = {}) {
    this.container = container;
    this.labelLayer = labelLayer;
    this.engine = engine;
    this.onSelectEquipment = callbacks.onSelectEquipment || (() => {});
    this.onSelectCustomer = callbacks.onSelectCustomer || (() => {});

    this.equipmentNodes = new Map(); // id -> { group, anchor, ledMat, ringMesh, labelEl, title }
    this.customerAvatars = new Map(); // customerId -> { group, targetPos, phoneGlow, badgeSprite, ... }
    this.packets = [];
    this.pickables = [];
    this.showLabels = true;
    this.selectedEquipmentId = null;

    this.clock = new THREE.Clock();
    this.camState = {
      target: CAMERA_PRESETS.overview.target.clone(),
      goalTarget: CAMERA_PRESETS.overview.target.clone(),
      azimuth: CAMERA_PRESETS.overview.azimuth,
      goalAzimuth: CAMERA_PRESETS.overview.azimuth,
      polar: CAMERA_PRESETS.overview.polar,
      goalPolar: CAMERA_PRESETS.overview.polar,
      zoom: CAMERA_PRESETS.overview.zoom,
      goalZoom: CAMERA_PRESETS.overview.zoom,
      radius: 19,
    };

    this.initRenderer();
    this.initLights();
    this.buildArchitecture();
    this.buildEquipment();
    this.buildClerks();
    this.syncCustomersFromEngine();
    this.updateDisplayTvCanvas();
    this.bindPointerControls();
    this.bindEngineEvents();

    this.onResize();
    window.addEventListener("resize", () => this.onResize());
    this.animate();
  }

  initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xeef2f7);

    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 560;
    const aspect = w / h;
    this.frustumSize = 13.4;
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * aspect) / 2,
      (this.frustumSize * aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      0.1,
      80
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.container.appendChild(this.renderer.domElement);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
  }

  initLights() {
    const hemi = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.95);
    hemi.position.set(0, 12, 0);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xfffaf0, 1.15);
    dir.position.set(9, 15, 10);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.near = 2;
    dir.shadow.camera.far = 36;
    const d = 9.5;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    dir.shadow.bias = -0.0005;
    this.scene.add(dir);

    const fill = new THREE.DirectionalLight(0xdbeafe, 0.45);
    fill.position.set(-10, 8, -6);
    this.scene.add(fill);
  }

  buildArchitecture() {
    // Base architectural plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(12.4, 0.35, 9.4),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 })
    );
    plinth.position.set(0, -0.18, 0);
    plinth.receiveShadow = true;
    this.scene.add(plinth);

    // Lobby wood/terrazzo floor
    const lobbyFloor = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 0.06, 5.8),
      new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.72 })
    );
    lobbyFloor.position.set(0, 0.02, 1.55);
    lobbyFloor.receiveShadow = true;
    this.scene.add(lobbyFloor);

    // Subtle floor tile grid in lobby
    const grid = new THREE.GridHelper(11.6, 12, 0xd6cfc2, 0xe5dfd4);
    grid.position.set(0, 0.055, 1.4);
    grid.scale.set(1, 1, 0.5);
    this.scene.add(grid);

    // Back-office slate carpet behind counter
    const staffFloor = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 0.06, 3.2),
      new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.9 })
    );
    staffFloor.position.set(0, 0.02, -2.9);
    staffFloor.receiveShadow = true;
    this.scene.add(staffFloor);

    // Back wall (cutaway height 3.9m)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(12.0, 3.9, 0.22), wallMat);
    backWall.position.set(0, 1.95, -4.5);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    this.scene.add(backWall);

    // Left cutaway wall
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.9, 9.0), wallMat);
    leftWall.position.set(-5.9, 1.95, 0);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    this.scene.add(leftWall);

    // Accent blue stripe along back wall (Service Oklahoma / Broadway brand touch)
    const accentStripe = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 0.28, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 })
    );
    accentStripe.position.set(0, 3.65, -4.37);
    this.scene.add(accentStripe);

    // Baseboard trim
    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(11.9, 0.14, 0.05), trimMat);
    backTrim.position.set(0, 0.1, -4.37);
    this.scene.add(backTrim);

    // Glass storefront hint + front door on front-right (z = +4.45)
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      metalness: 0.1,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.35 });

    // Door frame
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.12), frameMat);
    leftPost.position.set(2.55, 1.18, 4.45);
    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.12), frameMat);
    rightPost.position.set(4.25, 1.18, 4.45);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.14, 0.14), frameMat);
    topBar.position.set(3.4, 2.35, 4.45);
    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.2, 0.04), glassMat);
    doorGlass.position.set(3.4, 1.15, 4.45);
    this.scene.add(leftPost, rightPost, topBar, doorGlass);

    // Welcome mat
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.03, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.95 })
    );
    mat.position.set(3.4, 0.05, 3.9);
    mat.receiveShadow = true;
    this.scene.add(mat);

    // Entrance sign above door
    const signTex = makeRoundedCanvasLabel(["BROADWAY TAG AGENCY", "3900 S Broadway • Edmond"], "#1e293b", "#ffffff", "#38bdf8", 384, 96);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.52, 0.08),
      [
        frameMat, frameMat, frameMat, frameMat,
        new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }),
        frameMat,
      ]
    );
    signBoard.position.set(3.4, 2.75, 4.45);
    this.scene.add(signBoard);

    // Main Service Counter (3 windows)
    const counterBase = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 1.02, 0.92),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 })
    );
    counterBase.position.set(0, 0.54, -1.25);
    counterBase.castShadow = true;
    counterBase.receiveShadow = true;
    this.scene.add(counterBase);

    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(9.0, 0.08, 1.06),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 })
    );
    counterTop.position.set(0, 1.08, -1.25);
    counterTop.castShadow = true;
    counterTop.receiveShadow = true;
    this.scene.add(counterTop);

    // Window divider panels + window number signs
    const winXs = [-2.2, 0.0, 2.2];
    [-3.3, -1.1, 1.1, 3.3].forEach((x) => {
      const divider = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.68, 0.72), glassMat);
      divider.position.set(x, 1.46, -1.25);
      this.scene.add(divider);
    });

    winXs.forEach((x, idx) => {
      const badgeTex = makeRoundedCanvasLabel([`WINDOW ${idx + 1}`], "#1e3a8a", "#ffffff", "#60a5fa", 192, 64);
      const badge = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.26, 0.05),
        new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.4 })
      );
      badge.position.set(x, 1.32, -0.76);
      this.scene.add(badge);
    });

    // Lobby waiting chairs
    const chairSeatMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
    const chairLegMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 });
    WAYPOINTS.chairs.forEach((pos) => {
      const chair = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.5), chairSeatMat);
      seat.position.y = 0.44;
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.48, 0.08), chairSeatMat);
      back.position.set(0, 0.7, 0.22);
      back.castShadow = true;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.42), chairLegMat);
      base.position.y = 0.22;
      chair.add(seat, back, base);
      chair.position.set(pos.x, 0.04, pos.z + 0.15);
      this.scene.add(chair);
    });

    // Form Entry Tablet Bar (lobby left — fits 3 spaced form tablets cleanly)
    const barTable = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.08, 0.85),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
    );
    barTable.position.set(-2.4, 0.96, 2.15);
    barTable.castShadow = true;
    barTable.receiveShadow = true;
    this.scene.add(barTable);

    [-4.4, -0.4].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.94, 0.72), trimMat);
      leg.position.set(x, 0.48, 2.15);
      leg.castShadow = true;
      this.scene.add(leg);
    });

    // Back-office IT / Server Rack Table
    const rackTable = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.86, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
    );
    rackTable.position.set(-4.65, 0.46, -3.72);
    rackTable.castShadow = true;
    rackTable.receiveShadow = true;
    this.scene.add(rackTable);
  }

  registerEquipment(id, group, anchorPos, labelText, ledMat = null, ringRadius = 0.5) {
    group.userData.equipmentId = id;
    group.traverse((child) => {
      if (child.isMesh) {
        child.userData.equipmentId = id;
        this.pickables.push(child);
      }
    });

    // Subtle ground/highlight ring
    const ringGeo = new THREE.RingGeometry(ringRadius * 0.78, ringRadius, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(anchorPos.x, 0.08, anchorPos.z);
    this.scene.add(ringMesh);

    // Floating crisp HTML label
    const labelEl = document.createElement("button");
    labelEl.type = "button";
    labelEl.className = "scene-pin";
    labelEl.dataset.equipmentId = id;
    labelEl.innerHTML = `<span class="pin-dot"></span><span>${labelText}</span>`;
    labelEl.addEventListener("click", (e) => {
      e.stopPropagation();
      this.selectEquipment(id);
    });
    this.labelLayer.appendChild(labelEl);

    this.equipmentNodes.set(id, {
      id,
      group,
      anchor: anchorPos.clone(),
      labelPos: anchorPos.clone().add(new THREE.Vector3(0, 0.65, 0)),
      ledMat,
      ringMesh,
      ringMat,
      pulse: 0,
      labelEl,
    });
  }

  buildEquipment() {
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.45 });
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.25 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.6 });

    // 1. Mini PC Server (Dell OptiPlex Micro + CyberPower UPS + Cox Router)
    const serverGroup = new THREE.Group();
    const miniPc = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), darkMetal);
    miniPc.position.set(-4.95, 0.96, -3.72);
    miniPc.castShadow = true;
    const pcLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const pcLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.02), pcLedMat);
    pcLed.position.set(-4.8, 0.97, -3.48);

    // CyberPower UPS with tiny green LCD
    const ups = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.5), slateMat);
    ups.position.set(-4.3, 1.1, -3.72);
    ups.castShadow = true;
    const upsLcd = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.08, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    upsLcd.position.set(-4.3, 1.18, -3.46);

    // Cox Modem/Router beside it
    const coxBox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.34), darkMetal);
    coxBox.position.set(-5.32, 1.06, -3.72);
    const coxLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.12, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x10b981 })
    );
    coxLed.position.set(-5.32, 1.08, -3.54);

    serverGroup.add(miniPc, pcLed, ups, upsLcd, coxBox, coxLed);
    this.scene.add(serverGroup);
    this.registerEquipment("mini_pc", serverGroup, new THREE.Vector3(-4.65, 1.35, -3.72), "Mini PC + UPS", pcLedMat, 0.95);

    // 2. ESP32 Rotary Dial (Manager end of counter)
    const dialGroup = new THREE.Group();
    const dialBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.09, 28), darkMetal);
    dialBase.position.set(-3.95, 1.16, -1.18);
    dialBase.castShadow = true;
    const dialLedMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
    const dialRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 12, 32), dialLedMat);
    dialRing.rotation.x = Math.PI / 2;
    dialRing.position.set(-3.95, 1.21, -1.18);
    const dialKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.12, 24), silverMat);
    dialKnob.position.set(-3.95, 1.27, -1.18);
    const dialTick = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.1), dialLedMat);
    dialTick.position.set(0, 0.06, 0.06);
    dialKnob.add(dialTick);
    this.dialKnobMesh = dialKnob;
    dialGroup.add(dialBase, dialRing, dialKnob);
    this.scene.add(dialGroup);
    this.registerEquipment("esp32_dial", dialGroup, new THREE.Vector3(-3.95, 1.35, -1.18), "ESP32 Dial", dialLedMat, 0.45);

    // 3. Clerk 1-3 ESP32 Ticket System Modules + Monitors
    const clerkPositions = [
      { id: "clerk_esp_1", x: -2.2, label: "Clerk 1 ESP32" },
      { id: "clerk_esp_2", x: 0.0, label: "Clerk 2 ESP32" },
      { id: "clerk_esp_3", x: 2.2, label: "Clerk 3 ESP32" },
    ];

    clerkPositions.forEach((cp, i) => {
      const grp = new THREE.Group();

      // Clerk PC Monitor (showing shared ticket inbox)
      const monStand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.1), darkMetal);
      monStand.position.set(cp.x - 0.32, 1.25, -1.45);
      const monBody = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.42, 0.05), darkMetal);
      monBody.position.set(cp.x - 0.32, 1.48, -1.45);
      monBody.castShadow = true;
      const monScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.58, 0.34),
        new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
      );
      monScreen.position.set(cp.x - 0.32, 1.48, -1.48);
      monScreen.rotation.y = Math.PI;

      // ESP32 Clerk Ticket Module puck beside monitor
      const espCase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.22), slateMat);
      espCase.position.set(cp.x + 0.35, 1.16, -1.32);
      espCase.castShadow = true;
      const espOledMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const espOled = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.015, 0.09), espOledMat);
      espOled.position.set(cp.x + 0.35, 1.21, -1.36);

      // 3 physical tactile buttons (NEXT green, RECALL amber, DONE blue)
      const bColors = [0x22c55e, 0xf59e0b, 0x3b82f6];
      bColors.forEach((col, bi) => {
        const key = new THREE.Mesh(
          new THREE.BoxGeometry(0.055, 0.03, 0.055),
          new THREE.MeshBasicMaterial({ color: col })
        );
        key.position.set(cp.x + 0.27 + bi * 0.08, 1.215, -1.25);
        grp.add(key);
      });

      grp.add(monStand, monBody, monScreen, espCase, espOled);
      this.scene.add(grp);
      this.registerEquipment(cp.id, grp, new THREE.Vector3(cp.x + 0.35, 1.35, -1.32), cp.label, espOledMat, 0.55);
    });

    // 4. Cox Business Desk Phone (untouched voice line on counter right)
    const coxGrp = new THREE.Group();
    const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.26), darkMetal);
    phoneBody.position.set(3.85, 1.16, -1.32);
    const handset = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.26), slateMat);
    handset.position.set(3.76, 1.22, -1.32);
    const coxPhoneLed = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const phoneLed = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.015, 0.06), coxPhoneLed);
    phoneLed.position.set(3.9, 1.21, -1.38);
    coxGrp.add(phoneBody, handset, phoneLed);
    this.scene.add(coxGrp);
    this.registerEquipment("cox_phone", coxGrp, new THREE.Vector3(3.85, 1.35, -1.32), "Cox Desk Phone", coxPhoneLed, 0.42);
    this.equipmentNodes.get("cox_phone").labelPos.set(4.15, 1.85, -1.15);

    // 5. Lobby Display TV (with live-updating CanvasTexture!)
    const tvGrp = new THREE.Group();
    const tvFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.78, 0.12), darkMetal);
    tvFrame.position.set(0, 2.55, -4.32);
    tvFrame.castShadow = true;

    this.tvCanvas = document.createElement("canvas");
    this.tvCanvas.width = 640;
    this.tvCanvas.height = 360;
    this.tvTexture = new THREE.CanvasTexture(this.tvCanvas);
    this.tvTexture.colorSpace = THREE.SRGBColorSpace;
    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(3.02, 1.62),
      new THREE.MeshBasicMaterial({ map: this.tvTexture })
    );
    tvScreen.position.set(0, 2.55, -4.25);

    const tvLedMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
    const tvLed = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.02), tvLedMat);
    tvLed.position.set(1.38, 1.69, -4.25);

    tvGrp.add(tvFrame, tvScreen, tvLed);
    this.scene.add(tvGrp);
    this.registerEquipment("display_tv", tvGrp, new THREE.Vector3(0, 2.55, -4.2), "Display TV", tvLedMat, 0.8);
    this.equipmentNodes.get("display_tv").labelPos.set(0, 3.62, -4.2);

    // 6. Lobby Check-In Kiosk Tablet
    const kioskGrp = new THREE.Group();
    const kBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 24), darkMetal);
    kBase.position.set(3.25, 0.08, 2.35);
    const kPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.18, 16), silverMat);
    kPole.position.set(3.25, 0.67, 2.35);
    kPole.castShadow = true;
    const kHead = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.05), darkMetal);
    kHead.position.set(3.25, 1.32, 2.35);
    kHead.rotation.x = -0.42;
    kHead.rotation.y = -0.35;
    kHead.castShadow = true;
    const kTex = makeRoundedCanvasLabel(["CHECK-IN KIOSK", "Tap or Scan QR"], "#0f172a", "#ffffff", "#38bdf8", 256, 160);
    const kScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.49, 0.35),
      new THREE.MeshBasicMaterial({ map: kTex })
    );
    kScreen.position.set(0, 0, 0.028);
    kHead.add(kScreen);
    const kLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    kioskGrp.add(kBase, kPole, kHead);
    this.scene.add(kioskGrp);
    this.registerEquipment("kiosk_tablet", kioskGrp, new THREE.Vector3(3.25, 1.38, 2.35), "Kiosk Tablet", kLedMat, 0.58);

    // 7. Three Form Entry Tablets (spaced neatly along the lobby form bar)
    const formSpecs = [
      { id: "form_tablet_1", pos: new THREE.Vector3(-4.05, 1.05, 2.15), rotY: 0, label: "Form Tablet #1", lOff: new THREE.Vector3(-0.2, 0.85, 0) },
      { id: "form_tablet_2", pos: new THREE.Vector3(-2.35, 1.05, 2.15), rotY: 0, label: "Form Tablet #2", lOff: new THREE.Vector3(0.0, 0.52, 0) },
      { id: "form_tablet_3", pos: new THREE.Vector3(-0.75, 1.05, 2.15), rotY: 0, label: "Form Tablet #3", lOff: new THREE.Vector3(0.25, 0.85, 0) },
    ];

    formSpecs.forEach((ft) => {
      const grp = new THREE.Group();
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.22), slateMat);
      stand.position.copy(ft.pos);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.04), darkMetal);
      body.position.set(ft.pos.x, ft.pos.y + 0.16, ft.pos.z);
      body.rotation.x = -0.52;
      body.rotation.y = ft.rotY;
      body.castShadow = true;

      const fTex = makeRoundedCanvasLabel(["701-6 & 722-1", "Client Forms"], "#ffffff", "#0f172a", "#10b981", 256, 160);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.28),
        new THREE.MeshBasicMaterial({ map: fTex })
      );
      screen.position.set(0, 0, 0.024);
      body.add(screen);

      const ledMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
      grp.add(stand, body);
      this.scene.add(grp);
      this.registerEquipment(ft.id, grp, ft.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), ft.label, ledMat, 0.48);
      this.equipmentNodes.get(ft.id).labelPos.copy(ft.pos).add(ft.lOff);
    });

    // Stagger clerk ESP32 & dial labels cleanly so none overlap
    this.equipmentNodes.get("esp32_dial").labelPos.set(-4.35, 2.05, -1.05);
    this.equipmentNodes.get("clerk_esp_1").labelPos.set(-2.1, 2.18, -1.32);
    this.equipmentNodes.get("clerk_esp_2").labelPos.set(0.1, 1.98, -1.32);
    this.equipmentNodes.get("clerk_esp_3").labelPos.set(2.25, 2.18, -1.32);
    this.equipmentNodes.get("mini_pc").labelPos.set(-4.65, 2.25, -3.72);
  }

  buildClerks() {
    const clerkConfigs = [
      { x: -2.2, color: 0x2563eb, name: "Heather" },
      { x: 0.0, color: 0x0891b2, name: "Jordan" },
      { x: 2.2, color: 0x4f46e5, name: "Maya" },
    ];
    clerkConfigs.forEach((cc) => {
      const avatar = this.createPersonMesh(cc.color, false);
      avatar.position.set(cc.x, 0.05, -2.05);
      this.scene.add(avatar);
    });
  }

  createPersonMesh(shirtColor, withPhone = true) {
    const group = new THREE.Group();

    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.65 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.7 });

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.62, 12), legMat);
    legs.position.y = 0.31;
    legs.castShadow = true;

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.34, 8, 12), shirtMat);
    torso.position.y = 0.88;
    torso.castShadow = true;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 16), skinMat);
    head.position.y = 1.38;
    head.castShadow = true;

    group.add(legs, torso, head);

    if (withPhone) {
      const phoneGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const phone = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.02), phoneGlowMat);
      phone.position.set(0.23, 0.96, 0.18);
      phone.rotation.x = -0.35;
      group.add(phone);
      group.userData.phoneMesh = phone;
      group.userData.phoneMat = phoneGlowMat;
    }

    return group;
  }

  syncCustomersFromEngine() {
    const customers = this.engine.getCustomerList();
    const activeCases = this.engine.cases;
    let chairSlot = 0;

    customers.forEach((cust, idx) => {
      let av = this.customerAvatars.get(cust.id);
      if (!av) {
        const mesh = this.createPersonMesh(cust.color, true);
        mesh.position.copy(WAYPOINTS.outside);
        mesh.position.x += (idx - 1.5) * 0.65;
        mesh.userData.customerId = cust.id;
        mesh.traverse((child) => {
          if (child.isMesh) {
            child.userData.customerId = cust.id;
            this.pickables.push(child);
          }
        });

        const badgeTex = makeRoundedCanvasLabel([cust.name.split(" ")[0]], "#0f172a", "#ffffff", "#38bdf8", 220, 72);
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, transparent: true }));
        sprite.scale.set(1.15, 0.38, 1);
        sprite.position.set(0, 1.88, 0);
        mesh.add(sprite);

        this.scene.add(mesh);
        av = {
          id: cust.id,
          group: mesh,
          sprite,
          goal: mesh.position.clone(),
          phoneFlash: 0,
          bobPhase: Math.random() * Math.PI * 2,
          lastBadgeKey: "",
        };
        this.customerAvatars.set(cust.id, av);
      }

      // Decide where this customer should walk based on their latest case stage!
      const kase = activeCases.find((c) => c.customerId === cust.id);
      let badgeLine1 = cust.name.split(" ")[0];
      let badgeLine2 = cust.optedOut ? "STOP Opt-Out" : cust.renewalOptIn ? "RENEW SMS" : "Customer";
      let accent = "#38bdf8";

      if (!kase) {
        // Spread outside along sidewalk/remote so badges never overlap
        av.goal.set(1.6 + idx * 1.15, 0.04, 5.25);
      } else if (kase.stage === "checked_in") {
        badgeLine2 = `${kase.ticketCode} • Kiosk`;
        av.goal.copy(WAYPOINTS.kiosk);
      } else if (kase.stage === "filling_forms") {
        badgeLine2 = `${kase.ticketCode} • Forms`;
        accent = "#10b981";
        av.goal.copy(WAYPOINTS.tablets[kase.assignedTablet || "form_tablet_1"]);
      } else if (kase.stage === "waiting") {
        badgeLine2 = `${kase.ticketCode} • Waiting`;
        accent = "#f59e0b";
        av.goal.copy(WAYPOINTS.chairs[chairSlot % WAYPOINTS.chairs.length]);
        chairSlot++;
      } else if (kase.stage === "at_window") {
        badgeLine2 = `${kase.ticketCode} → Win ${kase.assignedWindow}`;
        accent = "#22c55e";
        av.goal.copy(WAYPOINTS.windows[kase.assignedWindow || 1]);
      } else if (kase.stage === "done") {
        badgeLine2 = `${kase.ticketCode} • Done`;
        accent = "#94a3b8";
        av.goal.set(4.6 + idx * 0.45, 0.04, 5.8);
      }

      const key = `${badgeLine1}|${badgeLine2}|${accent}`;
      if (av.lastBadgeKey !== key) {
        av.lastBadgeKey = key;
        if (av.sprite.material.map) av.sprite.material.map.dispose();
        av.sprite.material.map = makeRoundedCanvasLabel([badgeLine1, badgeLine2], "#0f172a", "#ffffff", accent, 256, 86);
        av.sprite.material.needsUpdate = true;
      }
    });
  }

  updateDisplayTvCanvas() {
    const ctx = this.tvCanvas.getContext("2d");
    const w = this.tvCanvas.width;
    const h = this.tvCanvas.height;

    // Background
    ctx.fillStyle = "#0b1220";
    ctx.fillRect(0, 0, w, h);

    // Header bar
    ctx.fillStyle = this.engine.dial.rushMode ? "#b45309" : "#1d4ed8";
    ctx.fillRect(0, 0, w, 58);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("BROADWAY TAG AGENCY • LIVE QUEUE", 22, 37);

    ctx.textAlign = "right";
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillStyle = "#e0f2fe";
    ctx.fillText(this.engine.dial.rushMode ? "RUSH MODE: PREP FORMS" : "(405) 341-1400", w - 22, 36);

    // Now Serving (left half)
    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.fillText("NOW SERVING", 24, 96);

    const serving = this.engine.cases.filter((c) => c.stage === "at_window");
    if (serving.length === 0) {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.roundRect(22, 112, 290, 150, 14);
      ctx.fill();
      ctx.fillStyle = "#64748b";
      ctx.font = "bold 26px system-ui, sans-serif";
      ctx.fillText("WINDOWS OPEN", 54, 195);
    } else {
      serving.slice(0, 3).forEach((kase, idx) => {
        const y = 110 + idx * 62;
        ctx.fillStyle = "#14532d";
        ctx.beginPath();
        ctx.roundRect(22, y, 296, 52, 10);
        ctx.fill();
        ctx.fillStyle = "#4ade80";
        ctx.font = "bold 28px system-ui, sans-serif";
        ctx.fillText(kase.ticketCode, 38, y + 36);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 22px system-ui, sans-serif";
        ctx.fillText(`→ WIN ${kase.assignedWindow}`, 164, y + 35);
      });
    }

    // Up Next / Waiting (right half)
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.fillText(`WAITING (${this.engine.getWaitingCases().length})`, 348, 96);

    const waiting = this.engine.getWaitingCases();
    if (waiting.length === 0) {
      ctx.fillStyle = "#475569";
      ctx.font = "600 20px system-ui, sans-serif";
      ctx.fillText("No wait — walk right up!", 348, 148);
    } else {
      waiting.slice(0, 4).forEach((kase, idx) => {
        const y = 110 + idx * 46;
        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.roundRect(346, y, 270, 38, 8);
        ctx.fill();
        ctx.fillStyle = "#38bdf8";
        ctx.font = "bold 20px system-ui, sans-serif";
        ctx.fillText(kase.ticketCode, 360, y + 26);
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "600 16px system-ui, sans-serif";
        const tag = kase.stage === "filling_forms" ? "Filling 701-6" : "Ready";
        ctx.fillText(tag, 455, y + 25);
      });
    }

    // Footer SMS ticker
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, h - 46, w, 46);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Text CHECKIN, FORMS, or RENEW to (405) 341-1400  •  Est. wait: ~" + this.engine.getEstimatedWaitMinutes() + " min", w / 2, h - 18);

    this.tvTexture.needsUpdate = true;
  }

  getNodePosition(id) {
    if (this.equipmentNodes.has(id)) {
      return this.equipmentNodes.get(id).anchor.clone();
    }
    if (this.customerAvatars.has(id)) {
      return this.customerAvatars.get(id).group.position.clone().add(new THREE.Vector3(0, 1.1, 0));
    }
    return new THREE.Vector3(-4.65, 1.35, -3.72); // default Mini PC
  }

  spawnSignalPacket(sourceId, targetId, colorHex = 0x38bdf8) {
    const start = this.getNodePosition(sourceId);
    const end = this.getNodePosition(targetId);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 14, 14),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    orb.position.copy(start);
    this.scene.add(orb);

    const mid = start.clone().lerp(end, 0.5);
    mid.y += 1.25;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);

    const linePts = curve.getPoints(20);
    const trailGeo = new THREE.BufferGeometry().setFromPoints(linePts);
    const trailMat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.55 });
    const trail = new THREE.Line(trailGeo, trailMat);
    this.scene.add(trail);

    this.packets.push({ orb, trail, curve, t: 0, speed: 1.55 });

    // Pulse source/target hardware rings & customer phone
    [sourceId, targetId].forEach((nid) => {
      const eq = this.equipmentNodes.get(nid);
      if (eq) eq.pulse = 1.0;
      const av = this.customerAvatars.get(nid);
      if (av) av.phoneFlash = 1.4;
    });
  }

  bindEngineEvents() {
    this.engine.subscribe((type, payload) => {
      if (type === "event" && payload) {
        if (payload.source && payload.target && payload.source !== payload.target) {
          this.spawnSignalPacket(payload.source, payload.target, payload.signalColor || 0x38bdf8);
        } else if (payload.source) {
          const eq = this.equipmentNodes.get(payload.source);
          if (eq) eq.pulse = 1.0;
        }
      }
      if (type === "state" || type === "reset" || type === "case_created" || type === "sms") {
        this.syncCustomersFromEngine();
        this.updateDisplayTvCanvas();
      }
    });
  }

  setCameraPreset(name) {
    const p = CAMERA_PRESETS[name] || CAMERA_PRESETS.overview;
    this.camState.goalTarget.copy(p.target);
    this.camState.goalAzimuth = p.azimuth;
    this.camState.goalPolar = p.polar;
    this.camState.goalZoom = p.zoom;
  }

  setShowLabels(val) {
    this.showLabels = val;
    this.labelLayer.style.display = val ? "block" : "none";
  }

  selectEquipment(id) {
    this.selectedEquipmentId = id;
    for (const [key, node] of this.equipmentNodes.entries()) {
      node.labelEl.classList.toggle("active", key === id);
      if (key === id) node.pulse = 1.0;
    }
    this.onSelectEquipment(id);
  }

  bindPointerControls() {
    const dom = this.renderer.domElement;
    let dragging = false;
    let moved = false;
    let prevX = 0;
    let prevY = 0;

    dom.addEventListener("pointerdown", (e) => {
      dragging = true;
      moved = false;
      prevX = e.clientX;
      prevY = e.clientY;
    });

    window.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      prevX = e.clientX;
      prevY = e.clientY;
      this.camState.goalAzimuth -= dx * 0.0065;
      this.camState.goalPolar = Math.max(0.55, Math.min(1.22, this.camState.goalPolar - dy * 0.0045));
    });

    window.addEventListener("pointerup", (e) => {
      if (!dragging) return;
      dragging = false;
      if (!moved) {
        this.handleClick(e);
      }
    });

    dom.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 0.92 : 1.08;
        this.camState.goalZoom = Math.max(0.75, Math.min(2.4, this.camState.goalZoom * factor));
      },
      { passive: false }
    );
  }

  handleClick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return;
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    if (!hits.length) return;
    const hit = hits[0].object;
    if (hit.userData.equipmentId) {
      this.selectEquipment(hit.userData.equipmentId);
    } else if (hit.userData.customerId) {
      this.onSelectCustomer(hit.userData.customerId);
    }
  }

  onResize() {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 540;
    const aspect = w / h;
    this.camera.left = (-this.frustumSize * aspect) / 2;
    this.camera.right = (this.frustumSize * aspect) / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  updateLabels() {
    if (!this.showLabels) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const v = new THREE.Vector3();

    for (const node of this.equipmentNodes.values()) {
      v.copy(node.labelPos).project(this.camera);
      const x = (v.x * 0.5 + 0.5) * w;
      const y = (-v.y * 0.5 + 0.5) * h;
      const visible = v.z < 1 && x > -40 && x < w + 40 && y > -20 && y < h + 20;
      node.labelEl.style.display = visible ? "flex" : "none";
      node.labelEl.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);

    // Smooth camera interpolation
    const cs = this.camState;
    cs.target.lerp(cs.goalTarget, 0.1);
    cs.azimuth += (cs.goalAzimuth - cs.azimuth) * 0.1;
    cs.polar += (cs.goalPolar - cs.polar) * 0.1;
    cs.zoom += (cs.goalZoom - cs.zoom) * 0.1;

    this.camera.zoom = cs.zoom;
    this.camera.updateProjectionMatrix();

    const r = cs.radius;
    this.camera.position.set(
      cs.target.x + r * Math.sin(cs.polar) * Math.sin(cs.azimuth),
      cs.target.y + r * Math.cos(cs.polar),
      cs.target.z + r * Math.sin(cs.polar) * Math.cos(cs.azimuth)
    );
    this.camera.lookAt(cs.target);

    // Rotate ESP32 Dial smoothly to current engine angle
    if (this.dialKnobMesh) {
      const targetRad = (this.engine.dial.angle * Math.PI) / 180;
      this.dialKnobMesh.rotation.y += (targetRad - this.dialKnobMesh.rotation.y) * 0.18;
    }

    // Animate virtual customers walking smoothly toward waypoints
    for (const av of this.customerAvatars.values()) {
      const diff = av.goal.clone().sub(av.group.position);
      diff.y = 0;
      const dist = diff.length();
      if (dist > 0.05) {
        const step = Math.min(dist, dt * 3.8);
        av.group.position.add(diff.normalize().multiplyScalar(step));
        av.bobPhase += dt * 11;
        av.group.position.y = 0.04 + Math.abs(Math.sin(av.bobPhase)) * 0.07;
        av.group.rotation.y = Math.atan2(diff.x, diff.z);
      } else {
        av.group.position.y += (0.04 - av.group.position.y) * 0.2;
      }

      // Flash phone when SMS arrives
      if (av.phoneFlash > 0) {
        av.phoneFlash = Math.max(0, av.phoneFlash - dt);
        const s = 1 + Math.sin(av.phoneFlash * 18) * 0.32;
        if (av.group.userData.phoneMesh) {
          av.group.userData.phoneMesh.scale.setScalar(s);
          av.group.userData.phoneMat.color.setHex(av.phoneFlash > 0.2 ? 0x22c55e : 0x38bdf8);
        }
      } else if (av.group.userData.phoneMesh) {
        av.group.userData.phoneMesh.scale.setScalar(1);
      }
    }

    // Animate glowing signal packets
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const p = this.packets[i];
      p.t += dt * p.speed;
      if (p.t >= 1) {
        this.scene.remove(p.orb, p.trail);
        p.orb.geometry.dispose();
        p.orb.material.dispose();
        p.trail.geometry.dispose();
        p.trail.material.dispose();
        this.packets.splice(i, 1);
      } else {
        p.orb.position.copy(p.curve.getPoint(p.t));
        p.trail.material.opacity = (1 - p.t) * 0.55;
      }
    }

    // Pulse equipment rings
    for (const node of this.equipmentNodes.values()) {
      const isSelected = node.id === this.selectedEquipmentId;
      if (node.pulse > 0) {
        node.pulse = Math.max(0, node.pulse - dt * 1.1);
      }
      const targetOp = isSelected ? 0.65 : node.pulse * 0.7;
      node.ringMat.opacity = targetOp;
      const sc = 1 + node.pulse * 0.28;
      node.ringMesh.scale.set(sc, sc, 1);
    }

    this.renderer.render(this.scene, this.camera);
    this.updateLabels();
  }
}
