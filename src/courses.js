// Wipeout Royale 3D — Realistic Industrial Stunt Arena Courses (Ninja Warrior / Prime-Time Wipeout Quality)
// Procedural PBR Deck Mat, Hazard Chevron, Brushed Steel, Wood/Drywall & Vinyl Seam Textures — ZERO Toy Colors!
import * as THREE from "./vendor/three.module.js";

function mulberry32(seed) {
  let a = (seed >>> 0) || 123456;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ROUND_META = {
  qualifier: {
    id: "qualifier",
    title: "QUALIFIER: BIG RED BALLS",
    badge: "RACE",
    subtitle: "Clear the wrecking-ball bridge, cross the 4 Big Red Balls & slam the Buzzer.",
    tip: "Hit the white grip target atop each vinyl sphere to launch cleanly forward.",
    isSurvival: false,
    mood: "day",
  },
  sweeper: {
    id: "sweeper",
    title: "THE SWEEPER ARMS",
    badge: "SURVIVAL",
    subtitle: "Leap the Red Low Boom, Dive [SHIFT/E] under the Amber High Boom — last standing wins.",
    tip: "Watch for REVERSE alerts as the hydraulic boom accelerates.",
    isSurvival: true,
    mood: "day",
  },
  punchwall: {
    id: "punchwall",
    title: "SUCKER PUNCH WALL",
    badge: "RACE",
    subtitle: "Traverse the narrow wet steel ledge past 17 pneumatic boxing rams.",
    tip: "Strobe beacons flash 0.65s before each piston fires.",
    isSurvival: false,
    mood: "day",
  },
  doordash: {
    id: "doordash",
    title: "FORTRESS DOOR DASH",
    badge: "RACE",
    subtitle: "Smash through breakaway drywall panels — avoid reinforced timber barricades.",
    tip: "Use [SHIFT/E] Dive-Dash to power through or draft behind a rival.",
    isSurvival: false,
    mood: "day",
  },
  rollinglogs: {
    id: "rollinglogs",
    title: "SPINNING LOGS & AVALANCHE",
    badge: "RACE",
    subtitle: "Hold balance across counter-rotating steel-core rollers, then ascend through falling boulders.",
    tip: "Counter-steer against roller torque, then weave up the asphalt incline.",
    isSurvival: false,
    mood: "day",
  },
  glassbridge: {
    id: "glassbridge",
    title: "GLASS BRIDGE OF DOOM",
    badge: "RACE",
    subtitle: "9 pairs of suspended tempered vs. trap glass panels above the reservoir.",
    tip: "Green-lit panels are load-verified safe — risk the lead or trail behind.",
    isSurvival: false,
    mood: "day",
  },
  hexdrop: {
    id: "hexdrop",
    title: "HEX-DROP ARENA",
    badge: "SURVIVAL",
    subtitle: "Two-tier suspended steel hex decks — every stepped plate drops 0.65s later.",
    tip: "Keep moving and cut off rivals — falling from Tier 1 gives a second chance on Tier 2.",
    isSurvival: true,
    mood: "day",
  },
  wipeoutzone: {
    id: "wipeoutzone",
    title: "THE WIPEOUT ZONE FINALE",
    badge: "FINALE",
    subtitle: "Prime-time twilight finale: Red Balls, Punch Alley, Sweeper Turntable & Mount Wipeout.",
    tip: "Clear the hydraulic pushers on Mount Wipeout to hit the Championship Buzzer.",
    isSurvival: false,
    mood: "sunset",
  },
};

// =========================================================================
// PROCEDURAL REALISTIC PBR TEXTURE LIBRARY (Cached for instant round loads)
// =========================================================================
const TEX = {};

function getDeckTexture(baseHex = "#242c38", stripeHex = "#e11d48") {
  const key = `deck_${baseHex}_${stripeHex}`;
  if (TEX[key]) return TEX[key];
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Realistic anti-slip rubber diamond-plate micro-tread
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      ctx.fillRect(x + 2, y + 6, 8, 2);
      ctx.fillRect(x + 10, y + 12, 2, 8);
    }
  }
  // Subtle mat panel seams
  ctx.strokeStyle = "rgba(0,0,0,0.38)";
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  // Crisp athletic side safety edge lines
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 0, 14, 256);
  ctx.fillRect(242, 0, 14, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  TEX[key] = tex;
  return tex;
}

function getHazardStripeTexture() {
  if (TEX.hazard) return TEX.hazard;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#d97706";
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = "#111827";
  for (let x = -64; x < 320; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 16, 0);
    ctx.lineTo(x - 8, 64);
    ctx.lineTo(x - 24, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  TEX.hazard = tex;
  return tex;
}

function getConcreteWallTexture(tint = "#3b434f") {
  const key = `wall_${tint}`;
  if (TEX[key]) return TEX[key];
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const x = (i * 59) % 256;
    const y = (i * 113) % 256;
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.08)";
    ctx.fillRect(x, y, 4, 4);
  }
  // Brushed architectural steel rivets & seams
  ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.fillStyle = "rgba(245, 158, 11, 0.85)";
  ctx.fillRect(0, 226, 256, 12);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  TEX[key] = tex;
  return tex;
}

function getDoorTexture(seedVal) {
  const key = `door_${seedVal}`;
  if (TEX[key]) return TEX[key];
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext("2d");
  // Realistic reinforced wood/stunt-panel door (visually identical so players must read or test!)
  ctx.fillStyle = "#5c4028";
  ctx.fillRect(0, 0, 128, 256);
  for (let x = 0; x < 128; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? "rgba(0,0,0,0.12)" : "rgba(255,230,200,0.05)";
    ctx.fillRect(x, 0, 2, 256);
  }
  ctx.strokeStyle = "#2b1d12";
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 248);
  // Cross brace bars
  ctx.fillStyle = "#2d3540";
  ctx.fillRect(8, 36, 112, 12);
  ctx.fillRect(8, 206, 112, 12);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  TEX[key] = tex;
  return tex;
}

