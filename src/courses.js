// Wipeout Royale 3D — All 8 Iconic Obstacle Courses + Victory Podium
// Deterministic hazard physics synced across Solo & Multiplayer via (roundSeed, courseTime).
import * as THREE from "./vendor/three.module.js";

// Deterministic PRNG (Mulberry32) so all multiplayer clients share identical Doors & Glass tiles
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
    subtitle: "Dodge wrecking balls, bounce across the 4 Big Red Balls & slam the Buzzer!",
    tip: "Jump onto the center of each Big Red Ball — let the BOING carry you!",
    isSurvival: false,
    mood: "day",
  },
  sweeper: {
    id: "sweeper",
    title: "THE SWEEPER ARMS",
    badge: "SURVIVAL",
    subtitle: "Jump the RED Low Bar, Dive [SHIFT/E] under the YELLOW High Bar — stay dry!",
    tip: "Watch for REVERSE warnings — last contestant standing wins!",
    isSurvival: true,
    mood: "day",
  },
  punchwall: {
    id: "punchwall",
    title: "SUCKER PUNCH WALL",
    badge: "RACE",
    subtitle: "Sprint the narrow wet ledge while 16 giant boxing gloves try to launch you!",
    tip: "Yellow flashing lamps warn 0.65s before a glove punches out!",
    isSurvival: false,
    mood: "day",
  },
  doordash: {
    id: "doordash",
    title: "TAKESHI'S DOOR DASH",
    badge: "RACE",
    subtitle: "Smash through Styrofoam doors — avoid the Solid Wood traps!",
    tip: "Use [SHIFT/E] Dive-Dash to smash through fast or follow a rival's path!",
    isSurvival: false,
    mood: "day",
  },
  rollinglogs: {
    id: "rollinglogs",
    title: "SPINNING LOGS & AVALANCHE",
    badge: "RACE",
    subtitle: "Balance across spinning foam logs, then dodge rolling boulders up the peak!",
    tip: "Counter-steer against each log's spin, then weave between red boulders!",
    isSurvival: false,
    mood: "day",
  },
  glassbridge: {
    id: "glassbridge",
    title: "GLASS BRIDGE OF DOOM",
    badge: "RACE",
    subtitle: "9 pairs of sky-high glass panes: one Tempered, one Trap!",
    tip: "Green tiles are proven safe — gamble for the lead or trail behind!",
    isSurvival: false,
    mood: "day",
  },
  hexdrop: {
    id: "hexdrop",
    title: "HEX-DROP LAKE",
    badge: "SURVIVAL",
    subtitle: "Every foam hex tile collapses 0.65s after you step on it — two decks high!",
    tip: "Keep moving and hop between islands — fall from Top Deck to Lower Deck!",
    isSurvival: true,
    mood: "day",
  },
  wipeoutzone: {
    id: "wipeoutzone",
    title: "THE WIPEOUT ZONE FINALE",
    badge: "FINALE",
    subtitle: "Twilight Grand Finale: Red Balls, Sucker Punches, Sweeper & Mount Wipeout!",
    tip: "Everything combined! Stay composed on Mount Wipeout to hit the Grand Buzzer!",
    isSurvival: false,
    mood: "sunset",
  },
};

