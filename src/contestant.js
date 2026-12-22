// Wipeout Royale 3D — Realistic Sculpted 3D Human Athletes
// Inspired by Champion Games realistic athletic anatomy & sportswear kit.
// Local coordinate convention: Forward = +Z, Up = +Y, Feet soles at y = 0 (~1.92m athletic adult).
// Strict Performance: Shared Lathe/Organic geometries, MeshStandardMaterial PBR, ZERO PointLights!
import * as THREE from "./vendor/three.module.js";

export const SKIN_TONES = [
  "#f1c7a5", // Fair warm
  "#dfaa82", // Light tan
  "#c6895b", // Medium olive/tan
  "#a3673d", // Deep brown
  "#704226", // Rich dark brown
];

const HAIR_COLORS = [
  "#171412", // Jet black
  "#2b1e16", // Espresso
  "#4a3120", // Dark chestnut
  "#734c2c", // Medium brown
  "#a88046", // Athletic sandy blonde
  "#1e2126", // Charcoal black
];

function hashStr(s) {
  let h = 2166136261;
  const str = String(s || "ATHLETE");
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

// =========================================================================
// SHARED ORGANIC ANATOMICAL GEOMETRIES (LatheGeometry — zero blocky boxes!)
// =========================================================================
const GEO = {};
function getGeo(key, factory) {
  if (!GEO[key]) GEO[key] = factory();
  return GEO[key];
}

function makeLathe(pts, segs = 14) {
  const vecs = pts.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
  const g = new THREE.LatheGeometry(vecs, segs);
  g.computeVertexNormals();
  return g;
}

function getOrganicGeos() {
  return {
    // Realistic V-tapered athletic torso (waist -> abs -> ribcage -> chest/pecs -> collarbone)
    torso: getGeo("torso_lathe", () => {
      const g = makeLathe(
        [
          [0.01, 0.0],
          [0.142, 0.01],
          [0.134, 0.08], // athletic waist
          [0.146, 0.17], // lower ribcage
          [0.178, 0.30], // chest / lats
          [0.194, 0.40], // broad upper chest
          [0.174, 0.47], // shoulder line
          [0.085, 0.51], // trapezius to neck
          [0.01, 0.52],
        ],
        18
      );
      g.scale(1.14, 1.0, 0.72); // natural human width-to-depth chest ratio!
      return g;
    }),

    // Sculpted pelvis / athletic compression shorts base
    pelvis: getGeo("pelvis_lathe", () => {
      const g = makeLathe(
        [
          [0.01, -0.10],
          [0.128, -0.08],
          [0.156, -0.01], // hips/glutes
          [0.148, 0.07],
          [0.138, 0.11], // waistband
          [0.01, 0.115],
        ],
        16
      );
      g.scale(1.12, 1.0, 0.78);
      return g;
    }),

    // Muscular sculpted thigh (hip down to knee: y = 0 down to -0.43)
    thigh: getGeo("thigh_lathe", () => {
      const g = makeLathe(
        [
          [0.048, -0.43], // knee base
          [0.056, -0.35],
          [0.073, -0.22], // quadricep swell
          [0.084, -0.09], // upper thigh
          [0.078, 0.0],
          [0.01, 0.02],
        ],
        14
      );
      g.scale(0.96, 1.0, 1.06);
      return g;
    }),

    // Compression shorts leg sleeve covering upper half of thigh
    shortLeg: getGeo("shortleg_lathe", () => {
      const g = makeLathe(
        [
          [0.077, -0.22],
          [0.087, -0.09],
          [0.084, 0.01],
          [0.01, 0.03],
        ],
        14
      );
      g.scale(0.98, 1.0, 1.08);
      return g;
    }),

    // Sculpted calf / gastrocnemius (knee down to ankle: y = 0 down to -0.42)
    calf: getGeo("calf_lathe", () => {
      const g = makeLathe(
        [
          [0.036, -0.42], // slim athletic ankle
          [0.040, -0.33],
          [0.059, -0.17], // calf muscle curve
          [0.058, -0.09],
          [0.050, 0.0],
        ],
        14
      );
      g.scale(0.94, 1.0, 1.05);
      return g;
    }),

    // Short jersey sleeve on upper arm
    sleeve: getGeo("sleeve_lathe", () => {
      return makeLathe(
        [
          [0.056, -0.135],
          [0.062, -0.05],
          [0.065, 0.01],
          [0.01, 0.045],
        ],
        12
      );
    }),

    // Sculpted upper arm / bicep (shoulder down to elbow: y = 0 down to -0.29)
    upperArm: getGeo("uarm_lathe", () => {
      return makeLathe(
        [
          [0.040, -0.29], // elbow
          [0.045, -0.21],
          [0.053, -0.12], // bicep peak
          [0.057, -0.03], // deltoid base
          [0.048, 0.02],
        ],
        12
      );
    }),

    // Sculpted forearm (elbow down to wrist: y = 0 down to -0.26)
    forearm: getGeo("farm_lathe", () => {
      return makeLathe(
        [
          [0.028, -0.26], // wrist
          [0.032, -0.18],
          [0.043, -0.07], // brachioradialis muscle
          [0.041, 0.0],
        ],
        12
      );
    }),

    // Realistic oval cranium + jaw blend
    cranium: getGeo("cranium", () => {
      const g = new THREE.SphereGeometry(0.106, 18, 14);
      g.scale(0.88, 1.06, 0.98);
      return g;
    }),
    jaw: getGeo("jaw", () => {
      const g = new THREE.SphereGeometry(0.082, 14, 10);
      g.scale(0.82, 0.92, 0.92);
      return g;
    }),
    neck: getGeo("neck", () => new THREE.CylinderGeometry(0.052, 0.062, 0.11, 12)),
    jointKnee: getGeo("jknee", () => new THREE.SphereGeometry(0.052, 10, 8)),
    jointElbow: getGeo("jelbow", () => new THREE.SphereGeometry(0.041, 10, 8)),
    handPalm: getGeo("palm", () => {
      const g = new THREE.SphereGeometry(0.042, 10, 8);
      g.scale(0.68, 1.25, 0.95);
      return g;
    }),
    shoeUpper: getGeo("shoe_up", () => {
      const g = new THREE.SphereGeometry(0.062, 12, 10);
      g.scale(0.86, 0.72, 1.85);
      return g;
    }),
    shoeSole: getGeo("shoe_sole", () => {
      const g = new THREE.CylinderGeometry(0.056, 0.059, 0.036, 12);
      g.scale(0.92, 1.0, 2.05);
      return g;
    }),
    sock: getGeo("sock", () => new THREE.CylinderGeometry(0.041, 0.038, 0.09, 10)),
    shadow: getGeo("shadow", () => new THREE.CircleGeometry(0.46, 18)),
  };
}

// Procedural subtle athletic fabric texture (micro-mesh sportswear feel!)
const FABRIC_TEX_CACHE = new Map();
function makeJerseyTexture(hexColor) {
  if (FABRIC_TEX_CACHE.has(hexColor)) return FABRIC_TEX_CACHE.get(hexColor);
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, 128, 128);
  // Subtle athletic diagonal mesh weave & side contour shading
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  for (let y = 0; y < 128; y += 6) {
    ctx.fillRect(0, y, 128, 2);
  }
  // Clean crisp sport stripe along upper chest
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.fillRect(0, 18, 128, 7);
  ctx.fillStyle = "rgba(15,23,42,0.35)";
  ctx.fillRect(0, 26, 128, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  FABRIC_TEX_CACHE.set(hexColor, tex);
  return tex;
}

function makeBibTexture(bibNum, country) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 176;
  const ctx = c.getContext("2d");
  // Crisp paper competition bib (Champion Games style!)
  ctx.fillStyle = "#f7f7f4";
  ctx.fillRect(0, 0, 256, 176);
  // Top athletic header band
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, 256, 36);
  ctx.fillStyle = "#ffe600";
  ctx.font = "900 22px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`WIPEOUT • ${country || "PRO"}`, 128, 19);
  // Bold competition number
  ctx.fillStyle = "#111827";
  ctx.font = "900 104px system-ui, sans-serif";
  ctx.fillText(String(bibNum), 128, 110);
  // Corner pins
  ctx.fillStyle = "#94a3b8";
  for (const [px, py] of [[14, 48], [242, 48], [14, 162], [242, 162]]) {
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeNameSprite(name, country, color, isLocal) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 256, 64);

  const r = 14;
  ctx.fillStyle = isLocal ? "rgba(10, 20, 38, 0.88)" : "rgba(12, 18, 30, 0.76)";
  ctx.beginPath();
  ctx.moveTo(10 + r, 8);
  ctx.lineTo(246 - r, 8);
  ctx.quadraticCurveTo(246, 8, 246, 8 + r);
  ctx.lineTo(246, 56 - r);
  ctx.quadraticCurveTo(246, 56, 246 - r, 56);
  ctx.lineTo(10 + r, 56);
  ctx.quadraticCurveTo(10, 56, 10, 56 - r);
  ctx.lineTo(10, 8 + r);
  ctx.quadraticCurveTo(10, 8, 10 + r, 8);
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = isLocal ? 4 : 2.5;
  ctx.strokeStyle = isLocal ? "#ffe600" : color;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(28, 32, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 21px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(String(name || "ATHLETE").slice(0, 12), 44, 32);

  ctx.fillStyle = "#93e2ff";
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(country || "", 236, 32);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  if (isLocal) {
    sprite.scale.set(1.42, 0.36, 1);
    sprite.position.set(0, 2.38, 0);
  } else {
    sprite.scale.set(1.82, 0.46, 1);
    sprite.position.set(0, 2.48, 0);
  }
  sprite.renderOrder = 20;
  return sprite;
}