function getVinylBallTexture() {
  if (TEX.redball) return TEX.redball;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#c8102e";
  ctx.fillRect(0, 0, 256, 256);
  // Realistic marine-vinyl welded panel seams
  ctx.strokeStyle = "rgba(80, 0, 12, 0.55)";
  ctx.lineWidth = 3;
  for (let x = 0; x < 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  TEX.redball = tex;
  return tex;
}

function makeArchSign(title, accentHex = "#dc2626") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0d1320";
  ctx.fillRect(0, 0, 512, 112);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 102, 512, 10);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "900 44px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, 256, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCheckerTexture() {
  if (TEX.checker) return TEX.checker;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#e2e8f0" : "#0f172a";
      ctx.fillRect(x * 32, y * 32, 32, 32);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  TEX.checker = tex;
  return tex;
}

// Shared realistic structural materials (satin galvanized steel — never pitches black without envMap)
const STEEL_MAT = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.52, metalness: 0.32 });
const CHROME_MAT = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.55 });
const RUBBER_BLACK = new THREE.MeshStandardMaterial({ color: 0x1f2733, roughness: 0.85, metalness: 0.06 });

class CourseBuilder {
  constructor(roundId, seed) {
    this.meta = ROUND_META[roundId] || ROUND_META.qualifier;
    this.id = this.meta.id;
    this.seed = seed || 12345;
    this.rng = mulberry32(this.seed);
    this.group = new THREE.Group();

    this.spawns = [];
    this.checkpoints = [];
    this.boxes = [];
    this.cylinders = [];
    this.redBalls = [];
    this.pendulums = [];
    this.sweepers = [];
    this.punchGloves = [];
    this.doorWalls = [];
    this.logs = [];
    this.boulders = [];
    this.glassTiles = [];
    this.hexTiles = [];
    this.pushers = [];
    this.finishBuzzer = null;
    this.startZ = 12;
    this.finishZ = -100;
    this.sweeperReverseAlert = false;
  }

  // Adds heavy industrial steel support pilings anchored into the lake bed
  _addSupportPilings(x, topY, z, w, d) {
    const h = Math.max(2.0, topY + 1.5);
    const pGeo = new THREE.CylinderGeometry(0.32, 0.38, h, 8);
    const offsets = [
      [-w * 0.42, -d * 0.42],
      [w * 0.42, -d * 0.42],
      [-w * 0.42, d * 0.42],
      [w * 0.42, d * 0.42],
    ];
    for (const [ox, oz] of offsets) {
      const p = new THREE.Mesh(pGeo, STEEL_MAT);
      p.position.set(x + ox, topY - h * 0.5 - 0.5, z + oz);
      this.group.add(p);
    }
  }