function makeArchTexture(title, color = "#ff1f4b") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = "#ffe600";
  ctx.fillRect(0, 0, 512, 14);
  ctx.fillRect(0, 114, 512, 14);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 48px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeCheckerTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#ffffff" : "#111827";
      ctx.fillRect(x * 32, y * 32, 32, 32);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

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
    this.cylinders = []; // Circular walkable decks (turntables / sweeper arena)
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

  addBox(opts) {
    const {
      x = 0,
      y = 1.2,
      z = 0,
      w = 10,
      h = 2.0,
      d = 10,
      color = 0x2563eb,
      trimColor = 0xffe600,
      slopeZ = 0, // height change from +z edge to -z edge
      slippery = false,
      conveyorX = 0,
      isCheckpoint = false,
    } = opts;

    const mat = new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;

    if (slopeZ !== 0) {
      const ang = Math.atan2(slopeZ, d);
      mesh.rotation.x = ang;
    }
    this.group.add(mesh);

    if (trimColor && slopeZ === 0) {
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.25, 0.28, d + 0.25),
        new THREE.MeshLambertMaterial({ color: trimColor })
      );
      trim.position.set(x, y + h * 0.5 - 0.16, z);
      this.group.add(trim);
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
      conveyorX,
      mesh,
    };
    this.boxes.push(boxObj);

    if (isCheckpoint) {
      // Glowing checkpoint stripe + flag posts
      const flagMat = new THREE.MeshLambertMaterial({ color: 0x00e676 });
      const poleMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
      for (const sx of [-w * 0.45, w * 0.45]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.6, 8), poleMat);
        pole.position.set(x + sx, y + h * 0.5 + 1.8, z);
        const flag = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.12), flagMat);
        flag.position.set(x + sx + (sx > 0 ? -0.55 : 0.55), y + h * 0.5 + 3.2, z);
        this.group.add(pole, flag);
      }
      this.checkpoints.push({ x, y: y + h * 0.5 + 0.1, z });
    }
    return boxObj;
  }

  addTurntable(x, topY, z, radius, rotSpeed = 1.15, color = 0xf59e0b) {
    const h = 1.6;
    const discGroup = new THREE.Group();
    discGroup.position.set(x, topY - h * 0.5, z);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius + 0.3, h, 24),
      new THREE.MeshLambertMaterial({ color })
    );
    mesh.receiveShadow = true;
    discGroup.add(mesh);

    // Visual spinning stripes so players clearly feel rotation!
    const stripeMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.85, 0.1, 0.7), stripeMat);
      s.position.y = h * 0.5 + 0.02;
      s.rotation.y = (i * Math.PI) / 4;
      discGroup.add(s);
    }
    // Center bumper dome
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.3, 0.8, 14),
      new THREE.MeshLambertMaterial({ color: 0xff1f4b })
    );
    hub.position.y = h * 0.5 + 0.4;
    discGroup.add(hub);

    this.group.add(discGroup);
    const cyl = { x, z, topY, radius, rotSpeed, mesh: discGroup, angle: 0 };
    this.cylinders.push(cyl);
    return cyl;
  }

  addArch(x, baseY, z, width, text, color = "#ff1f4b") {
    const pillarGeo = new THREE.CylinderGeometry(0.55, 0.72, 10.2, 10);
    const pillarMat = new THREE.MeshLambertMaterial({ color: 0xffe600 });
    const leftP = new THREE.Mesh(pillarGeo, pillarMat);
    leftP.position.set(x - width * 0.5, baseY + 5.1, z);
    const rightP = new THREE.Mesh(pillarGeo, pillarMat);
    rightP.position.set(x + width * 0.5, baseY + 5.1, z);
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(width + 2.2, 2.2, 1.1),
      new THREE.MeshBasicMaterial({ map: makeArchTexture(text, color) })
    );
    beam.position.set(x, baseY + 10.4, z);
    this.group.add(leftP, rightP, beam);
  }

  addFinishPlatform(x, topY, z, w = 14, d = 12) {
    this.addBox({ x, y: topY - 1.0, z, w, h: 2.0, d, color: 0x0f172a, trimColor: 0x00e676 });
    // Checkered line
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.5, 0.08, 2.4),
      new THREE.MeshBasicMaterial({ map: makeCheckerTexture() })
    );
    strip.position.set(x, topY + 0.04, z + d * 0.3);
    this.group.add(strip);

    // Giant Glowing Red Wipeout Finish Buzzer!
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 2.3, 0.8, 18),
      new THREE.MeshLambertMaterial({ color: 0xffe600 })
    );
    ped.position.set(x, topY + 0.4, z - 1.2);
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.65, 0.55, 18),
      new THREE.MeshPhongMaterial({ color: 0xff1744, emissive: 0x660015, shininess: 110 })
    );
    btn.position.set(x, topY + 0.95, z - 1.2);
    this.group.add(ped, btn);
    this.addArch(x, topY, z + d * 0.3, w, "FINISH BUZZER!", "#00c853");

    this.finishBuzzer = { x, y: topY, z: z - 1.2, r: 3.8, btnMesh: btn };
    this.finishZ = z - 1.2;
  }

  addBigRedBall(x, y, z, r = 2.25) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    // Glossy iconic Wipeout Big Red Ball!
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(r, 20, 16),
      new THREE.MeshPhongMaterial({ color: 0xff1133, shininess: 130, specular: 0xffb3c1 })
    );
    ball.castShadow = true;
    ball.receiveShadow = true;
    g.add(ball);

    // Yellow anchor stem into the lake
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.55, y + 1.5, 10),
      new THREE.MeshLambertMaterial({ color: 0xffe600 })
    );
    stem.position.y = -(y * 0.5 + 0.5);
    g.add(stem);

    // Top glossy target ring so players clearly see the sweet-spot!
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.82, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = r + 0.03;
    g.add(ring);

    this.group.add(g);
    this.redBalls.push({ x, y, z, r, mesh: g, squish: 0 });
  }

  addPendulum(pivotX, pivotY, pivotZ, len, amp, freq, phase, ballR = 1.45) {
    // Overhead truss frame
    const frameMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(16, 0.7, 0.7), frameMat);
    topBar.position.set(pivotX, pivotY, pivotZ);
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.7, pivotY + 1, 0.7), frameMat);
    pL.position.set(pivotX - 7.8, pivotY * 0.5, pivotZ);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.7, pivotY + 1, 0.7), frameMat);
    pR.position.set(pivotX + 7.8, pivotY * 0.5, pivotZ);
    this.group.add(topBar, pL, pR);

    const arm = new THREE.Group();
    arm.position.set(pivotX, pivotY, pivotZ);
    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, len, 8),
      new THREE.MeshLambertMaterial({ color: 0x1e293b })
    );
    rope.position.y = -len * 0.5;
    const wreck = new THREE.Mesh(
      new THREE.SphereGeometry(ballR, 14, 12),
      new THREE.MeshPhongMaterial({ color: 0xffe600, shininess: 90 })
    );
    wreck.position.y = -len;
    wreck.castShadow = true;
    // Black hazard band
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(ballR + 0.04, ballR + 0.04, 0.45, 14),
      new THREE.MeshLambertMaterial({ color: 0x111827 })
    );
    band.position.y = -len;
    arm.add(rope, wreck, band);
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

  addPunchGlove(wallX, y, z, side, reach, cycle, offset) {
    // side = +1 punches towards +X, -1 punches towards -X
    const gloveGroup = new THREE.Group();
    gloveGroup.position.set(wallX, y, z);

    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, reach + 0.8, 10),
      new THREE.MeshLambertMaterial({ color: 0xe2e8f0 })
    );
    rod.rotation.z = Math.PI / 2;
    rod.position.x = -side * (reach * 0.5 + 0.2);

    const glove = new THREE.Mesh(
      new THREE.SphereGeometry(0.88, 14, 12),
      new THREE.MeshPhongMaterial({ color: 0xff1744, shininess: 100 })
    );
    glove.scale.set(1.25, 0.95, 1.05);
    glove.castShadow = true;
    gloveGroup.add(rod, glove);
    this.group.add(gloveGroup);

    // Telegraph warning lamp right above glove socket!
    const warnMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
    const warnMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), warnMat);
    warnMesh.position.set(wallX + side * 0.35, y + 1.35, z);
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

  // =========================================================================
  // BUILD ALL 8 COURSES
  // =========================================================================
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

  // 1. QUALIFIER GAUNTLET (THE BIG RED BALLS!)
  _buildQualifier() {
    this.addBox({ x: 0, y: 1.2, z: 12, w: 14, h: 2.4, d: 12, color: 0x0ea5e9, trimColor: 0xffe600 });
    this.addArch(0, 2.4, 7.5, 14, "BIG RED BALLS!", "#ff1f4b");
    this.addStandardSpawns(11.5, 2.4);
    this.checkpoints.push({ x: 0, y: 2.5, z: 11.5 });

    // Section 1: Pendulum Foam Bridge
    this.addBox({ x: 0, y: 1.2, z: -9, w: 8.5, h: 2.4, d: 28, color: 0xf97316, trimColor: 0xffffff, slippery: true });
    this.addPendulum(0, 12.2, -2, 8.6, 0.72, 1.9, 0.0, 1.5);
    this.addPendulum(0, 12.2, -10, 8.6, 0.78, 2.1, 2.1, 1.5);
    this.addPendulum(0, 12.2, -18, 8.6, 0.74, 2.0, 4.2, 1.5);

    // Checkpoint 1 before Big Red Balls
    this.addBox({
      x: 0,
      y: 1.4,
      z: -29,
      w: 12,
      h: 2.8,
      d: 9,
      color: 0x2563eb,
      trimColor: 0x00e676,
      isCheckpoint: true,
    });

    // Section 2: THE 4 ICONIC BIG RED BALLS!
    // Spaced cleanly 6.8 units apart so jumps feel AMAZING!
    this.addBigRedBall(-0.9, 2.1, -39.0, 2.25);
    this.addBigRedBall(1.1, 2.35, -45.8, 2.25);
    this.addBigRedBall(-1.0, 2.5, -52.6, 2.25);
    this.addBigRedBall(0.8, 2.35, -59.4, 2.25);

    // Checkpoint 2 Landing Pad
    this.addBox({
      x: 0,
      y: 1.4,
      z: -69.5,
      w: 13,
      h: 2.8,
      d: 10,
      color: 0x2563eb,
      trimColor: 0x00e676,
      isCheckpoint: true,
    });

    // Section 3: Twin Spinning Turntables
    this.addTurntable(-2.6, 2.8, -82.5, 6.4, 1.25, 0xf59e0b);
    this.addTurntable(2.6, 2.8, -94.5, 6.4, -1.35, 0xec4899);

    // Finish Platform & Giant Red Buzzer
    this.addFinishPlatform(0, 2.8, -109, 14, 12);
  }

  // 2. SWEEPER ARMS (LAST ONE STANDING)
  _buildSweeper() {
    const cx = 0;
    const cz = -18;
    const topY = 2.6;
    const arenaR = 12.8;

    // Circular bright floating arena deck
    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(arenaR, arenaR + 0.5, 2.6, 36),
      new THREE.MeshLambertMaterial({ color: 0x1d4ed8 })
    );
    deck.position.set(cx, topY - 1.3, cz);
    deck.receiveShadow = true;
    this.group.add(deck);

    // Bright colored lane rings
    const ring1 = new THREE.Mesh(
      new THREE.RingGeometry(4.0, 12.2, 36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    ring1.rotation.x = -Math.PI / 2;
    ring1.position.set(cx, topY + 0.02, cz);
    const ring2 = new THREE.Mesh(
      new THREE.RingGeometry(12.2, 12.8, 36),
      new THREE.MeshBasicMaterial({ color: 0xffe600, side: THREE.DoubleSide })
    );
    ring2.rotation.x = -Math.PI / 2;
    ring2.position.set(cx, topY + 0.03, cz);
    this.group.add(ring1, ring2);

    this.cylinders.push({ x: cx, z: cz, topY, radius: arenaR, rotSpeed: 0, mesh: null, angle: 0 });

    // Central Sweeper Machine Tower
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.4, 5.2, 16),
      new THREE.MeshLambertMaterial({ color: 0x111827 })
    );
    tower.position.set(cx, topY + 2.6, cz);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 14, 10),
      new THREE.MeshPhongMaterial({ color: 0xff1f4b, shininess: 100 })
    );
    cap.position.set(cx, topY + 5.2, cz);
    this.group.add(tower, cap);

    // Sweeper Arm 1: RED LOW JUMP BAR (jump over!)
    const lowGroup = new THREE.Group();
    lowGroup.position.set(cx, topY + 0.62, cz);
    const lowBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, arenaR * 2 + 1.0, 14),
      new THREE.MeshPhongMaterial({ color: 0xff1744, shininess: 90 })
    );
    lowBeam.rotation.z = Math.PI / 2;
    lowBeam.castShadow = true;
    lowGroup.add(lowBeam);
    this.group.add(lowGroup);

    // Sweeper Arm 2: YELLOW HIGH DUCK BAR (dive/duck under or dodge!)
    const highGroup = new THREE.Group();
    highGroup.position.set(cx, topY + 1.62, cz);
    const highBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, arenaR * 2 + 1.0, 14),
      new THREE.MeshPhongMaterial({ color: 0xffe600, shininess: 90 })
    );
    highBeam.rotation.z = Math.PI / 2;
    highBeam.castShadow = true;
    highGroup.add(highBeam);
    this.group.add(highGroup);

    this.sweepers.push({
      cx,
      cz,
      y: topY + 0.62,
      halfLen: arenaR + 0.5,
      r: 0.45,
      baseSpeed: 1.05,
      ramp: 0.032,
      highBar: false,
      phaseOffset: 0,
      mesh: lowGroup,
      angle: 0,
    });

    this.sweepers.push({
      cx,
      cz,
      y: topY + 1.62,
      halfLen: arenaR + 0.5,
      r: 0.42,
      baseSpeed: -0.78,
      ramp: 0.024,
      highBar: true,
      phaseOffset: Math.PI * 0.5,
      mesh: highGroup,
      angle: Math.PI * 0.5,
    });

    // Spawn contestants in a ring around the central hub!
    this.spawns = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      this.spawns.push({
        x: cx + Math.cos(a) * 8.4,
        y: topY + 0.1,
        z: cz + Math.sin(a) * 8.4,
      });
    }
    this.startZ = cz;
    this.finishZ = cz;
  }

  // 3. SUCKER PUNCH WALL
  _buildPunchWall() {
    this.addBox({ x: 0, y: 1.2, z: 12, w: 14, h: 2.4, d: 12, color: 0x0ea5e9, trimColor: 0xffe600 });
    this.addArch(0, 2.4, 7.5, 14, "SUCKER PUNCH WALL!", "#f59e0b");
    this.addStandardSpawns(11.5, 2.4);
    this.checkpoints.push({ x: 0, y: 2.5, z: 11.5 });

    // Stretch 1: Narrow slippery ledge + Left Yellow Punch Wall!
    this.addBox({ x: 0.4, y: 1.2, z: -21, w: 4.4, h: 2.4, d: 52, color: 0x38bdf8, trimColor: 0xffffff, slippery: true });
    const wall1 = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 8.2, 52),
      new THREE.MeshLambertMaterial({ color: 0xfacc15 })
    );
    wall1.position.set(-3.1, 4.6, -21);
    wall1.castShadow = true;
    this.group.add(wall1);

    for (let i = 0; i < 9; i++) {
      const gz = 0 - i * 5.2;
      this.addPunchGlove(-1.7, 3.55, gz, +1, 3.9, 2.7 + (i % 3) * 0.45, i * 0.65);
    }

    // Mid-course Checkpoint
    this.addBox({
      x: 0,
      y: 1.2,
      z: -53,
      w: 12,
      h: 2.4,
      d: 10,
      color: 0x2563eb,
      trimColor: 0x00e676,
      isCheckpoint: true,
    });

    // Stretch 2: Right-side Sucker Punch Wall!
    this.addBox({ x: -0.4, y: 1.2, z: -83, w: 4.2, h: 2.4, d: 46, color: 0xec4899, trimColor: 0xffe600, slippery: true });
    const wall2 = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 8.2, 46),
      new THREE.MeshLambertMaterial({ color: 0xff2b5e })
    );
    wall2.position.set(3.0, 4.6, -83);
    wall2.castShadow = true;
    this.group.add(wall2);

    for (let i = 0; i < 8; i++) {
      const gz = -63 - i * 5.2;
      this.addPunchGlove(1.6, 3.55, gz, -1, 3.8, 2.5 + (i % 2) * 0.55, i * 0.72 + 0.4);
    }

    // Finish Platform
    this.addFinishPlatform(0, 2.4, -114, 14, 12);
  }

  // 4. TAKESHI'S CASTLE DOOR DASH
  _buildDoorDash() {
    this.addBox({ x: 0, y: 1.2, z: 12, w: 16, h: 2.4, d: 12, color: 0x0ea5e9, trimColor: 0xffe600 });
    this.addArch(0, 2.4, 7.5, 16, "DOOR DASH!", "#9333ea");
    this.addStandardSpawns(11.5, 2.4);
    this.checkpoints.push({ x: 0, y: 2.5, z: 11.5 });

    // Wide Castle Courtyard Deck
    this.addBox({ x: 0, y: 1.2, z: -48, w: 18, h: 2.4, d: 108, color: 0xf59e0b, trimColor: 0xffffff });

    const wallColors = [0xef4444, 0x3b82f6, 0x10b981, 0xa855f7, 0xf97316, 0xec4899];
    const doorPalette = [0xfef08a, 0xbae6fd, 0xfecdd3, 0xbbf7d0];
    let doorCounter = 0;

    for (let row = 0; row < 6; row++) {
      const wz = -4 - row * 16;
      const wCol = wallColors[row % wallColors.length];
      // Top castle header beam + side walls
      const topBeam = new THREE.Mesh(
        new THREE.BoxGeometry(18.2, 2.6, 1.2),
        new THREE.MeshLambertMaterial({ color: wCol })
      );
      topBeam.position.set(0, 7.2, wz);
      this.group.add(topBeam);

      // Pillars between 4 doors
      const pillarXs = [-8.6, -4.3, 0, 4.3, 8.6];
      const pMat = new THREE.MeshLambertMaterial({ color: wCol });
      for (const px of pillarXs) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 1.2), pMat);
        pil.position.set(px, 5.2, wz);
        this.group.add(pil);
      }

      // Decide 2 breakable & 2 solid doors deterministically from seed!
      const flags = [true, true, false, false];
      for (let i = flags.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [flags[i], flags[j]] = [flags[j], flags[i]];
      }
      // Make last 2 rows slightly harder (only 1 or 2 breakable)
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
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(3.35, 3.5, 0.42),
          new THREE.MeshLambertMaterial({ color: doorPalette[(row + d) % doorPalette.length] })
        );
        panel.castShadow = true;
        // Cute arched wood trim / handle
        const knob = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 8, 6),
          new THREE.MeshLambertMaterial({ color: 0x0f172a })
        );
        knob.position.set(1.1, -0.1, 0.25);
        dMesh.add(panel, knob);
        this.group.add(dMesh);

        rowDoors.push({
          id: `door_${doorCounter++}`,
          x: dx,
          y: 4.15,
          z: wz,
          w: 3.35,
          h: 3.5,
          breakable: flags[d],
          broken: false,
          mesh: dMesh,
        });
      }
      this.doorWalls.push({ z: wz, doors: rowDoors });
    }

    // Mini final jump gap into Finish Platform!
    this.addFinishPlatform(0, 2.4, -112, 16, 12);
  }

  // 5. SPINNING LOGS & ROLLING BOULDERS (AVALANCHE)
  _buildRollingLogs() {
    this.addBox({ x: 0, y: 1.2, z: 12, w: 14, h: 2.4, d: 12, color: 0x0ea5e9, trimColor: 0xffe600 });
    this.addArch(0, 2.4, 7.5, 14, "LOGS & AVALANCHE!", "#f97316");
    this.addStandardSpawns(11.5, 2.4);
    this.checkpoints.push({ x: 0, y: 2.5, z: 11.5 });

    // 3 Giant Counter-Rotating Slippery Foam Logs!
    const logSpecs = [
      { z: -4, len: 14, r: 2.2, spin: 2.1, col: 0xf59e0b },
      { z: -20, len: 14, r: 2.2, spin: -2.5, col: 0xef4444 },
      { z: -36, len: 14, r: 2.2, spin: 2.8, col: 0x10b981 },
    ];
    for (const ls of logSpecs) {
      const lg = new THREE.Group();
      lg.position.set(0, 0.7, ls.z);
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(ls.r, ls.r, ls.len, 18),
        new THREE.MeshLambertMaterial({ color: ls.col })
      );
      cyl.rotation.x = Math.PI / 2;
      cyl.receiveShadow = true;
      cyl.castShadow = true;
      // Stripes to visibly show spinning!
      const stMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      for (let k = 0; k < 4; k++) {
        const ang = (k * Math.PI) / 2;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, ls.len + 0.1), stMat);
        bar.position.set(Math.cos(ang) * ls.r, Math.sin(ang) * ls.r, 0);
        lg.add(bar);
      }
      lg.add(cyl);
      this.group.add(lg);
      this.logs.push({
        x: 0,
        y: 0.7,
        z: ls.z,
        radius: ls.r,
        length: ls.len,
        spinSpeed: ls.spin,
        mesh: lg,
      });
    }

    // Checkpoint before Avalanche Ramp
    this.addBox({
      x: 0,
      y: 1.4,
      z: -48,
      w: 14,
      h: 2.8,
      d: 9,
      color: 0x2563eb,
      trimColor: 0x00e676,
      isCheckpoint: true,
    });

    // Steep Avalanche Ramp climbing from y=2.8 at z=-53 up to y=13.8 at z=-109
    this.addBox({
      x: 0,
      y: 7.3,
      z: -81,
      w: 13.5,
      h: 2.0,
      d: 56,
      slopeZ: 11.0,
      color: 0x334155,
      trimColor: null,
    });
    // Guardrails on ramp sides
    const railMat = new THREE.MeshLambertMaterial({ color: 0xffe600 });
    for (const sx of [-7.0, 7.0]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 56), railMat);
      r.position.set(sx, 8.9, -81);
      r.rotation.x = Math.atan2(11.0, 56);
      this.group.add(r);
    }

    // 7 Giant Rolling Foam Boulders tumbling down the slope!
    const lanes = [-4.6, -1.6, 1.6, 4.6];
    for (let i = 0; i < 7; i++) {
      const bMesh = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.65, 1),
        new THREE.MeshPhongMaterial({ color: i % 2 === 0 ? 0xff224e : 0xffe600, shininess: 65 })
      );
      bMesh.castShadow = true;
      this.group.add(bMesh);
      this.boulders.push({
        laneX: lanes[i % lanes.length],
        startZ: -109,
        endZ: -52,
        startY: 14.0,
        endY: 3.0,
        speed: 14.5 + (i % 3) * 2.2,
        offset: i * 1.15,
        r: 1.65,
        mesh: bMesh,
        curX: lanes[i % lanes.length],
        curY: 14.0,
        curZ: -109,
      });
    }

    // Summit Finish Platform!
    this.addFinishPlatform(0, 13.8, -115, 14, 12);
  }

  // 6. GLASS BRIDGE OF DOOM
  _buildGlassBridge() {
    const deckY = 5.4;
    this.addBox({ x: 0, y: deckY - 1.2, z: 12, w: 14, h: 2.4, d: 12, color: 0x0ea5e9, trimColor: 0xffe600 });
    this.addArch(0, deckY, 7.5, 14, "GLASS BRIDGE!", "#06b6d4");
    this.addStandardSpawns(11.5, deckY);
    this.checkpoints.push({ x: 0, y: deckY + 0.1, z: 11.5 });

    // Twin steel support rails framing the bridge
    const railMat = new THREE.MeshLambertMaterial({ color: 0xf43f5e });
    for (const rx of [-4.4, -0.25, 0.25, 4.4]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.35, 52), railMat);
      beam.position.set(rx, deckY - 0.22, -23);
      this.group.add(beam);
    }

    // 9 Pairs of Glass Tiles
    let tid = 0;
    for (let row = 0; row < 9; row++) {
      const z = 1.5 - row * 5.6;
      const leftSafe = this.rng() < 0.5;
      for (let side = 0; side < 2; side++) {
        const x = side === 0 ? -2.35 : 2.35;
        const safe = side === 0 ? leftSafe : !leftSafe;
        const mat = new THREE.MeshPhongMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 0.62,
          shininess: 140,
        });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.28, 4.2), mat);
        mesh.position.set(x, deckY - 0.14, z);
        this.group.add(mesh);

        this.glassTiles.push({
          id: `glass_${tid++}`,
          x,
          y: deckY,
          z,
          w: 3.6,
          d: 4.2,
          safe,
          broken: false,
          revealed: false,
          mesh,
        });
      }
    }

    // Finish Platform at the end of the sky bridge!
    this.addFinishPlatform(0, deckY, -56, 14, 12);
  }

  // 7. HEX-DROP LAKE (2-LAYER FALLING HONEYCOMB)
  _buildHexDrop() {
    const layers = [
      { y: 8.6, color: 0xfacc15, radiusRings: 3 },
      { y: 3.4, color: 0xec4899, radiusRings: 3 },
    ];
    const hexR = 2.15;
    const dx = hexR * 1.82;
    const dz = hexR * 1.58;
    const hexGeo = new THREE.CylinderGeometry(hexR * 0.94, hexR * 0.94, 0.55, 6);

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
          const mat = new THREE.MeshLambertMaterial({ color: lay.color });
          const mesh = new THREE.Mesh(hexGeo, mat);
          mesh.position.set(x, lay.y - 0.275, z);
          mesh.receiveShadow = true;
          this.group.add(mesh);

          const tile = {
            id: `hex_${hid++}`,
            x,
            y: lay.y,
            z,
            r: hexR * 0.95,
            baseColor: lay.color,
            state: "solid", // solid | shaking | gone
            timer: 0,
            mesh,
          };
          this.hexTiles.push(tile);
          if (li === 0) topTiles.push(tile);
        }
      }
    }

    // Spread spawns across the outer ring of the Top Deck
    this.spawns = [];
    const ringTiles = topTiles.filter((t) => Math.hypot(t.x, t.z + 18) > 4.5);
    for (let i = 0; i < 10; i++) {
      const tile = ringTiles[(i * 3) % ringTiles.length] || topTiles[0];
      this.spawns.push({ x: tile.x, y: tile.y + 0.12, z: tile.z });
    }
    this.startZ = -18;
    this.finishZ = -18;
  }

  // 8. THE WIPEOUT ZONE FINALE (TWILIGHT MEGA COURSE!)
  _buildWipeoutZone() {
    this.addBox({ x: 0, y: 2.2, z: 14, w: 14, h: 2.4, d: 12, color: 0x3b82f6, trimColor: 0x00f5d4 });
    this.addArch(0, 3.4, 9.5, 14, "THE WIPEOUT ZONE!", "#ff006e");
    this.addStandardSpawns(13.5, 3.4);
    this.checkpoints.push({ x: 0, y: 3.5, z: 13.5 });

    // Stage 1: Triple Big Red Balls!
    this.addBigRedBall(-1.1, 2.4, -0.5, 2.25);
    this.addBigRedBall(1.2, 2.6, -7.3, 2.25);
    this.addBigRedBall(-0.8, 2.5, -14.1, 2.25);

    // Checkpoint 1 + Mini Sucker Punch Alley
    this.addBox({
      x: 0,
      y: 1.5,
      z: -24,
      w: 11,
      h: 3.0,
      d: 9,
      color: 0x7c3aed,
      trimColor: 0x00f5d4,
      isCheckpoint: true,
    });
    this.addBox({ x: 0.4, y: 1.5, z: -43, w: 4.4, h: 3.0, d: 29, color: 0x06b6d4, trimColor: 0xffe600, slippery: true });
    const pWall = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 7.6, 29),
      new THREE.MeshLambertMaterial({ color: 0xff006e })
    );
    pWall.position.set(-3.0, 4.8, -43);
    this.group.add(pWall);
    for (let i = 0; i < 5; i++) {
      this.addPunchGlove(-1.7, 3.9, -32 - i * 5.4, +1, 3.8, 2.45 + (i % 2) * 0.4, i * 0.7);
    }

    // Checkpoint 2 + Mini Sweeper Turntable Island!
    this.addBox({
      x: 0,
      y: 1.5,
      z: -62.5,
      w: 11,
      h: 3.0,
      d: 9,
      color: 0x7c3aed,
      trimColor: 0x00f5d4,
      isCheckpoint: true,
    });
    this.addTurntable(0, 3.0, -76.5, 7.8, 0.95, 0xf59e0b);
    const swGroup = new THREE.Group();
    swGroup.position.set(0, 3.65, -76.5);
    const swBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 16.0, 12),
      new THREE.MeshPhongMaterial({ color: 0xff1744, shininess: 100 })
    );
    swBeam.rotation.z = Math.PI / 2;
    swGroup.add(swBeam);
    this.group.add(swGroup);
    this.sweepers.push({
      cx: 0,
      cz: -76.5,
      y: 3.65,
      halfLen: 8.0,
      r: 0.44,
      baseSpeed: -1.35,
      ramp: 0,
      highBar: false,
      phaseOffset: 0,
      mesh: swGroup,
      angle: 0,
    });

    // Checkpoint 3 before Mount Wipeout!
    this.addBox({
      x: 0,
      y: 1.5,
      z: -90.5,
      w: 12,
      h: 3.0,
      d: 9,
      color: 0x7c3aed,
      trimColor: 0x00f5d4,
      isCheckpoint: true,
    });

    // Stage 4: MOUNT WIPEOUT CLIMB with Sliding Foam Pushers!
    this.addBox({
      x: 0,
      y: 6.5,
      z: -113,
      w: 11.5,
      h: 2.0,
      d: 36,
      slopeZ: 9.0,
      color: 0x1e293b,
      trimColor: null,
    });

    for (let i = 0; i < 4; i++) {
      const pz = -100 - i * 8.2;
      const frac = (-95 - pz) / 36;
      const py = 3.0 + frac * 9.0 + 1.1;
      const side = i % 2 === 0 ? 1 : -1;
      const pMesh = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 2.0, 2.2),
        new THREE.MeshPhongMaterial({ color: 0xffe600, shininess: 80 })
      );
      pMesh.position.set(0, py, pz);
      this.group.add(pMesh);
      this.pushers.push({
        baseX: 0,
        y: py,
        z: pz,
        w: 4.2,
        h: 2.0,
        d: 2.2,
        amp: 3.6 * side,
        speed: 1.85 + i * 0.25,
        phase: i * 1.4,
        mesh: pMesh,
        curX: 0,
      });
    }

    // Grand Championship Finish Buzzer at the Summit!
    this.addFinishPlatform(0, 12.0, -137, 15, 13);
  }

  // =========================================================================
  // DETERMINISTIC PER-FRAME HAZARD UPDATE
  // =========================================================================
  update(courseTime, dt) {
    // 1. Turntables
    for (const c of this.cylinders) {
      if (c.rotSpeed && c.mesh) {
        c.angle = courseTime * c.rotSpeed;
        c.mesh.rotation.y = c.angle;
      }
    }

    // 2. Big Red Ball elastic bounce squish recovery
    for (const b of this.redBalls) {
      if (b.squish > 0) {
        b.squish = Math.max(0, b.squish - dt * 4.5);
        const s = 1 - Math.sin(b.squish * Math.PI) * 0.24;
        const w = 1 + Math.sin(b.squish * Math.PI) * 0.16;
        b.mesh.scale.set(w, s, w);
      }
    }

    // 3. Swinging Pendulum Wrecking Balls
    for (const p of this.pendulums) {
      const ang = Math.sin(courseTime * p.freq + p.phase) * p.amp;
      p.mesh.rotation.z = ang;
      p.curX = p.pivotX + Math.sin(ang) * p.len;
      p.curY = p.pivotY - Math.cos(ang) * p.len;
      p.curZ = p.pivotZ;
    }

    // 4. Sweeper Arms (with periodic dramatic Reverse in Sweeper Survival round!)
    this.sweeperReverseAlert = false;
    for (const s of this.sweepers) {
      let dir = 1;
      if (this.id === "sweeper") {
        // Every 14 seconds flip direction for 5 seconds, warn 1.5s beforehand!
        const mod = courseTime % 16;
        if (mod > 10.5 && mod < 12.0) this.sweeperReverseAlert = true;
        if (mod >= 12.0) dir = -1;
      }
      const spd = (s.baseSpeed + Math.sign(s.baseSpeed) * Math.min(1.6, courseTime * s.ramp)) * dir;
      s.angle += spd * dt;
      s.mesh.rotation.y = s.angle;
    }

    // 5. Sucker Punch Wall Boxing Gloves
    for (const g of this.punchGloves) {
      const t = (courseTime + g.offset) % g.cycle;
      // Telegraph: [cycle - 0.65, cycle], Punch out: [0, 0.22], Hold: [0.22, 0.55], Retract: [0.55, 1.05]
      let ext = 0;
      let warning = false;
      if (t >= g.cycle - 0.65) {
        warning = true;
      } else if (t < 0.18) {
        ext = t / 0.18;
      } else if (t < 0.52) {
        ext = 1.0;
      } else if (t < 1.02) {
        ext = 1.0 - (t - 0.52) / 0.5;
      }
      g.extended = ext > 0.28;
      g.curX = g.baseX + g.side * ext * g.reach;
      g.mesh.position.x = g.curX;
      g.warnMesh.material.color.setHex(warning ? (Math.floor(courseTime * 16) % 2 === 0 ? 0xffe600 : 0xff1744) : 0x334155);
    }

    // 6. Spinning Foam Logs
    for (const l of this.logs) {
      l.mesh.rotation.z = courseTime * l.spinSpeed;
    }

    // 7. Rolling Avalanche Boulders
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

    // 8. Mount Wipeout Sliding Pushers
    for (const p of this.pushers) {
      p.curX = p.baseX + Math.sin(courseTime * p.speed + p.phase) * p.amp;
      p.mesh.position.x = p.curX;
    }

    // 9. Hex-Drop Falling Foam Tiles
    for (const h of this.hexTiles) {
      if (h.state === "shaking") {
        h.timer -= dt;
        h.mesh.position.x = h.x + Math.sin(courseTime * 55) * 0.12;
        h.mesh.material.color.setHex(Math.floor(courseTime * 20) % 2 === 0 ? 0xff1744 : 0xffffff);
        if (h.timer <= 0) {
          h.state = "gone";
          h.mesh.visible = false;
        }
      }
    }

    // 10. Finish buzzer gentle pulse
    if (this.finishBuzzer && this.finishBuzzer.btnMesh) {
      const s = 1 + Math.sin(courseTime * 6) * 0.04;
      this.finishBuzzer.btnMesh.scale.set(s, 1, s);
    }
  }

  // Synchronized world event handlers (both local & multiplayer)
  breakDoor(doorId, arena) {
    for (const wall of this.doorWalls) {
      for (const d of wall.doors) {
        if (d.id === doorId && !d.broken) {
          d.broken = true;
          d.mesh.visible = false;
          if (arena) {
            arena.spawnBurst(d.x, d.y, d.z, 18, [0xffffff, 0xfef08a, 0xbae6fd], 8.5, 6.5, 22, 0.85);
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
      t.mesh.material.color.setHex(0x00e676);
      t.mesh.material.opacity = 0.85;
      return "safe";
    } else {
      t.broken = true;
      t.mesh.visible = false;
      if (arena) {
        arena.spawnBurst(t.x, t.y, t.z, 22, [0xa5f3fc, 0xffffff, 0x38bdf8], 7.5, 4.5, 24, 0.9);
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
  // Floating grand stage over the sunlit lake
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(11.5, 12.2, 2.2, 28),
    new THREE.MeshLambertMaterial({ color: 0x0f172a })
  );
  base.position.set(0, 1.1, 0);
  base.receiveShadow = true;
  g.add(base);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(10.6, 11.4, 28),
    new THREE.MeshBasicMaterial({ color: 0xffe600, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 2.22, 0);
  g.add(ring);

  // 1st (Gold), 2nd (Silver), 3rd (Bronze) Pedestals
  const specs = [
    { x: 0, h: 3.2, col: 0xffd700 },
    { x: -3.6, h: 2.2, col: 0xcbd5e1 },
    { x: 3.6, h: 1.5, col: 0xd97706 },
  ];
  const spots = [];
  for (const s of specs) {
    const ped = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, s.h, 3.0),
      new THREE.MeshPhongMaterial({ color: s.col, shininess: 100 })
    );
    ped.position.set(s.x, 2.2 + s.h * 0.5, 0);
    ped.castShadow = true;
    ped.receiveShadow = true;
    g.add(ped);
    spots.push({ x: s.x, y: 2.2 + s.h + 0.05, z: 0 });
  }

  // Giant Championship Arch behind podium
  const pillarMat = new THREE.MeshLambertMaterial({ color: 0xff1f4b });
  const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 9, 10), pillarMat);
  pL.position.set(-8.2, 6.5, -4.5);
  const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 9, 10), pillarMat);
  pR.position.set(8.2, 6.5, -4.5);
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(18, 2.6, 1.0),
    new THREE.MeshBasicMaterial({ map: makeArchTexture("WIPEOUT CHAMPION!", "#ff1f4b") })
  );
  top.position.set(0, 10.6, -4.5);
  g.add(pL, pR, top);

  return { group: g, spots };
}