export class ContestantMesh {
  constructor({
    id,
    name,
    color = "#ff2b5e",
    country = "IND",
    bib = 1,
    skinTone = null,
    hairStyle = null,
    isLocal = false,
  }) {
    this.id = id;
    this.root = new THREE.Group();
    const G = getOrganicGeos();

    const seed = hashStr(`${name}_${bib}_${country}`);
    const chosenSkin = skinTone || SKIN_TONES[(seed + bib) % SKIN_TONES.length];
    const chosenHair = HAIR_COLORS[(seed >> 2) % HAIR_COLORS.length];
    const chosenStyle = hairStyle !== null && hairStyle !== undefined ? Number(hairStyle) : seed % 3;

    // Realistic PBR Materials (NO glossy plastic toy look!)
    const skinMat = new THREE.MeshStandardMaterial({
      color: chosenSkin,
      roughness: 0.62,
      metalness: 0.03,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: chosenHair,
      roughness: 0.86,
      metalness: 0.02,
    });
    const jerseyMat = new THREE.MeshStandardMaterial({
      map: makeJerseyTexture(color),
      roughness: 0.74,
      metalness: 0.04,
    });
    const shortsMat = new THREE.MeshStandardMaterial({
      color: 0x161d2b, // Sleek charcoal athletic compression shorts
      roughness: 0.78,
      metalness: 0.04,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.52,
      metalness: 0.08,
    });
    const sockMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.82,
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.45,
      metalness: 0.12,
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.55,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.42,
    });
    const eyeWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xfafafa,
      roughness: 0.25,
    });
    const bibMat = new THREE.MeshStandardMaterial({
      map: makeBibTexture(bib, country),
      roughness: 0.72,
      metalness: 0.02,
    });

    // Ground contact shadow disc
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x051424,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.shadowBlob = new THREE.Mesh(G.shadow, shadowMat);
    this.shadowBlob.rotation.x = -Math.PI / 2;
    this.shadowBlob.position.y = 0.03;
    this.root.add(this.shadowBlob);

    // Overall athlete rig scaled cleanly to ~1.98m broadcast visibility
    this.rigScale = new THREE.Group();
    this.rigScale.scale.setScalar(1.06);
    this.root.add(this.rigScale);

    // Hip/Pelvis Root Pivot at y = 0.94 (natural center of mass!)
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.rotation.order = "YXZ";
    this.bodyPivot.position.set(0, 0.94, 0);
    this.rigScale.add(this.bodyPivot);

    // --- PELVIS & ATHLETIC COMPRESSION SHORTS ---
    const pelvis = new THREE.Mesh(G.pelvis, shortsMat);
    pelvis.castShadow = true;
    pelvis.receiveShadow = true;
    this.bodyPivot.add(pelvis);

    const waistStripe = new THREE.Mesh(
      getGeo("waist_band", () => {
        const g = new THREE.CylinderGeometry(0.156, 0.156, 0.032, 16);
        g.scale(1.13, 1, 0.79);
        return g;
      }),
      trimMat
    );
    waistStripe.position.y = 0.095;
    this.bodyPivot.add(waistStripe);

    // --- UPPER BODY SPINE & TORSO ---
    this.spine = new THREE.Group();
    this.spine.rotation.order = "YXZ";
    this.spine.position.set(0, 0.08, 0);
    this.bodyPivot.add(this.spine);

    const torsoMesh = new THREE.Mesh(G.torso, jerseyMat);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    this.spine.add(torsoMesh);

    // Athletic Front & Back Race Bibs hugging the torso curve
    const bibGeo = getGeo("bib_plane", () => new THREE.PlaneGeometry(0.22, 0.155));
    const frontBib = new THREE.Mesh(bibGeo, bibMat);
    frontBib.position.set(0, 0.25, 0.144);
    frontBib.rotation.x = -0.11;
    const backBib = new THREE.Mesh(bibGeo, bibMat);
    backBib.position.set(0, 0.26, -0.144);
    backBib.rotation.set(0.11, Math.PI, 0);
    this.spine.add(frontBib, backBib);

    // --- NECK & REALISTIC HUMAN HEAD (facing +Z) ---
    this.headGroup = new THREE.Group();
    this.headGroup.rotation.order = "YXZ";
    this.headGroup.position.set(0, 0.50, 0);
    this.spine.add(this.headGroup);

    const neck = new THREE.Mesh(G.neck, skinMat);
    neck.position.y = 0.04;
    neck.castShadow = true;
    this.headGroup.add(neck);

    const cranium = new THREE.Mesh(G.cranium, skinMat);
    cranium.position.set(0, 0.165, -0.005);
    cranium.castShadow = true;
    this.headGroup.add(cranium);

    // Sculpted jaw & chin for realistic adult profile
    const jaw = new THREE.Mesh(G.jaw, skinMat);
    jaw.position.set(0, 0.108, 0.022);
    this.headGroup.add(jaw);

    // Sculpted nose bridge
    const nose = new THREE.Mesh(
      getGeo("nose", () => new THREE.ConeGeometry(0.015, 0.036, 8)),
      skinMat
    );
    nose.rotation.x = Math.PI * 0.5;
    nose.position.set(0, 0.148, 0.105);
    this.headGroup.add(nose);

    // Ears
    const earGeo = getGeo("ear", () => {
      const g = new THREE.SphereGeometry(0.022, 8, 8);
      g.scale(0.5, 1.2, 0.78);
      return g;
    });
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.position.set(sx * 0.095, 0.152, -0.006);
      this.headGroup.add(ear);
    }

    // Realistic Eyes, Pupils & Focused Athletic Eyebrows (facing +Z)
    const eyeGeo = getGeo("eye", () => new THREE.SphereGeometry(0.014, 8, 8));
    const pupilGeo = getGeo("pupil", () => new THREE.SphereGeometry(0.008, 8, 8));
    const browGeo = getGeo("brow", () => new THREE.BoxGeometry(0.030, 0.007, 0.01));
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
      eye.position.set(sx * 0.033, 0.166, 0.088);
      const pupil = new THREE.Mesh(pupilGeo, darkMat);
      pupil.position.set(sx * 0.033, 0.166, 0.099);
      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.position.set(sx * 0.034, 0.186, 0.092);
      brow.rotation.z = sx * 0.08;
      this.headGroup.add(eye, pupil, brow);
    }

    // Subtle mouth contour
    const mouth = new THREE.Mesh(
      getGeo("mouth", () => new THREE.BoxGeometry(0.032, 0.005, 0.008)),
      new THREE.MeshStandardMaterial({ color: 0x8b4a42, roughness: 0.7 })
    );
    mouth.position.set(0, 0.108, 0.092);
    this.headGroup.add(mouth);

    // --- REALISTIC HAIRSTYLES (0: Short Fade, 1: Swept Athletic Hair, 2: Dynamic Ponytail!) ---
    this.ponytail = null;
    const hairCap = new THREE.Mesh(
      getGeo("hair_cap", () => {
        const g = new THREE.SphereGeometry(0.111, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
        g.scale(0.91, 1.04, 1.02);
        return g;
      }),
      hairMat
    );
    hairCap.position.set(0, 0.174, -0.012);
    hairCap.rotation.x = -0.18;
    hairCap.castShadow = true;
    this.headGroup.add(hairCap);

    const hairBack = new THREE.Mesh(
      getGeo("hair_back", () => {
        const g = new THREE.SphereGeometry(0.088, 12, 10);
        g.scale(0.94, 0.88, 0.65);
        return g;
      }),
      hairMat
    );
    hairBack.position.set(0, 0.148, -0.058);
    this.headGroup.add(hairBack);

    if (chosenStyle === 1) {
      // Swept athletic fringe on top/front
      const quiff = new THREE.Mesh(
        getGeo("hair_quiff", () => {
          const g = new THREE.SphereGeometry(0.075, 12, 8);
          g.scale(1.18, 0.55, 1.25);
          return g;
        }),
        hairMat
      );
      quiff.position.set(0, 0.258, 0.018);
      quiff.rotation.x = 0.2;
      this.headGroup.add(quiff);
    } else if (chosenStyle === 2) {
      // Dynamic athletic ponytail!
      this.ponytail = new THREE.Group();
      this.ponytail.position.set(0, 0.185, -0.105);
      const tie = new THREE.Mesh(
        getGeo("hair_tie", () => new THREE.TorusGeometry(0.022, 0.008, 6, 12)),
        trimMat
      );
      const tailMesh = new THREE.Mesh(
        getGeo("ponytail_lathe", () =>
          makeLathe(
            [
              [0.008, -0.22],
              [0.028, -0.14],
              [0.036, -0.05],
              [0.020, 0.0],
            ],
            10
          )
        ),
        hairMat
      );
      tailMesh.rotation.x = -0.35;
      tailMesh.castShadow = true;
      this.ponytail.add(tie, tailMesh);
      this.headGroup.add(this.ponytail);
    }

    // --- 2-SEGMENT ARTICULATED ARMS (Shoulder -> Elbow -> Hand) ---
    const deltoidCapGeo = getGeo("deltoid_cap", () => new THREE.SphereGeometry(0.068, 12, 10));
    const buildArm = (side) => {
      // side: +1 = Left (+X), -1 = Right (-X)
      const shoulder = new THREE.Group();
      shoulder.rotation.order = "XYZ";
      shoulder.position.set(side * 0.208, 0.415, 0);
      this.spine.add(shoulder);

      const dCap = new THREE.Mesh(deltoidCapGeo, jerseyMat);
      dCap.scale.set(1.05, 1.0, 0.95);
      dCap.castShadow = true;
      shoulder.add(dCap);

      const sleeve = new THREE.Mesh(G.sleeve, jerseyMat);
      sleeve.castShadow = true;
      shoulder.add(sleeve);

      const uArm = new THREE.Mesh(G.upperArm, skinMat);
      uArm.castShadow = true;
      shoulder.add(uArm);

      const elbow = new THREE.Group();
      elbow.rotation.order = "XYZ";
      elbow.position.set(0, -0.29, 0);
      shoulder.add(elbow);

      const eCap = new THREE.Mesh(G.jointElbow, skinMat);
      elbow.add(eCap);

      const fArm = new THREE.Mesh(G.forearm, skinMat);
      fArm.castShadow = true;
      elbow.add(fArm);

      // Sleek team sweatband at wrist
      const band = new THREE.Mesh(
        getGeo("wristband", () => new THREE.CylinderGeometry(0.034, 0.032, 0.045, 10)),
        trimMat
      );
      band.position.y = -0.22;
      elbow.add(band);

      const hand = new THREE.Mesh(G.handPalm, skinMat);
      hand.position.set(0, -0.285, 0.008);
      hand.castShadow = true;
      elbow.add(hand);

      return { shoulder, elbow };
    };

    this.leftArm = buildArm(+1);
    this.rightArm = buildArm(-1);

    // --- 2-SEGMENT ARTICULATED LEGS (Hip -> Knee -> Ankle/Running Shoe) ---
    const buildLeg = (side) => {
      const hip = new THREE.Group();
      hip.rotation.order = "XYZ";
      hip.position.set(side * 0.105, -0.02, 0);
      this.bodyPivot.add(hip);

      const shortSleeve = new THREE.Mesh(G.shortLeg, shortsMat);
      shortSleeve.castShadow = true;
      hip.add(shortSleeve);

      const thigh = new THREE.Mesh(G.thigh, skinMat);
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.rotation.order = "XYZ";
      knee.position.set(0, -0.43, 0);
      hip.add(knee);

      const kCap = new THREE.Mesh(G.jointKnee, skinMat);
      knee.add(kCap);

      const calf = new THREE.Mesh(G.calf, skinMat);
      calf.castShadow = true;
      knee.add(calf);

      // Ankle sock
      const sock = new THREE.Mesh(G.sock, sockMat);
      sock.position.y = -0.37;
      knee.add(sock);

      // Ankle & Athletic Running Sneaker
      const ankle = new THREE.Group();
      ankle.position.set(0, -0.43, 0);
      knee.add(ankle);

      const shoeUp = new THREE.Mesh(G.shoeUpper, shoeMat);
      shoeUp.position.set(0, -0.015, 0.042);
      shoeUp.castShadow = true;
      const shoeSole = new THREE.Mesh(G.shoeSole, soleMat);
      shoeSole.position.set(0, -0.042, 0.042);
      ankle.add(shoeUp, shoeSole);

      return { hip, knee, ankle };
    };

    this.leftLeg = buildLeg(+1);
    this.rightLeg = buildLeg(-1);

    // Clean compact floating name badge
    this.nameTag = makeNameSprite(name, country, color, isLocal);
    this.root.add(this.nameTag);

    this.animPhase = Math.random() * 10;
  }

  // =========================================================================
  // REALISTIC ATHLETIC HUMAN BIOMECHANICS (2-Segment Limbs + Spine + Ponytail)
  // Remember: local +Z is forward, so:
  //   - Swinging limb FORWARD = negative rotation.x
  //   - Bending KNEE backward = positive rotation.x (0..+1.8)
  //   - Bending ELBOW forward = negative rotation.x (0..-1.85)
  // =========================================================================
  updateAnimation(dt, pose, speed = 0, groundGap = 0) {
    const strideFreq = pose === "run" ? 7.2 + speed * 0.72 : 5.5;
    this.animPhase += dt * strideFreq;
    const t = this.animPhase;

    // Ground contact shadow disc
    const gap = Math.max(0, groundGap);
    if (gap > 8 || pose === "splash") {
      this.shadowBlob.visible = false;
    } else {
      this.shadowBlob.visible = true;
      this.shadowBlob.position.y = -gap + 0.03;
      const s = Math.max(0.32, 1.0 - gap * 0.085);
      this.shadowBlob.scale.set(s, s, 1);
    }

    // Reset pose cleanly
    this.bodyPivot.position.set(0, 0.94, 0);
    this.bodyPivot.rotation.set(0, 0, 0);
    this.spine.rotation.set(0, 0, 0);
    this.headGroup.rotation.set(0, 0, 0);

    const resetLimb = (leg, arm) => {
      leg.hip.rotation.set(0, 0, 0);
      leg.knee.rotation.set(0, 0, 0);
      leg.ankle.rotation.set(0, 0, 0);
      arm.shoulder.rotation.set(0, 0, 0);
      arm.elbow.rotation.set(0, 0, 0);
    };
    resetLimb(this.leftLeg, this.leftArm);
    resetLimb(this.rightLeg, this.rightArm);

    if (pose === "idle") {
      // Realistic athletic ready-stance breathing!
      const br = Math.sin(t * 0.65);
      this.bodyPivot.position.y = 0.94 + br * 0.015;
      this.spine.rotation.x = 0.05 + br * 0.02;
      this.leftArm.shoulder.rotation.set(0.06, 0, 0.1);
      this.rightArm.shoulder.rotation.set(0.06, 0, -0.1);
      this.leftArm.elbow.rotation.x = -0.35;
      this.rightArm.elbow.rotation.x = -0.35;
      this.leftLeg.hip.rotation.z = 0.04;
      this.rightLeg.hip.rotation.z = -0.04;
      this.leftLeg.knee.rotation.x = 0.08;
      this.rightLeg.knee.rotation.x = 0.08;
    } else if (pose === "run") {
      // Natural human sprinting gait (Champion Games / Olympic sprinter biomechanics!)
      const intensity = Math.min(1.0, 0.35 + speed / 12.5);
      const sL = Math.sin(t);
      const sR = -sL;
      const cL = Math.cos(t);
      const cR = -cL;

      // Vertical stride bounce (2 bounces per full gait cycle)
      this.bodyPivot.position.y = 0.91 + Math.abs(Math.sin(t)) * 0.11 * intensity;
      // Athletic forward lean & natural torso counter-rotation
      this.spine.rotation.x = 0.16 * intensity;
      this.spine.rotation.y = sL * 0.22 * intensity;
      this.headGroup.rotation.y = -sL * 0.14 * intensity; // head stays locked on target!
      this.headGroup.rotation.x = -0.10 * intensity;

      // Left Leg: hip drives forward (-rotX) & back (+rotX), knee bends sharply on recovery!
      this.leftLeg.hip.rotation.x = -sL * 0.88 * intensity;
      this.leftLeg.knee.rotation.x = Math.max(0.06, (0.55 + cL * 0.65) * 1.15 * intensity);
      this.leftLeg.ankle.rotation.x = -cL * 0.25 * intensity;

      // Right Leg (180° out of phase)
      this.rightLeg.hip.rotation.x = -sR * 0.88 * intensity;
      this.rightLeg.knee.rotation.x = Math.max(0.06, (0.55 + cR * 0.65) * 1.15 * intensity);
      this.rightLeg.ankle.rotation.x = -cR * 0.25 * intensity;

      // Opposite Arms: strong athletic elbow drive!
      this.leftArm.shoulder.rotation.set(sL * 0.85 * intensity, 0, 0.12);
      this.leftArm.elbow.rotation.x = -(1.15 + Math.max(0, -sL) * 0.55) * intensity;

      this.rightArm.shoulder.rotation.set(sR * 0.85 * intensity, 0, -0.12);
      this.rightArm.elbow.rotation.x = -(1.15 + Math.max(0, -sR) * 0.55) * intensity;
    } else if (pose === "jump") {
      // Athletic hurdle/long-jump air tuck!
      this.spine.rotation.x = 0.14;
      this.leftLeg.hip.rotation.x = -0.85;
      this.leftLeg.knee.rotation.x = 1.15;
      this.rightLeg.hip.rotation.x = -0.25;
      this.rightLeg.knee.rotation.x = 0.85;

      this.leftArm.shoulder.rotation.set(-1.55, 0, 0.28);
      this.leftArm.elbow.rotation.x = -0.65;
      this.rightArm.shoulder.rotation.set(-1.35, 0, -0.28);
      this.rightArm.elbow.rotation.x = -0.75;
    } else if (pose === "dive") {
      // Full-body athletic Superman belly-flop lunge!
      this.bodyPivot.position.y = 0.52;
      this.bodyPivot.rotation.x = 1.38;
      this.spine.rotation.x = -0.18; // chest lifted looking ahead
      this.headGroup.rotation.x = -0.85;

      this.leftArm.shoulder.rotation.set(-2.85, 0, 0.22);
      this.leftArm.elbow.rotation.x = -0.18;
      this.rightArm.shoulder.rotation.set(-2.85, 0, -0.22);
      this.rightArm.elbow.rotation.x = -0.18;

      this.leftLeg.hip.rotation.x = 0.18;
      this.leftLeg.knee.rotation.x = 0.35;
      this.rightLeg.hip.rotation.x = 0.05;
      this.rightLeg.knee.rotation.x = 0.22;
    } else if (pose === "ragdoll") {
      // Realistic tumbling human ragdoll with independent joint flailing!
      this.bodyPivot.position.y = 0.92;
      this.bodyPivot.rotation.x = t * 1.85;
      this.bodyPivot.rotation.z = Math.sin(t * 1.2) * 1.1;
      this.spine.rotation.x = Math.sin(t * 2.4) * 0.4;

      this.leftArm.shoulder.rotation.set(Math.sin(t * 2.8) * 1.4, 0, 1.15);
      this.leftArm.elbow.rotation.x = -0.65 - Math.abs(Math.cos(t * 2.5)) * 0.9;
      this.rightArm.shoulder.rotation.set(-Math.sin(t * 2.8) * 1.4, 0, -1.15);
      this.rightArm.elbow.rotation.x = -0.65 - Math.abs(Math.sin(t * 2.5)) * 0.9;

      this.leftLeg.hip.rotation.x = Math.sin(t * 3.1) * 1.05;
      this.leftLeg.knee.rotation.x = 0.4 + Math.abs(Math.sin(t * 2.9)) * 1.1;
      this.rightLeg.hip.rotation.x = -Math.sin(t * 3.1) * 1.05;
      this.rightLeg.knee.rotation.x = 0.4 + Math.abs(Math.cos(t * 2.9)) * 1.1;
    } else if (pose === "splash") {
      // Treading water in the lake!
      this.bodyPivot.position.y = 0.12 + Math.sin(t * 2.2) * 0.08;
      this.spine.rotation.x = 0.1;
      this.leftArm.shoulder.rotation.set(-0.9 + Math.sin(t * 3.0) * 0.5, 0, 0.95);
      this.leftArm.elbow.rotation.x = -0.8;
      this.rightArm.shoulder.rotation.set(-0.9 - Math.sin(t * 3.0) * 0.5, 0, -0.95);
      this.rightArm.elbow.rotation.x = -0.8;
      this.leftLeg.hip.rotation.x = Math.sin(t * 3.6) * 0.45;
      this.leftLeg.knee.rotation.x = 0.6;
      this.rightLeg.hip.rotation.x = -Math.sin(t * 3.6) * 0.45;
      this.rightLeg.knee.rotation.x = 0.6;
    } else if (pose === "win") {
      // Realistic Champion Games triumphant celebration & fist pumps!
      const hop = Math.abs(Math.sin(t * 1.15));
      this.bodyPivot.position.y = 0.94 + hop * 0.34;
      this.spine.rotation.x = -0.08;
      this.headGroup.rotation.x = -0.12;

      this.leftArm.shoulder.rotation.set(-2.55 + Math.sin(t * 2.3) * 0.28, 0, 0.42);
      this.leftArm.elbow.rotation.x = -0.45;
      this.rightArm.shoulder.rotation.set(-2.55 - Math.sin(t * 2.3) * 0.28, 0, -0.42);
      this.rightArm.elbow.rotation.x = -0.45;

      this.leftLeg.knee.rotation.x = hop * 0.45;
      this.rightLeg.knee.rotation.x = hop * 0.45;
    }

    // Dynamic ponytail sway!
    if (this.ponytail) {
      this.ponytail.rotation.x = 0.18 + Math.min(0.65, speed * 0.045) + Math.sin(t * 2) * 0.12;
      this.ponytail.rotation.z = Math.sin(t) * (pose === "run" ? 0.25 : 0.08);
    }
  }
}