  addBox(opts) {
    const {
      x = 0,
      y = 1.2,
      z = 0,
      w = 10,
      h = 2.0,
      d = 10,
      deckColor = "#242c38",
      edgeColor = "#e11d48",
      slopeZ = 0,
      slippery = false,
      isCheckpoint = false,
      withPilings = true,
    } = opts;

    const deckTex = getDeckTexture(deckColor, edgeColor).clone();
    deckTex.needsUpdate = true;
    deckTex.repeat.set(Math.max(1, Math.round(w / 6)), Math.max(1, Math.round(d / 6)));

    const topMat = new THREE.MeshStandardMaterial({
      map: deckTex,
      roughness: slippery ? 0.24 : 0.72,
      metalness: slippery ? 0.16 : 0.08,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      map: getConcreteWallTexture("#2b3340"),
      roughness: 0.78,
      metalness: 0.25,
    });

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
      sideMat,
      sideMat,
      topMat,
      STEEL_MAT,
      sideMat,
      sideMat,
    ]);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;

    if (slopeZ !== 0) {
      mesh.rotation.x = Math.atan2(slopeZ, d);
    }
    this.group.add(mesh);

    // Steel bumper trim framing non-sloped platforms
    if (slopeZ === 0) {
      const bumper = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.28, 0.22, d + 0.28),
        STEEL_MAT
      );
      bumper.position.set(x, y + h * 0.5 - 0.14, z);
      this.group.add(bumper);
      if (withPilings) this._addSupportPilings(x, y + h * 0.5, z, w, d);
    }

    const boxObj = {
      x,
      y,
      z,
      w,
      h,
      d,
      topY: y + h * 0.5,
      slopeZ,
      slippery,
      mesh,
    };
    this.boxes.push(boxObj);

    if (isCheckpoint) {
      // Sleek broadcast checkpoint beacon stanchions (emerald LED strip)
      const ledMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
      for (const sx of [-w * 0.46, w * 0.46]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.28), STEEL_MAT);
        post.position.set(x + sx, y + h * 0.5 + 1.7, z);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.32), ledMat);
        strip.position.set(x + sx, y + h * 0.5 + 2.0, z);
        this.group.add(post, strip);
      }
      this.checkpoints.push({ x, y: y + h * 0.5 + 0.1, z });
    }
    return boxObj;
  }

  addTurntable(x, topY, z, radius, rotSpeed = 1.15) {
    const h = 1.4;
    const discGroup = new THREE.Group();
    discGroup.position.set(x, topY - h * 0.5, z);

    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius + 0.25, h, 32),
      new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.45, metalness: 0.4 })
    );
    mesh.receiveShadow = true;
    discGroup.add(mesh);

    // Hazard-chevron outer rim + brushed radial grip ribs
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.55, radius, 32),
      new THREE.MeshStandardMaterial({ map: getHazardStripeTexture(), roughness: 0.55 })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = h * 0.5 + 0.02;
    discGroup.add(rim);

    const ribMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.55 });
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.75, 0.06, 0.45), ribMat);
      rib.position.y = h * 0.5 + 0.03;
      rib.rotation.y = (i * Math.PI) / 4;
      discGroup.add(rib);
    }

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 0.65, 16), STEEL_MAT);
    hub.position.y = h * 0.5 + 0.32;
    discGroup.add(hub);

    // Steel submerged drive shaft
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, topY + 2, 12), STEEL_MAT);
    shaft.position.set(x, topY * 0.5 - 1.2, z);
    this.group.add(shaft, discGroup);

    const cyl = { x, z, topY, radius, rotSpeed, mesh: discGroup, angle: 0 };
    this.cylinders.push(cyl);
    return cyl;
  }

  // Real Steel Box-Truss Broadcast Gantry Arch!
  addArch(x, baseY, z, width, text, accentHex = "#dc2626") {
    const h = 10.2;
    const colGeo = new THREE.BoxGeometry(0.65, h, 0.65);
    const leftP = new THREE.Mesh(colGeo, STEEL_MAT);
    leftP.position.set(x - width * 0.5, baseY + h * 0.5, z);
    const rightP = new THREE.Mesh(colGeo, STEEL_MAT);
    rightP.position.set(x + width * 0.5, baseY + h * 0.5, z);

    // Cross-beam truss + crisp broadcast LED scoreboard sign
    const truss = new THREE.Mesh(new THREE.BoxGeometry(width + 1.4, 0.55, 0.65), STEEL_MAT);
    truss.position.set(x, baseY + h + 0.2, z);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(width + 1.8, 2.0, 0.85),
      new THREE.MeshBasicMaterial({ map: makeArchSign(text, accentHex) })
    );
    sign.position.set(x, baseY + h + 0.1, z);
    this.group.add(leftP, rightP, truss, sign);
  }

  addFinishPlatform(x, topY, z, w = 14, d = 12) {
    this.addBox({ x, y: topY - 1.0, z, w, h: 2.0, d, deckColor: "#141b26", edgeColor: "#10b981" });
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.6, 0.06, 2.2),
      new THREE.MeshStandardMaterial({ map: makeCheckerTexture(), roughness: 0.6 })
    );
    strip.position.set(x, topY + 0.03, z + d * 0.3);
    this.group.add(strip);

    // Heavy Brushed-Steel Finish Buzzer Pedestal + Illuminated Crimson Slam Pad
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.35, 0.72, 24), STEEL_MAT);
    base.position.set(x, topY + 0.36, z - 1.2);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.88, 0.25, 24), CHROME_MAT);
    collar.position.set(x, topY + 0.78, z - 1.2);
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(1.52, 1.6, 0.42, 24),
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x7f1d1d,
        roughness: 0.22,
        metalness: 0.15,
      })
    );
    btn.position.set(x, topY + 1.02, z - 1.2);
    this.group.add(base, collar, btn);
    this.addArch(x, topY, z + d * 0.3, w, "FINISH BUZZER", "#10b981");

    this.finishBuzzer = { x, y: topY, z: z - 1.2, r: 3.8, btnMesh: btn };
    this.finishZ = z - 1.2;
  }

  // Iconic Realistic Glossy Marine-Vinyl BIG RED BALL on Steel Hydraulic Stanchion!
  addBigRedBall(x, y, z, r = 2.25) {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(r, 24, 18),
      new THREE.MeshStandardMaterial({
        map: getVinylBallTexture(),
        roughness: 0.16,
        metalness: 0.08,
      })
    );
    ball.castShadow = true;
    ball.receiveShadow = true;
    g.add(ball);

    // Heavy bolted steel mounting collar & submerged pylon
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.4, 14), STEEL_MAT);
    collar.position.y = -r + 0.15;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, y + 2.0, 12), STEEL_MAT);
    stem.position.y = -(y * 0.5 + 0.9);
    g.add(collar, stem);

    // Subtle matte white grip target ring at zenith
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.78, 20),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = r + 0.03;
    g.add(ring);

    this.group.add(g);
    this.redBalls.push({ x, y, z, r, mesh: g, squish: 0 });
  }

  // Heavy Industrial Steel Truss + Black/Amber Wrecking Bag Pendulum
  addPendulum(pivotX, pivotY, pivotZ, len, amp, freq, phase, ballR = 1.45) {
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(16, 0.65, 0.65), STEEL_MAT);
    topBar.position.set(pivotX, pivotY, pivotZ);
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.65, pivotY + 2, 0.65), STEEL_MAT);
    pL.position.set(pivotX - 7.8, pivotY * 0.5, pivotZ);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.65, pivotY + 2, 0.65), STEEL_MAT);
    pR.position.set(pivotX + 7.8, pivotY * 0.5, pivotZ);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 10), CHROME_MAT);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(pivotX, pivotY, pivotZ);
    this.group.add(topBar, pL, pR, hub);

    const arm = new THREE.Group();
    arm.position.set(pivotX, pivotY, pivotZ);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 8), CHROME_MAT);
    cable.position.y = -len * 0.5;
    const bag = new THREE.Mesh(
      new THREE.SphereGeometry(ballR, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.45, metalness: 0.15 })
    );
    bag.position.y = -len;
    bag.castShadow = true;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(ballR + 0.03, ballR + 0.03, 0.62, 18),
      new THREE.MeshStandardMaterial({ map: getHazardStripeTexture(), roughness: 0.45 })
    );
    band.position.y = -len;
    arm.add(cable, bag, band);
    this.group.add(arm);

    this.pendulums.push({
      pivotX,
      pivotY,
      pivotZ,
      len,
      amp,
      freq,
      phase,
      ballR,
      mesh: arm,
      curX: pivotX,
      curY: pivotY - len,
      curZ: pivotZ,
    });
  }

  // Pneumatic Chrome Hydraulic Boxing Ram + Strobe Warning Beacon
  addPunchGlove(wallX, y, z, side, reach, cycle, offset) {
    // Dark recessed steel port in the wall
    const port = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 14), RUBBER_BLACK);
    port.rotation.z = Math.PI / 2;
    port.position.set(wallX + side * 0.15, y, z);
    this.group.add(port);

    const gloveGroup = new THREE.Group();
    gloveGroup.position.set(wallX, y, z);

    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, reach + 0.9, 12), CHROME_MAT);
    piston.rotation.z = Math.PI / 2;
    piston.position.x = -side * (reach * 0.5 + 0.2);

    const pad = new THREE.Mesh(
      new THREE.SphereGeometry(0.86, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.32, metalness: 0.1 })
    );
    pad.scale.set(1.22, 0.94, 1.02);
    pad.castShadow = true;

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.45, 12), RUBBER_BLACK);
    cuff.rotation.z = Math.PI / 2;
    cuff.position.x = -side * 0.85;
    gloveGroup.add(piston, pad, cuff);
    this.group.add(gloveGroup);

    const warnMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
    const warnMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.32, 10), warnMat);
    warnMesh.position.set(wallX + side * 0.35, y + 1.38, z);
    this.group.add(warnMesh);

    this.punchGloves.push({
      baseX: wallX,
      y,
      z,
      side,
      reach,
      cycle,
      offset,
      mesh: gloveGroup,
      warnMesh,
      curX: wallX,
      extended: false,
      radius: 1.05,
    });
  }

  addStandardSpawns(baseZ, topY, count = 10) {
    this.spawns = [];
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 5);
      const col = i % 5;
      this.spawns.push({
        x: (col - 2) * 2.1,
        y: topY + 0.1,
        z: baseZ + row * 2.1,
      });
    }
    this.startZ = baseZ;
  }

  build() {
    switch (this.id) {
      case "qualifier":
        this._buildQualifier();
        break;
      case "sweeper":
        this._buildSweeper();
        break;
      case "punchwall":
        this._buildPunchWall();
        break;
      case "doordash":
        this._buildDoorDash();
        break;
      case "rollinglogs":
        this._buildRollingLogs();
        break;
      case "glassbridge":
        this._buildGlassBridge();
        break;
      case "hexdrop":
        this._buildHexDrop();
        break;
      case "wipeoutzone":
        this._buildWipeoutZone();
        break;
      default:
        this._buildQualifier();
    }
    return this;
  }

  // 1. QUALIFIER GAUNTLET (THE BIG RED BALLS)
  _buildQualifier() {
    this.addBox({ x: 0, y: 1.2, z: 12, w: 14, h: 2.4, d: 12, deckColor: "#1e2736", edgeColor: "#e11d48" });
    this.addArch(0, 2.4, 7.5, 14, "BIG RED BALLS", "#dc2626");
    this.addStandardSpawns(11.5, 2.4);
    this.checkpoints.push({ x: 0, y: 2.5, z: 11.5 });

    // Wet Rubber Wrecking-Ball Bridge
    this.addBox({ x: 0, y: 1.2, z: -9, w: 8.5, h: 2.4, d: 28, deckColor: "#2b3340", edgeColor: "#f59e0b", slippery: true });
    this.addPendulum(0, 12.2, -2, 8.6, 0.72, 1.9, 0.0, 1.5);
    this.addPendulum(0, 12.2, -10, 8.6, 0.78, 2.1, 2.1, 1.5);
    this.addPendulum(0, 12.2, -18, 8.6, 0.74, 2.0, 4.2, 1.5);

    this.addBox({ x: 0, y: 1.4, z: -29, w: 12, h: 2.8, d: 9, deckColor: "#1b2433", edgeColor: "#10b981", isCheckpoint: true });

    this.addBigRedBall(-0.9, 2.1, -39.0, 2.25);
    this.addBigRedBall(1.1, 2.35, -45.8, 2.25);
    this.addBigRedBall(-1.0, 2.5, -52.6, 2.25);
    this.addBigRedBall(0.8, 2.35, -59.4, 2.25);

    this.addBox({ x: 0, y: 1.4, z: -69.5, w: 13, h: 2.8, d: 10, deckColor: "#1b2433", edgeColor: "#10b981", isCheckpoint: true });

    this.addTurntable(-2.6, 2.8, -82.5, 6.4, 1.25);
    this.addTurntable(2.6, 2.8, -94.5, 6.4, -1.35);

    this.addFinishPlatform(0, 2.8, -109, 14, 12);
  }

  // 2. SWEEPER ARMS (HYDRAULIC TURRET ARENA)
  _buildSweeper() {
    const cx = 0;
    const cz = -18;
    const topY = 2.6;
    const arenaR = 12.8;

    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(arenaR, arenaR + 0.45, 2.6, 40),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.25 })
    );
    deck.position.set(cx, topY - 1.3, cz);
    deck.receiveShadow = true;
    this.group.add(deck);

    // Matte rubber inner ring + hazard-striped danger rim
    const innerPad = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 12.0, 40),
      new THREE.MeshStandardMaterial({ color: 0x2b3648, roughness: 0.78 })
    );
    innerPad.rotation.x = -Math.PI / 2;
    innerPad.position.set(cx, topY + 0.02, cz);
    const hazardRim = new THREE.Mesh(
      new THREE.RingGeometry(12.0, 12.8, 40),
      new THREE.MeshStandardMaterial({ map: getHazardStripeTexture(), roughness: 0.55 })
    );
    hazardRim.rotation.x = -Math.PI / 2;
    hazardRim.position.set(cx, topY + 0.03, cz);
    this.group.add(innerPad, hazardRim);

    this.cylinders.push({ x: cx, z: cz, topY, radius: arenaR, rotSpeed: 0, mesh: null, angle: 0 });

    // Brushed Steel Hydraulic Center Turret
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.35, 5.2, 20), STEEL_MAT);
    tower.position.set(cx, topY + 2.6, cz);
    const ringSteel = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.45, 20), CHROME_MAT);
    ringSteel.position.set(cx, topY + 1.0, cz);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(1.4, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x450a0a, roughness: 0.25 })
    );
    beacon.position.set(cx, topY + 5.2, cz);
    this.group.add(tower, ringSteel, beacon);

    // Sweeper Arm 1: Padded Crimson Vinyl Low Boom
    const lowGroup = new THREE.Group();
    lowGroup.position.set(cx, topY + 0.62, cz);
    const lowBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, arenaR * 2 + 1.0, 16),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.32, metalness: 0.15 })
    );
    lowBeam.rotation.z = Math.PI / 2;
    lowBeam.castShadow = true;
    lowGroup.add(lowBeam);
    this.group.add(lowGroup);

    // Sweeper Arm 2: Hazard-Amber High Boom
    const highGroup = new THREE.Group();
    highGroup.position.set(cx, topY + 1.62, cz);
    const highBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, arenaR * 2 + 1.0, 16),
      new THREE.MeshStandardMaterial({ map: getHazardStripeTexture(), roughness: 0.38, metalness: 0.2 })
    );
    highBeam.rotation.z = Math.PI / 2;
    highBeam.castShadow = true;
    highGroup.add(highBeam);
    this.group.add(highGroup);

    this.sweepers.push({
      cx, cz, y: topY + 0.62, halfLen: arenaR + 0.5, r: 0.45,
      baseSpeed: 1.05, ramp: 0.032, highBar: false, phaseOffset: 0, mesh: lowGroup, angle: 0,
    });
    this.sweepers.push({
      cx, cz, y: topY + 1.62, halfLen: arenaR + 0.5, r: 0.42,
      baseSpeed: -0.78, ramp: 0.024, highBar: true, phaseOffset: Math.PI * 0.5, mesh: highGroup, angle: Math.PI * 0.5,
    });

    this.spawns = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      this.spawns.push({ x: cx + Math.cos(a) * 8.4, y: topY + 0.1, z: cz + Math.sin(a) * 8.4 });
    }
    this.startZ = cz;
    this.finishZ = cz;
  }

  // 3. SUCKER PUNCH WALL
  _buildPunchWall() {
    this.addBox({ x: 0, y: 1.2, z: 12, w: 14, h: 2.4, d: 12, deckColor: "#1e2736", edgeColor: "#f59e0b" });
    this.addArch(0, 2.4, 7.5, 14, "SUCKER PUNCH WALL", "#d97706");
    this.addStandardSpawns(11.5, 2.4);
    this.checkpoints.push({ x: 0, y: 2.5, z: 11.5 });

    this.addBox({ x: 0.4, y: 1.2, z: -21, w: 4.4, h: 2.4, d: 52, deckColor: "#252f3d", edgeColor: "#f59e0b", slippery: true });
    const wallMat1 = new THREE.MeshStandardMaterial({
      map: getConcreteWallTexture("#353e4d"),
      roughness: 0.72,
      metalness: 0.22,
    });
    const wall1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8.2, 52), wallMat1);
    wall1.position.set(-3.1, 4.6, -21);
    wall1.castShadow = true;
    wall1.receiveShadow = true;
    this.group.add(wall1);

    for (let i = 0; i < 9; i++) {
      this.addPunchGlove(-1.7, 3.55, 0 - i * 5.2, +1, 3.9, 2.7 + (i % 3) * 0.45, i * 0.65);
    }

    this.addBox({ x: 0, y: 1.2, z: -53, w: 12, h: 2.4, d: 10, deckColor: "#1b2433", edgeColor: "#10b981", isCheckpoint: true });

    this.addBox({ x: -0.4, y: 1.2, z: -83, w: 4.2, h: 2.4, d: 46, deckColor: "#252f3d", edgeColor: "#dc2626", slippery: true });
    const wall2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8.2, 46), wallMat1);
    wall2.position.set(3.0, 4.6, -83);
    wall2.castShadow = true;
    this.group.add(wall2);

    for (let i = 0; i < 8; i++) {
      this.addPunchGlove(1.6, 3.55, -63 - i * 5.2, -1, 3.8, 2.5 + (i % 2) * 0.55, i * 0.72 + 0.4);
    }

    this.addFinishPlatform(0, 2.4, -114, 14, 12);
  }

  // 4. FORTRESS DOOR DASH
  _buildDoorDash() {
    this.addBox({ x: 0, y: 1.2, z: 12, w: 16, h: 2.4, d: 12, deckColor: "#1e2736", edgeColor: "#e11d48" });
    this.addArch(0, 2.4, 7.5, 16, "FORTRESS DOOR DASH", "#e11d48");
    this.addStandardSpawns(11.5, 2.4);
    this.checkpoints.push({ x: 0, y: 2.5, z: 11.5 });

    this.addBox({ x: 0, y: 1.2, z: -48, w: 18, h: 2.4, d: 108, deckColor: "#252e3a", edgeColor: "#f59e0b" });

    const wallMat = new THREE.MeshStandardMaterial({
      map: getConcreteWallTexture("#2e3745"),
      roughness: 0.78,
      metalness: 0.25,
    });
    const doorMat = new THREE.MeshStandardMaterial({
      map: getDoorTexture(1),
      roughness: 0.76,
      metalness: 0.08,
    });

    let doorCounter = 0;
    for (let row = 0; row < 6; row++) {
      const wz = -4 - row * 16;
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(18.2, 2.4, 1.25), wallMat);
      topBeam.position.set(0, 7.1, wz);
      topBeam.castShadow = true;
      this.group.add(topBeam);

      for (const px of [-8.6, -4.3, 0, 4.3, 8.6]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.95, 6.2, 1.25), STEEL_MAT);
        pil.position.set(px, 5.2, wz);
        pil.castShadow = true;
        this.group.add(pil);
      }

      const flags = [true, true, false, false];
      for (let i = flags.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [flags[i], flags[j]] = [flags[j], flags[i]];
      }
      if (row >= 4 && this.rng() < 0.45) {
        const idx = flags.indexOf(true);
        if (idx >= 0) flags[idx] = false;
      }

      const rowDoors = [];
      const doorCenters = [-6.45, -2.15, 2.15, 6.45];
      for (let d = 0; d < 4; d++) {
        const dx = doorCenters[d];
        const dMesh = new THREE.Group();
        dMesh.position.set(dx, 4.15, wz);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(3.35, 3.5, 0.36), doorMat);
        panel.castShadow = true;
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.5), CHROME_MAT);
        handle.position.set(1.15, -0.1, 0);
        dMesh.add(panel, handle);
        this.group.add(dMesh);

        rowDoors.push({
          id: `door_${doorCounter++}`,
          x: dx, y: 4.15, z: wz, w: 3.35, h: 3.5,
          breakable: flags[d], broken: false, mesh: dMesh,
        });
      }
      this.doorWalls.push({ z: wz, doors: rowDoors });
    }

    this.addFinishPlatform(0, 2.4, -112, 16, 12);
  }

  // 5. SPINNING LOGS & AVALANCHE
  _buildRollingLogs() {
    this.addBox({ x: 0, y: 1.2, z: 12, w: 14, h: 2.4, d: 12, deckColor: "#1e2736", edgeColor: "#f59e0b" });
    this.addArch(0, 2.4, 7.5, 14, "LOGS & AVALANCHE", "#d97706");
    this.addStandardSpawns(11.5, 2.4);
    this.checkpoints.push({ x: 0, y: 2.5, z: 11.5 });

    const logSpecs = [
      { z: -4, len: 14, r: 2.2, spin: 2.1, col: 0x334155 },
      { z: -20, len: 14, r: 2.2, spin: -2.5, col: 0x7f1d1d },
      { z: -36, len: 14, r: 2.2, spin: 2.8, col: 0x1e3a5f },
    ];
    for (const ls of logSpecs) {
      const lg = new THREE.Group();
      lg.position.set(0, 0.7, ls.z);
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(ls.r, ls.r, ls.len, 22),
        new THREE.MeshStandardMaterial({ color: ls.col, roughness: 0.62, metalness: 0.22 })
      );
      cyl.rotation.x = Math.PI / 2;
      cyl.receiveShadow = true;
      cyl.castShadow = true;
      // Steel grip tread bars
      for (let k = 0; k < 6; k++) {
        const ang = (k * Math.PI) / 3;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, ls.len + 0.08), CHROME_MAT);
        bar.position.set(Math.cos(ang) * ls.r, Math.sin(ang) * ls.r, 0);
        lg.add(bar);
      }
      lg.add(cyl);
      this.group.add(lg);
      this.logs.push({ x: 0, y: 0.7, z: ls.z, radius: ls.r, length: ls.len, spinSpeed: ls.spin, mesh: lg });
    }

    this.addBox({ x: 0, y: 1.4, z: -48, w: 14, h: 2.8, d: 9, deckColor: "#1b2433", edgeColor: "#10b981", isCheckpoint: true });

    this.addBox({ x: 0, y: 7.3, z: -81, w: 13.5, h: 2.0, d: 56, slopeZ: 11.0, deckColor: "#1f2733", edgeColor: "#f59e0b" });
    for (const sx of [-7.0, 7.0]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.4, 56), STEEL_MAT);
      r.position.set(sx, 8.8, -81);
      r.rotation.x = Math.atan2(11.0, 56);
      this.group.add(r);
    }

    const lanes = [-4.6, -1.6, 1.6, 4.6];
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.86, metalness: 0.12 });
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55, metalness: 0.2 });
    for (let i = 0; i < 7; i++) {
      const bMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65, 1), i % 2 === 0 ? rockMat : coreMat);
      bMesh.castShadow = true;
      this.group.add(bMesh);
      this.boulders.push({
        laneX: lanes[i % lanes.length],
        startZ: -109, endZ: -52, startY: 14.0, endY: 3.0,
        speed: 14.5 + (i % 3) * 2.2, offset: i * 1.15, r: 1.65, mesh: bMesh,
        curX: lanes[i % lanes.length], curY: 14.0, curZ: -109,
      });
    }

    this.addFinishPlatform(0, 13.8, -115, 14, 12);
  }

  // 6. GLASS BRIDGE OF DOOM (ARCHITECTURAL SUSPENSION STEEL + TEMPERED GLASS)
  _buildGlassBridge() {
    const deckY = 5.4;
    this.addBox({ x: 0, y: deckY - 1.2, z: 12, w: 14, h: 2.4, d: 12, deckColor: "#18202c", edgeColor: "#0ea5e9" });
    this.addArch(0, deckY, 7.5, 14, "GLASS BRIDGE", "#0284c7");
    this.addStandardSpawns(11.5, deckY);
    this.checkpoints.push({ x: 0, y: deckY + 0.1, z: 11.5 });

    // Dark steel suspension I-beams + tall side stanchions
    for (const rx of [-4.4, -0.25, 0.25, 4.4]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 54), STEEL_MAT);
      beam.position.set(rx, deckY - 0.25, -23);
      this.group.add(beam);
    }
    for (let pz = 4; pz >= -48; pz -= 13) {
      for (const sx of [-4.4, 4.4]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, deckY + 2, 8), STEEL_MAT);
        leg.position.set(sx, deckY * 0.5 - 1, pz);
        this.group.add(leg);
      }
    }

    let tid = 0;
    for (let row = 0; row < 9; row++) {
      const z = 1.5 - row * 5.6;
      const leftSafe = this.rng() < 0.5;
      for (let side = 0; side < 2; side++) {
        const x = side === 0 ? -2.35 : 2.35;
        const safe = side === 0 ? leftSafe : !leftSafe;
        const mat = new THREE.MeshStandardMaterial({
          color: 0x94d2e8,
          transparent: true,
          opacity: 0.48,
          roughness: 0.08,
          metalness: 0.25,
        });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.22, 4.2), mat);
        mesh.position.set(x, deckY - 0.11, z);
        this.group.add(mesh);

        this.glassTiles.push({
          id: `glass_${tid++}`,
          x, y: deckY, z, w: 3.6, d: 4.2, safe, broken: false, revealed: false, mesh,
        });
      }
    }

    this.addFinishPlatform(0, deckY, -56, 14, 12);
  }

  // 7. HEX-DROP ARENA (TACTICAL COMPOSITE HEX DECKS)
  _buildHexDrop() {
    const layers = [
      { y: 8.6, color: 0x2d3a4b, radiusRings: 3 },
      { y: 3.4, color: 0x3b2c3f, radiusRings: 3 },
    ];
    const hexR = 2.15;
    const dx = hexR * 1.82;
    const dz = hexR * 1.58;
    const hexGeo = new THREE.CylinderGeometry(hexR * 0.94, hexR * 0.94, 0.48, 6);

    let hid = 0;
    const topTiles = [];
    for (let li = 0; li < layers.length; li++) {
      const lay = layers[li];
      const R = lay.radiusRings;
      for (let q = -R; q <= R; q++) {
        for (let r = -R; r <= R; r++) {
          if (Math.abs(q + r) > R) continue;
          const x = (q + r * 0.5) * dx;
          const z = -18 + r * dz;
          const mat = new THREE.MeshStandardMaterial({
            color: lay.color,
            roughness: 0.52,
            metalness: 0.35,
          });
          const mesh = new THREE.Mesh(hexGeo, mat);
          mesh.position.set(x, lay.y - 0.24, z);
          mesh.receiveShadow = true;
          this.group.add(mesh);

          const tile = {
            id: `hex_${hid++}`,
            x, y: lay.y, z, r: hexR * 0.95,
            baseColor: lay.color, state: "solid", timer: 0, mesh,
          };
          this.hexTiles.push(tile);
          if (li === 0) topTiles.push(tile);
        }
      }
    }

    this.spawns = [];
    const ringTiles = topTiles.filter((t) => Math.hypot(t.x, t.z + 18) > 4.5);
    for (let i = 0; i < 10; i++) {
      const tile = ringTiles[(i * 3) % ringTiles.length] || topTiles[0];
      this.spawns.push({ x: tile.x, y: tile.y + 0.12, z: tile.z });
    }
    this.startZ = -18;
    this.finishZ = -18;
  }

  // 8. THE WIPEOUT ZONE FINALE (PRIME-TIME TWILIGHT MEGA COURSE)
  _buildWipeoutZone() {
    this.addBox({ x: 0, y: 2.2, z: 14, w: 14, h: 2.4, d: 12, deckColor: "#141c2b", edgeColor: "#dc2626" });
    this.addArch(0, 3.4, 9.5, 14, "THE WIPEOUT ZONE", "#dc2626");
    this.addStandardSpawns(13.5, 3.4);
    this.checkpoints.push({ x: 0, y: 3.5, z: 13.5 });

    this.addBigRedBall(-1.1, 2.4, -0.5, 2.25);
    this.addBigRedBall(1.2, 2.6, -7.3, 2.25);
    this.addBigRedBall(-0.8, 2.5, -14.1, 2.25);

    this.addBox({ x: 0, y: 1.5, z: -24, w: 11, h: 3.0, d: 9, deckColor: "#182132", edgeColor: "#10b981", isCheckpoint: true });
    this.addBox({ x: 0.4, y: 1.5, z: -43, w: 4.4, h: 3.0, d: 29, deckColor: "#222b3a", edgeColor: "#f59e0b", slippery: true });
    const pWall = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 7.6, 29),
      new THREE.MeshStandardMaterial({ map: getConcreteWallTexture("#283140"), roughness: 0.72, metalness: 0.28 })
    );
    pWall.position.set(-3.0, 4.8, -43);
    this.group.add(pWall);
    for (let i = 0; i < 5; i++) {
      this.addPunchGlove(-1.7, 3.9, -32 - i * 5.4, +1, 3.8, 2.45 + (i % 2) * 0.4, i * 0.7);
    }

    this.addBox({ x: 0, y: 1.5, z: -62.5, w: 11, h: 3.0, d: 9, deckColor: "#182132", edgeColor: "#10b981", isCheckpoint: true });
    this.addTurntable(0, 3.0, -76.5, 7.8, 0.95);
    const swGroup = new THREE.Group();
    swGroup.position.set(0, 3.65, -76.5);
    const swBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 16.0, 14),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.3, metalness: 0.2 })
    );
    swBeam.rotation.z = Math.PI / 2;
    swGroup.add(swBeam);
    this.group.add(swGroup);
    this.sweepers.push({
      cx: 0, cz: -76.5, y: 3.65, halfLen: 8.0, r: 0.44,
      baseSpeed: -1.35, ramp: 0, highBar: false, phaseOffset: 0, mesh: swGroup, angle: 0,
    });

    this.addBox({ x: 0, y: 1.5, z: -90.5, w: 12, h: 3.0, d: 9, deckColor: "#182132", edgeColor: "#10b981", isCheckpoint: true });

    // Mount Wipeout Asphalt Incline + Heavy Hydraulic Pushers
    this.addBox({ x: 0, y: 6.5, z: -113, w: 11.5, h: 2.0, d: 36, slopeZ: 9.0, deckColor: "#1a2230", edgeColor: "#dc2626" });
    const pusherMat = new THREE.MeshStandardMaterial({ map: getHazardStripeTexture(), roughness: 0.45, metalness: 0.25 });
    for (let i = 0; i < 4; i++) {
      const pz = -100 - i * 8.2;
      const frac = (-95 - pz) / 36;
      const py = 3.0 + frac * 9.0 + 1.1;
      const side = i % 2 === 0 ? 1 : -1;
      const pMesh = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.0, 2.2), pusherMat);
      pMesh.position.set(0, py, pz);
      pMesh.castShadow = true;
      this.group.add(pMesh);
      this.pushers.push({
        baseX: 0, y: py, z: pz, w: 4.2, h: 2.0, d: 2.2,
        amp: 3.6 * side, speed: 1.85 + i * 0.25, phase: i * 1.4, mesh: pMesh, curX: 0,
      });
    }

    this.addFinishPlatform(0, 12.0, -137, 15, 13);
  }

  update(courseTime, dt) {
    for (const c of this.cylinders) {
      if (c.rotSpeed && c.mesh) {
        c.angle = courseTime * c.rotSpeed;
        c.mesh.rotation.y = c.angle;
      }
    }

    for (const b of this.redBalls) {
      if (b.squish > 0) {
        b.squish = Math.max(0, b.squish - dt * 4.5);
        const s = 1 - Math.sin(b.squish * Math.PI) * 0.22;
        const w = 1 + Math.sin(b.squish * Math.PI) * 0.14;
        b.mesh.scale.set(w, s, w);
      }
    }

    for (const p of this.pendulums) {
      const ang = Math.sin(courseTime * p.freq + p.phase) * p.amp;
      p.mesh.rotation.z = ang;
      p.curX = p.pivotX + Math.sin(ang) * p.len;
      p.curY = p.pivotY - Math.cos(ang) * p.len;
      p.curZ = p.pivotZ;
    }

    this.sweeperReverseAlert = false;
    for (const s of this.sweepers) {
      let dir = 1;
      if (this.id === "sweeper") {
        const mod = courseTime % 16;
        if (mod > 10.5 && mod < 12.0) this.sweeperReverseAlert = true;
        if (mod >= 12.0) dir = -1;
      }
      const spd = (s.baseSpeed + Math.sign(s.baseSpeed) * Math.min(1.6, courseTime * s.ramp)) * dir;
      s.angle += spd * dt;
      s.mesh.rotation.y = s.angle;
    }

    for (const g of this.punchGloves) {
      const t = (courseTime + g.offset) % g.cycle;
      let ext = 0;
      let warning = false;
      if (t >= g.cycle - 0.65) warning = true;
      else if (t < 0.18) ext = t / 0.18;
      else if (t < 0.52) ext = 1.0;
      else if (t < 1.02) ext = 1.0 - (t - 0.52) / 0.5;
      g.extended = ext > 0.28;
      g.curX = g.baseX + g.side * ext * g.reach;
      g.mesh.position.x = g.curX;
      g.warnMesh.material.color.setHex(warning ? (Math.floor(courseTime * 16) % 2 === 0 ? 0xf59e0b : 0xef4444) : 0x334155);
    }

    for (const l of this.logs) {
      l.mesh.rotation.z = courseTime * l.spinSpeed;
    }

    for (const b of this.boulders) {
      const dist = Math.abs(b.endZ - b.startZ);
      const travelTime = dist / b.speed;
      const frac = ((courseTime + b.offset) % travelTime) / travelTime;
      b.curZ = b.startZ + (b.endZ - b.startZ) * frac;
      b.curY = b.startY + (b.endY - b.startY) * frac;
      b.curX = b.laneX;
      b.mesh.position.set(b.curX, b.curY, b.curZ);
      b.mesh.rotation.x += b.speed * dt * 0.7;
    }

    for (const p of this.pushers) {
      p.curX = p.baseX + Math.sin(courseTime * p.speed + p.phase) * p.amp;
      p.mesh.position.x = p.curX;
    }

    for (const h of this.hexTiles) {
      if (h.state === "shaking") {
        h.timer -= dt;
        h.mesh.position.x = h.x + Math.sin(courseTime * 55) * 0.11;
        h.mesh.material.color.setHex(Math.floor(courseTime * 20) % 2 === 0 ? 0xdc2626 : 0xf59e0b);
        if (h.timer <= 0) {
          h.state = "gone";
          h.mesh.visible = false;
        }
      }
    }

    if (this.finishBuzzer && this.finishBuzzer.btnMesh) {
      const s = 1 + Math.sin(courseTime * 5.5) * 0.03;
      this.finishBuzzer.btnMesh.scale.set(s, 1, s);
    }
  }

  breakDoor(doorId, arena) {
    for (const wall of this.doorWalls) {
      for (const d of wall.doors) {
        if (d.id === doorId && !d.broken) {
          d.broken = true;
          d.mesh.visible = false;
          if (arena) {
            arena.spawnBurst(d.x, d.y, d.z, 20, [0x9ca3af, 0xd6c7b2, 0x6b4c32], 8.5, 6.5, 22, 0.85);
          }
          return true;
        }
      }
    }
    return false;
  }

  revealGlass(tileId, arena) {
    const t = this.glassTiles.find((g) => g.id === tileId);
    if (!t || t.revealed) return null;
    t.revealed = true;
    if (t.safe) {
      t.mesh.material.color.setHex(0x10b981);
      t.mesh.material.opacity = 0.72;
      return "safe";
    } else {
      t.broken = true;
      t.mesh.visible = false;
      if (arena) {
        arena.spawnBurst(t.x, t.y, t.z, 24, [0xe0f2fe, 0x7dd3fc, 0xffffff], 7.5, 4.5, 24, 0.9);
      }
      return "trap";
    }
  }

  triggerHexTile(tileId) {
    const h = this.hexTiles.find((x) => x.id === tileId);
    if (!h || h.state !== "solid") return false;
    h.state = "shaking";
    h.timer = 0.65;
    return true;
  }

  dispose() {
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
  }
}

