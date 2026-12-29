/**
 * Broadway Tag Agency — Isometric Three.js 3D Agency Diorama
 *
 * Models every real piece of equipment from ../tags-src:
 *   - Dell Mini PC + CyberPower UPS + LilyGO T5 E-Paper S3 Pro ESP-NOW Gateway
 *   - Brother HL Counter Form Printer
 *   - Elecrow CrowPanel 1.28" ESP32-S3 Wall Dial (live 240×240 ring canvas + NeoPixels)
 *   - Outdoor/Window 64×32 LED Wait Sign (live signLines() canvas)
 *   - 3× Waveshare 4" ESP32 Clerk Station Modules
 *   - Lobby Display TV (/board live canvas)
 *   - Kiosk Tablet (/kiosk) + 3× Form Entry Tablets (/start) + Cox Desk Phone
 *   - Animated virtual customers walking in and out
 */

import * as THREE from "../vendor/three.module.min.js";
import { EQUIPMENT_CATALOG, POSTED_LIMIT_MS, remainingText, signLines } from "./agency-engine.js";

const WAYPOINTS = {
  outside: new THREE.Vector3(4.3, 0, 5.4),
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
  hardware: { target: new THREE.Vector3(-3.8, 1.1, -3.2), azimuth: Math.PI / 3.4, polar: 0.92, zoom: 1.75 },
  counter: { target: new THREE.Vector3(0.2, 1.0, -1.6), azimuth: Math.PI / 5.4, polar: 0.96, zoom: 1.55 },
  lobby: { target: new THREE.Vector3(0.1, 0.65, 2.3), azimuth: Math.PI / 3.8, polar: 0.94, zoom: 1.45 },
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
    ctx.font = i === 0 ? "bold 25px system-ui, sans-serif" : "600 19px system-ui, sans-serif";
    const y = lines.length === 1 ? h / 2 : h * (i === 0 ? 0.37 : 0.72);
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

    this.equipmentNodes = new Map();
    this.customerAvatars = new Map();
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
    this.updateAllLiveCanvases();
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
    this.frustumSize = 13.6;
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
    const d = 10;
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
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(12.4, 0.35, 9.4),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 })
    );
    plinth.position.set(0, -0.18, 0);
    plinth.receiveShadow = true;
    this.scene.add(plinth);

    const lobbyFloor = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 0.06, 5.8),
      new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.72 })
    );
    lobbyFloor.position.set(0, 0.02, 1.55);
    lobbyFloor.receiveShadow = true;
    this.scene.add(lobbyFloor);

    const grid = new THREE.GridHelper(11.6, 12, 0xd6cfc2, 0xe5dfd4);
    grid.position.set(0, 0.055, 1.4);
    grid.scale.set(1, 1, 0.5);
    this.scene.add(grid);

    const staffFloor = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 0.06, 3.2),
      new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.9 })
    );
    staffFloor.position.set(0, 0.02, -2.9);
    staffFloor.receiveShadow = true;
    this.scene.add(staffFloor);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(12.0, 3.9, 0.22), wallMat);
    backWall.position.set(0, 1.95, -4.5);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    this.scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.9, 9.0), wallMat);
    leftWall.position.set(-5.9, 1.95, 0);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    this.scene.add(leftWall);

    const accentStripe = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 0.28, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 })
    );
    accentStripe.position.set(0, 3.65, -4.37);
    this.scene.add(accentStripe);

    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(11.9, 0.14, 0.05), trimMat);
    backTrim.position.set(0, 0.1, -4.37);
    this.scene.add(backTrim);

    // Front glass door
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd, transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.1,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.35 });

    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.12), frameMat);
    leftPost.position.set(2.55, 1.18, 4.45);
    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.12), frameMat);
    rightPost.position.set(4.25, 1.18, 4.45);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.14, 0.14), frameMat);
    topBar.position.set(3.4, 2.35, 4.45);
    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.2, 0.04), glassMat);
    doorGlass.position.set(3.4, 1.15, 4.45);
    this.scene.add(leftPost, rightPost, topBar, doorGlass);

    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.03, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.95 })
    );
    mat.position.set(3.4, 0.05, 3.9);
    mat.receiveShadow = true;
    this.scene.add(mat);

    const signTex = makeRoundedCanvasLabel(["BROADWAY TAG AGENCY", "3900 S Broadway • Edmond"], "#1e293b", "#ffffff", "#38bdf8", 384, 96);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.52, 0.08),
      [frameMat, frameMat, frameMat, frameMat, new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }), frameMat]
    );
    signBoard.position.set(3.4, 2.75, 4.45);
    this.scene.add(signBoard);

    // Service Counter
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

    [-3.3, -1.1, 1.1, 3.3].forEach((x) => {
      const divider = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.68, 0.72), glassMat);
      divider.position.set(x, 1.46, -1.25);
      this.scene.add(divider);
    });

    [-2.2, 0.0, 2.2].forEach((x, idx) => {
      const badgeTex = makeRoundedCanvasLabel([`WINDOW ${idx + 1}`], "#1e3a8a", "#ffffff", "#60a5fa", 192, 64);
      const badge = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.26, 0.05),
        new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.4 })
      );
      badge.position.set(x, 1.32, -0.76);
      this.scene.add(badge);
    });

    // Waiting chairs
    const chairSeatMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
    const chairLegMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 });
    WAYPOINTS.chairs.forEach((pos) => {
      const chair = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.48), chairSeatMat);
      seat.position.y = 0.44;
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.08), chairSeatMat);
      back.position.set(0, 0.68, 0.2);
      back.castShadow = true;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.38), chairLegMat);
      base.position.y = 0.22;
      chair.add(seat, back, base);
      chair.position.set(pos.x, 0.04, pos.z + 0.14);
      this.scene.add(chair);
    });

    // Form Entry Tablet Bar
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
      new THREE.BoxGeometry(1.9, 0.86, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
    );
    rackTable.position.set(-4.65, 0.46, -3.72);
    rackTable.castShadow = true;
    rackTable.receiveShadow = true;
    this.scene.add(rackTable);

    // Back-office Counter Printer Stand (right back wall)
    const printerStand = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.86, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 })
    );
    printerStand.position.set(4.1, 0.46, -3.72);
    printerStand.castShadow = true;
    printerStand.receiveShadow = true;
    this.scene.add(printerStand);
  }

  registerEquipment(id, group, anchorPos, labelText, ledMat = null, ringRadius = 0.5) {
    group.userData.equipmentId = id;
    group.traverse((child) => {
      if (child.isMesh) {
        child.userData.equipmentId = id;
        this.pickables.push(child);
      }
    });

    const ringGeo = new THREE.RingGeometry(ringRadius * 0.78, ringRadius, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.0,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(anchorPos.x, 0.08, anchorPos.z);
    this.scene.add(ringMesh);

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
      id, group,
      anchor: anchorPos.clone(),
      labelPos: anchorPos.clone().add(new THREE.Vector3(0, 0.65, 0)),
      ledMat, ringMesh, ringMat, pulse: 0, labelEl,
    });
  }

  buildEquipment() {
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.45 });
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.25 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.6 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

    // 1. Mini PC Server + CyberPower UPS + LilyGO T5 E-Paper S3 Pro ESP-NOW Gateway
    const serverGroup = new THREE.Group();
    const miniPc = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), darkMetal);
    miniPc.position.set(-4.85, 0.96, -3.72);
    miniPc.castShadow = true;
    const pcLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const pcLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.02), pcLedMat);
    pcLed.position.set(-4.7, 0.97, -3.48);

    const ups = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.5), slateMat);
    ups.position.set(-4.15, 1.1, -3.72);
    ups.castShadow = true;
    const upsLcd = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.02), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    upsLcd.position.set(-4.15, 1.18, -3.46);

    // LilyGO T5 E-Paper S3 Pro ESP-NOW Gateway sitting on top of the Mini PC
    const epaperBody = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.04), whiteMat);
    epaperBody.position.set(-4.85, 1.14, -3.65);
    epaperBody.rotation.x = -0.25;
    const epaperTex = makeRoundedCanvasLabel(["ESP-NOW GW", "Box: connected"], "#f8fafc", "#0f172a", "#0f172a", 200, 120);
    const epaperFace = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.14), new THREE.MeshBasicMaterial({ map: epaperTex }));
    epaperFace.position.set(0, 0, 0.022);
    epaperBody.add(epaperFace);

    const coxBox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.34), darkMetal);
    coxBox.position.set(-5.36, 1.06, -3.72);
    const coxLed = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.02), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
    coxLed.position.set(-5.36, 1.08, -3.54);

    serverGroup.add(miniPc, pcLed, ups, upsLcd, epaperBody, coxBox, coxLed);
    this.scene.add(serverGroup);
    this.registerEquipment("mini_pc", serverGroup, new THREE.Vector3(-4.65, 1.35, -3.72), "Mini PC + ESP-NOW GW", pcLedMat, 0.95);
    this.equipmentNodes.get("mini_pc").labelPos.set(-4.0, 2.7, -3.95);

    // 2. Elecrow CrowPanel 1.28" ESP32-S3 Wall Dial (mounted on staff-side left wall!)
    const dialGroup = new THREE.Group();
    const dialPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.09, 32), darkMetal);
    dialPlate.rotation.z = -Math.PI / 2;
    dialPlate.position.set(-5.74, 2.15, -2.05);
    dialPlate.castShadow = true;

    this.dialLedMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const dialNeoRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 12, 32), this.dialLedMat);
    dialNeoRing.rotation.y = Math.PI / 2;
    dialNeoRing.position.set(-5.68, 2.15, -2.05);

    this.dialCanvas = document.createElement("canvas");
    this.dialCanvas.width = 240;
    this.dialCanvas.height = 240;
    this.dialTexture = new THREE.CanvasTexture(this.dialCanvas);
    this.dialTexture.colorSpace = THREE.SRGBColorSpace;

    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.24, 32),
      new THREE.MeshBasicMaterial({ map: this.dialTexture })
    );
    dialFace.rotation.y = Math.PI / 2;
    dialFace.position.set(-5.67, 2.15, -2.05);

    this.dialKnobMesh = dialNeoRing;
    dialGroup.add(dialPlate, dialNeoRing, dialFace);
    this.scene.add(dialGroup);
    this.registerEquipment("esp32_dial", dialGroup, new THREE.Vector3(-5.65, 2.15, -2.05), "CrowPanel Wall Dial", this.dialLedMat, 0.5);
    this.equipmentNodes.get("esp32_dial").labelPos.set(-5.75, 2.25, -1.25);

    // 3. Brother HL Counter Form Printer (right back wall)
    const printerGrp = new THREE.Group();
    const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.38, 0.62), whiteMat);
    pBody.position.set(4.1, 1.08, -3.72);
    pBody.castShadow = true;
    const pTop = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.54), slateMat);
    pTop.position.set(4.1, 1.29, -3.72);
    const pPaper = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.34), whiteMat);
    pPaper.position.set(4.1, 1.32, -3.65);
    const pLedMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const pLed = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.02), pLedMat);
    pLed.position.set(4.32, 1.18, -3.4);
    printerGrp.add(pBody, pTop, pPaper, pLed);
    this.scene.add(printerGrp);
    this.registerEquipment("counter_printer", printerGrp, new THREE.Vector3(4.1, 1.35, -3.72), "Counter Printer", pLedMat, 0.72);
    this.equipmentNodes.get("counter_printer").labelPos.set(4.1, 2.15, -3.72);

    // 4. 3× Waveshare 4" ESP32 Clerk Station Modules + Monitors
    const clerkPositions = [
      { id: "clerk_esp_1", x: -2.2, label: "Win 1 ESP32" },
      { id: "clerk_esp_2", x: 0.0, label: "Win 2 ESP32" },
      { id: "clerk_esp_3", x: 2.2, label: "Win 3 ESP32" },
    ];
    this.stationLedMats = new Map();

    clerkPositions.forEach((cp) => {
      const grp = new THREE.Group();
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

      // Waveshare 4" angled touch panel on stand
      const espCase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.05), slateMat);
      espCase.position.set(cp.x + 0.36, 1.24, -1.32);
      espCase.rotation.x = -0.35;
      espCase.castShadow = true;
      const espLedMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const espScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.18), espLedMat);
      espScreen.position.set(0, 0, -0.028);
      espScreen.rotation.y = Math.PI;
      espCase.add(espScreen);

      this.stationLedMats.set(cp.id, espLedMat);
      grp.add(monStand, monBody, monScreen, espCase);
      this.scene.add(grp);
      this.registerEquipment(cp.id, grp, new THREE.Vector3(cp.x + 0.35, 1.35, -1.32), cp.label, espLedMat, 0.55);
    });
    this.equipmentNodes.get("clerk_esp_1").labelPos.set(-2.1, 2.15, -1.32);
    this.equipmentNodes.get("clerk_esp_2").labelPos.set(0.1, 1.95, -1.32);
    this.equipmentNodes.get("clerk_esp_3").labelPos.set(2.25, 2.15, -1.32);

    // 5. Cox Business Desk Phone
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

    // 6. Wall-Mounted Lobby Display TV (/board)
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
    tvGrp.add(tvFrame, tvScreen);
    this.scene.add(tvGrp);
    this.registerEquipment("display_tv", tvGrp, new THREE.Vector3(0, 2.55, -4.2), "Display TV (/board)", tvLedMat, 0.8);
    this.equipmentNodes.get("display_tv").labelPos.set(0, 3.65, -4.2);

    // 7. Outdoor / Window 64×32 LED Wait Sign (role: sign) beside glass door
    const ledSignGrp = new THREE.Group();
    const signBox = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.72, 0.12), darkMetal);
    signBox.position.set(1.45, 2.25, 4.4);
    signBox.castShadow = true;
    const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 12), silverMat);
    signPole.position.set(1.45, 1.1, 4.4);

    this.signCanvas = document.createElement("canvas");
    this.signCanvas.width = 320;
    this.signCanvas.height = 160;
    this.signTexture = new THREE.CanvasTexture(this.signCanvas);
    this.signTexture.colorSpace = THREE.SRGBColorSpace;
    const signScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 0.6),
      new THREE.MeshBasicMaterial({ map: this.signTexture })
    );
    signScreen.position.set(1.45, 2.25, 4.47);
    const signLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    ledSignGrp.add(signBox, signPole, signScreen);
    this.scene.add(ledSignGrp);
    this.registerEquipment("window_sign", ledSignGrp, new THREE.Vector3(1.45, 2.25, 4.4), "LED Wait Sign", signLedMat, 0.55);
    this.equipmentNodes.get("window_sign").labelPos.set(1.45, 2.95, 4.4);

    // 8. Lobby Check-In Kiosk Tablet (/kiosk)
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
    const kTex = makeRoundedCanvasLabel(["KIOSK (/kiosk)", "Pick Service + Code"], "#0f172a", "#ffffff", "#38bdf8", 256, 160);
    const kScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.35), new THREE.MeshBasicMaterial({ map: kTex }));
    kScreen.position.set(0, 0, 0.028);
    kHead.add(kScreen);
    kioskGrp.add(kBase, kPole, kHead);
    this.scene.add(kioskGrp);
    this.registerEquipment("kiosk_tablet", kioskGrp, new THREE.Vector3(3.25, 1.38, 2.35), "Kiosk Tablet", null, 0.58);

    // 9. Three Form Entry Tablets (/start)
    const formSpecs = [
      { id: "form_tablet_1", pos: new THREE.Vector3(-4.05, 1.05, 2.15), label: "Form Tablet #1", lOff: new THREE.Vector3(-0.2, 0.85, 0) },
      { id: "form_tablet_2", pos: new THREE.Vector3(-2.35, 1.05, 2.15), label: "Form Tablet #2", lOff: new THREE.Vector3(0.0, 0.52, 0) },
      { id: "form_tablet_3", pos: new THREE.Vector3(-0.75, 1.05, 2.15), label: "Form Tablet #3", lOff: new THREE.Vector3(0.25, 0.85, 0) },
    ];
    formSpecs.forEach((ft) => {
      const grp = new THREE.Group();
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.22), slateMat);
      stand.position.copy(ft.pos);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.04), darkMetal);
      body.position.set(ft.pos.x, ft.pos.y + 0.16, ft.pos.z);
      body.rotation.x = -0.52;
      body.castShadow = true;
      const fTex = makeRoundedCanvasLabel(["701-6 & 722-1", "Enter 6-Char Code"], "#ffffff", "#0f172a", "#10b981", 256, 160);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.28), new THREE.MeshBasicMaterial({ map: fTex }));
      screen.position.set(0, 0, 0.024);
      body.add(screen);
      grp.add(stand, body);
      this.scene.add(grp);
      this.registerEquipment(ft.id, grp, ft.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), ft.label, null, 0.48);
      this.equipmentNodes.get(ft.id).labelPos.copy(ft.pos).add(ft.lOff);
    });
  }

  buildClerks() {
    [{ x: -2.2, color: 0x2563eb }, { x: 0.0, color: 0x0891b2 }, { x: 2.2, color: 0x4f46e5 }].forEach((cc) => {
      const avatar = this.createPersonMesh(cc.color, false);
      avatar.position.set(cc.x, 0.05, -2.05);
      this.scene.add(avatar);
    });
  }

  createPersonMesh(shirtColor, withPhone = true) {
    const group = new THREE.Group();
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.62, 12), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }));
    legs.position.y = 0.31;
    legs.castShadow = true;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.34, 8, 12), new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.65 }));
    torso.position.y = 0.88;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 16), new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.7 }));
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
    let chairSlot = 0;

    customers.forEach((cust, idx) => {
      let av = this.customerAvatars.get(cust.id);
      if (!av) {
        const mesh = this.createPersonMesh(cust.color, true);
        mesh.position.set(2.2 + idx * 0.9, 0.04, 5.2);
        mesh.userData.customerId = cust.id;
        mesh.traverse((child) => {
          if (child.isMesh) {
            child.userData.customerId = cust.id;
            this.pickables.push(child);
          }
        });
        const badgeTex = makeRoundedCanvasLabel([cust.firstName], "#0f172a", "#ffffff", "#38bdf8", 220, 72);
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, transparent: true }));
        sprite.scale.set(1.18, 0.38, 1);
        sprite.position.set(0, 1.88, 0);
        mesh.add(sprite);
        this.scene.add(mesh);

        av = { id: cust.id, group: mesh, sprite, goal: mesh.position.clone(), phoneFlash: 0, bobPhase: Math.random() * 6, lastBadgeKey: "" };
        this.customerAvatars.set(cust.id, av);
      }

      const openTk = [...this.engine.tickets].reverse().find((t) => t.customerId === cust.id);
      let line1 = cust.firstName;
      let line2 = this.engine.isStopped(cust.mobile) ? "STOPped" : "Remote";
      let accent = "#38bdf8";

      if (!openTk || openTk.state === "done" || openTk.state === "left") {
        line2 = openTk?.state === "done" ? `#${openTk.number} • Done` : openTk?.state === "left" ? "Left Line" : line2;
        accent = "#94a3b8";
        av.goal.set(2.4 + idx * 0.85, 0.04, 5.15);
      } else if (openTk.state === "booked") {
        line2 = `#${openTk.number} • Booked`;
        accent = "#0ea5e9";
        av.goal.set(2.4 + idx * 0.85, 0.04, 5.0);
      } else if (openTk.state === "missed") {
        line2 = `#${openTk.number} • Missed`;
        accent = "#f59e0b";
        av.goal.set(4.1, 0.04, 4.9);
      } else if (openTk.state === "called") {
        const st = this.engine.stations.find((s) => s.id === openTk.stationId);
        line2 = `#${openTk.number} → Win ${st ? st.windowNum : 1}`;
        accent = "#22c55e";
        av.goal.copy(WAYPOINTS.windows[st ? st.windowNum : 1]);
      } else if (openTk.forms === "in progress" && openTk.assignedTablet) {
        line2 = `#${openTk.number} • Forms`;
        accent = "#10b981";
        av.goal.copy(WAYPOINTS.tablets[openTk.assignedTablet]);
      } else {
        line2 = `#${openTk.number} • Waiting`;
        accent = "#f59e0b";
        av.goal.copy(WAYPOINTS.chairs[chairSlot % WAYPOINTS.chairs.length]);
        chairSlot++;
      }

      const key = `${line1}|${line2}|${accent}`;
      if (av.lastBadgeKey !== key) {
        av.lastBadgeKey = key;
        if (av.sprite.material.map) av.sprite.material.map.dispose();
        av.sprite.material.map = makeRoundedCanvasLabel([line1, line2], "#0f172a", "#ffffff", accent, 256, 86);
        av.sprite.material.needsUpdate = true;
      }
    });

    // Update station ESP32 screen LEDs (green ready, cyan serving, amber paused)
    for (const st of this.engine.stations) {
      const mat = this.stationLedMats.get(st.id);
      if (!mat) continue;
      mat.color.setHex(st.paused ? 0xf59e0b : st.activeTicketId ? 0x38bdf8 : 0x22c55e);
    }
  }

  updateAllLiveCanvases() {
    this.updateDisplayTvCanvas();
    this.updateCrowPanelDialCanvas();
    this.updateOutdoorSignCanvas();
  }

  /** Draws the exact CrowPanel 1.28" 240×240 round dial canvas onto the 3D wall dial */
  updateCrowPanelDialCanvas() {
    const ctx = this.dialCanvas.getContext("2d");
    const d = this.engine.dial;
    const state = this.engine.getDialPostedState();
    const pending = d.pendingMinutes !== null;
    const shown = pending ? d.pendingMinutes : d.postedMinutes;

    const accent = pending ? "#40a0ff" : state === "fresh" ? "#00dc50" : "#ffb000";
    this.dialLedMat.color.set(accent);

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, 240, 240);

    // Background track ring
    ctx.lineWidth = 14;
    ctx.strokeStyle = "#282828";
    ctx.beginPath();
    ctx.arc(120, 120, 108, 0, Math.PI * 2);
    ctx.stroke();

    // Progress arc (from 12 o'clock)
    let frac = 0;
    if (pending) frac = Math.min(1, d.pendingMinutes / 60);
    else if (d.postedMinutes !== null) frac = Math.max(0, Math.min(1, this.engine.getDialRemainingMs() / POSTED_LIMIT_MS));

    if (frac > 0) {
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.arc(120, 120, 108, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#969696";
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.fillText("WAIT", 120, 56);

    ctx.fillStyle = accent;
    ctx.font = "bold 66px system-ui, sans-serif";
    ctx.fillText(shown !== null ? String(shown) : "--", 120, 114);

    ctx.fillStyle = "#969696";
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillText("min", 120, 154);

    ctx.fillStyle = "#ffffff";
    ctx.font = "600 16px system-ui, sans-serif";
    const sub = pending
      ? "Press to post"
      : d.postedMinutes === null
        ? "No wait posted"
        : remainingText(this.engine.getDialRemainingMinutes());
    ctx.fillText(sub, 120, 182);

    this.dialTexture.needsUpdate = true;
  }

  /** Draws the exact 2-line 10-char Outdoor LED Sign from src/line/wait.ts: signLines() */
  updateOutdoorSignCanvas() {
    const ctx = this.signCanvas.getContext("2d");
    const pub = this.engine.getPublicWait();
    const [line1, line2] = signLines(pub);

    ctx.fillStyle = "#090d16";
    ctx.fillRect(0, 0, 320, 160);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 314, 154);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 38px ui-monospace, SFMono-Regular, monospace";
    ctx.fillStyle = pub ? "#fbbf24" : "#ef4444";
    ctx.fillText(line1, 160, 56);
    ctx.fillStyle = "#4ade80";
    ctx.fillText(line2, 160, 110);

    this.signTexture.needsUpdate = true;
  }

  /** Draws the Lobby Display TV (/board) */
  updateDisplayTvCanvas() {
    const ctx = this.tvCanvas.getContext("2d");
    const w = this.tvCanvas.width;
    const h = this.tvCanvas.height;
    const pub = this.engine.getPublicWait();

    ctx.fillStyle = "#0b1220";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#1d4ed8";
    ctx.fillRect(0, 0, w, 58);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 23px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("BROADWAY TAG AGENCY • /board", 22, 37);

    ctx.textAlign = "right";
    ctx.font = "bold 19px system-ui, sans-serif";
    ctx.fillStyle = "#fde047";
    ctx.fillText(pub ? `${pub.text} (${pub.source})` : "CLOSED", w - 22, 37);

    // NOW SERVING
    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.fillText("NOW SERVING", 24, 94);

    const called = this.engine.tickets.filter((t) => t.state === "called");
    if (called.length === 0) {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.roundRect(22, 110, 296, 150, 12);
      ctx.fill();
      ctx.fillStyle = "#64748b";
      ctx.font = "bold 25px system-ui, sans-serif";
      ctx.fillText("WINDOWS OPEN", 54, 192);
    } else {
      called.slice(0, 3).forEach((t, idx) => {
        const y = 108 + idx * 62;
        ctx.fillStyle = "#14532d";
        ctx.beginPath();
        ctx.roundRect(22, y, 296, 52, 10);
        ctx.fill();
        ctx.fillStyle = "#4ade80";
        ctx.font = "bold 26px system-ui, sans-serif";
        ctx.fillText(`#${t.number}`, 34, y + 35);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 19px system-ui, sans-serif";
        ctx.fillText(`${t.shortName} → ${t.stationName}`, 110, y + 34);
      });
    }

    // LINE (waiting + booked)
    const line = this.engine.getLineTickets();
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.fillText(`IN LINE (${line.length})`, 346, 94);

    if (line.length === 0) {
      ctx.fillStyle = "#475569";
      ctx.font = "600 19px system-ui, sans-serif";
      ctx.fillText("No wait — check in at kiosk!", 346, 146);
    } else {
      line.slice(0, 4).forEach((t, idx) => {
        const y = 108 + idx * 46;
        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.roundRect(344, y, 274, 38, 8);
        ctx.fill();
        ctx.fillStyle = t.state === "booked" ? "#38bdf8" : "#fbbf24";
        ctx.font = "bold 19px system-ui, sans-serif";
        ctx.fillText(`#${t.number} ${t.shortName}`, 356, y + 25);
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "600 14px system-ui, sans-serif";
        const tag = t.state === "booked" ? "Booked" : t.forms === "printed" ? "Forms Printed" : t.forms === "in progress" ? "Forms…" : "Waiting";
        ctx.textAlign = "right";
        ctx.fillText(tag, 608, y + 25);
        ctx.textAlign = "left";
      });
    }

    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, h - 46, w, 46);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Reply HERE when you arrive • LEAVE to leave • STOP to opt out • (405) 341-1400", w / 2, h - 18);

    this.tvTexture.needsUpdate = true;
  }

  getNodePosition(id) {
    if (this.equipmentNodes.has(id)) return this.equipmentNodes.get(id).anchor.clone();
    if (this.customerAvatars.has(id)) return this.customerAvatars.get(id).group.position.clone().add(new THREE.Vector3(0, 1.1, 0));
    return new THREE.Vector3(-4.65, 1.35, -3.72);
  }

  spawnSignalPacket(sourceId, targetId, colorHex = 0x38bdf8) {
    const start = this.getNodePosition(sourceId);
    const end = this.getNodePosition(targetId);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 14), new THREE.MeshBasicMaterial({ color: colorHex }));
    orb.position.copy(start);
    this.scene.add(orb);

    const mid = start.clone().lerp(end, 0.5);
    mid.y += 1.25;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const trail = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(20)),
      new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.55 })
    );
    this.scene.add(trail);
    this.packets.push({ orb, trail, curve, t: 0, speed: 1.55 });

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
      if (type === "state" || type === "reset") {
        this.syncCustomersFromEngine();
        this.updateAllLiveCanvases();
      }
      if (type === "dial_tick") {
        this.updateAllLiveCanvases();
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

  setViewMode(mode) {
    const isOwner = mode === "owner";
    for (const [id, node] of this.equipmentNodes.entries()) {
      const eq = EQUIPMENT_CATALOG[id];
      if (!eq) continue;
      const textSpan = node.labelEl.querySelector("span:last-child");
      if (textSpan) {
        textSpan.textContent = isOwner ? (eq.ownerShortName || eq.shortName) : eq.shortName;
      }
    }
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
    let dragging = false, moved = false, prevX = 0, prevY = 0;

    dom.addEventListener("pointerdown", (e) => {
      dragging = true; moved = false; prevX = e.clientX; prevY = e.clientY;
    });
    window.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - prevX, dy = e.clientY - prevY;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      prevX = e.clientX; prevY = e.clientY;
      this.camState.goalAzimuth -= dx * 0.0065;
      this.camState.goalPolar = Math.max(0.55, Math.min(1.22, this.camState.goalPolar - dy * 0.0045));
    });
    window.addEventListener("pointerup", (e) => {
      if (!dragging) return;
      dragging = false;
      if (!moved) this.handleClick(e);
    });
    dom.addEventListener("wheel", (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.92 : 1.08;
      this.camState.goalZoom = Math.max(0.75, Math.min(2.4, this.camState.goalZoom * factor));
    }, { passive: false });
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
    if (hit.userData.equipmentId) this.selectEquipment(hit.userData.equipmentId);
    else if (hit.userData.customerId) this.onSelectCustomer(hit.userData.customerId);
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

    for (const av of this.customerAvatars.values()) {
      const diff = av.goal.clone().sub(av.group.position);
      diff.y = 0;
      const dist = diff.length();
      if (dist > 0.05) {
        const step = Math.min(dist, dt * 3.9);
        av.group.position.add(diff.normalize().multiplyScalar(step));
        av.bobPhase += dt * 11;
        av.group.position.y = 0.04 + Math.abs(Math.sin(av.bobPhase)) * 0.07;
        av.group.rotation.y = Math.atan2(diff.x, diff.z);
      } else {
        av.group.position.y += (0.04 - av.group.position.y) * 0.2;
      }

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

    for (let i = this.packets.length - 1; i >= 0; i--) {
      const p = this.packets[i];
      p.t += dt * p.speed;
      if (p.t >= 1) {
        this.scene.remove(p.orb, p.trail);
        p.orb.geometry.dispose(); p.orb.material.dispose();
        p.trail.geometry.dispose(); p.trail.material.dispose();
        this.packets.splice(i, 1);
      } else {
        p.orb.position.copy(p.curve.getPoint(p.t));
        p.trail.material.opacity = (1 - p.t) * 0.55;
      }
    }

    for (const node of this.equipmentNodes.values()) {
      const isSelected = node.id === this.selectedEquipmentId;
      if (node.pulse > 0) node.pulse = Math.max(0, node.pulse - dt * 1.1);
      node.ringMat.opacity = isSelected ? 0.65 : node.pulse * 0.7;
      node.ringMesh.scale.set(1 + node.pulse * 0.28, 1 + node.pulse * 0.28, 1);
    }

    this.renderer.render(this.scene, this.camera);
    this.updateLabels();
  }
}