export function createCourse(roundId, seed) {
  return new CourseBuilder(roundId, seed).build();
}

export function createPodiumStage() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(11.5, 12.2, 2.2, 32),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.4 })
  );
  base.position.set(0, 1.1, 0);
  base.receiveShadow = true;
  g.add(base);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(10.8, 11.4, 32),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 2.22, 0);
  g.add(ring);

  const specs = [
    { x: 0, h: 3.1, col: 0xd4af37 },
    { x: -3.6, h: 2.1, col: 0x94a3b8 },
    { x: 3.6, h: 1.4, col: 0xb45309 },
  ];
  const spots = [];
  for (const s of specs) {
    const ped = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, s.h, 3.0),
      new THREE.MeshStandardMaterial({ color: s.col, roughness: 0.28, metalness: 0.72 })
    );
    ped.position.set(s.x, 2.2 + s.h * 0.5, 0);
    ped.castShadow = true;
    ped.receiveShadow = true;
    g.add(ped);
    spots.push({ x: s.x, y: 2.2 + s.h + 0.05, z: 0 });
  }

  const pL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 10, 0.6), STEEL_MAT);
  pL.position.set(-8.2, 7.0, -4.5);
  const pR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 10, 0.6), STEEL_MAT);
  pR.position.set(8.2, 7.0, -4.5);
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(18, 2.4, 0.9),
    new THREE.MeshBasicMaterial({ map: makeArchSign("WIPEOUT CHAMPION", "#d97706") })
  );
  top.position.set(0, 11.4, -4.5);
  g.add(pL, pR, top);

  return { group: g, spots };
}
