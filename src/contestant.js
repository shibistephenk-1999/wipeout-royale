// Wipeout Royale 3D — Articulated 3D Game-Show Contestants
import * as THREE from "./vendor/three.module.js";

const SHARED_GEO = {};
function getGeo(key, factory) {
  if (!SHARED_GEO[key]) SHARED_GEO[key] = factory();
  return SHARED_GEO[key];
}

function makeNameSprite(name, country, color, isLocal) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 68;
  const ctx = c.getContext("2d");

  ctx.clearRect(0, 0, c.width, c.height);
  // Pill background
  const r = 14;
  ctx.fillStyle = isLocal ? "rgba(10, 22, 42, 0.88)" : "rgba(12, 18, 30, 0.74)";
  ctx.beginPath();
  ctx.moveTo(12 + r, 10);
  ctx.lineTo(244 - r, 10);
  ctx.quadraticCurveTo(244, 10, 244, 10 + r);
  ctx.lineTo(244, 58 - r);
  ctx.quadraticCurveTo(244, 58, 244 - r, 58);
  ctx.lineTo(12 + r, 58);
  ctx.quadraticCurveTo(12, 58, 12, 58 - r);
  ctx.lineTo(12, 10 + r);
  ctx.quadraticCurveTo(12, 10, 12 + r, 10);
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = isLocal ? 4 : 2.5;
  ctx.strokeStyle = isLocal ? "#ffe600" : color;
  ctx.stroke();

  // Color dot
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(32, 34, 9, 0, Math.PI * 2);
  ctx.fill();

  // Name text
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const label = `${name}`.slice(0, 12);
  ctx.fillText(label, 48, 34);

  // Country tag
  ctx.fillStyle = "#94e2ff";
  ctx.font = "800 16px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(country || "", 234, 34);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  if (isLocal) {
    sprite.scale.set(1.45, 0.38, 1);
    sprite.position.set(0, 2.38, 0);
  } else {
    sprite.scale.set(1.85, 0.48, 1);
    sprite.position.set(0, 2.48, 0);
  }
  sprite.renderOrder = 20;
  return sprite;
}

function makeBibTexture(bibNum, suitColor) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = suitColor;
  ctx.fillRect(0, 0, 128, 128);
  // White chest racing bib
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(20, 24, 88, 76);
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 24, 88, 76);
  // Number
  ctx.fillStyle = "#0f172a";
  ctx.font = "900 50px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(bibNum), 64, 65);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export class ContestantMesh {
  constructor({ id, name, color = "#ff3b5c", country = "IND", bib = 1, isLocal = false }) {
    this.id = id;
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    const suitMat = new THREE.MeshLambertMaterial({ color });
    const bibMat = new THREE.MeshLambertMaterial({ map: makeBibTexture(bib, color) });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xf4c29f });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const padMat = new THREE.MeshLambertMaterial({ color: 0xffe01b });
    const helmetMat = new THREE.MeshPhongMaterial({ color, shininess: 95 });
    const visorMat = new THREE.MeshPhongMaterial({ color: 0x0f172a, shininess: 120 });

    // Ground shadow disc (fast fake blob shadow so platform jumps are super easy to judge!)
    const shadowGeo = getGeo("shadow", () => new THREE.CircleGeometry(0.55, 16));
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x051424,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.shadowBlob = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowBlob.rotation.x = -Math.PI / 2;
    this.shadowBlob.position.y = 0.04;
    this.root.add(this.shadowBlob);

    // Torso (with racing bib on front & back)
    const torsoGeo = getGeo("torso", () => new THREE.BoxGeometry(0.68, 0.74, 0.38));
    this.torso = new THREE.Mesh(torsoGeo, [suitMat, suitMat, suitMat, suitMat, bibMat, bibMat]);
    this.torso.position.y = 1.15;
    this.torso.castShadow = true;
    this.bodyPivot.add(this.torso);

    // Life-vest / safety collar stripes
    const collarGeo = getGeo("collar", () => new THREE.BoxGeometry(0.74, 0.14, 0.44));
    const collar = new THREE.Mesh(collarGeo, padMat);
    collar.position.y = 0.32;
    this.torso.add(collar);

    // Head + Wipeout Safety Helmet
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.73, 0);
    this.bodyPivot.add(this.headGroup);

    const headGeo = getGeo("head", () => new THREE.SphereGeometry(0.25, 14, 12));
    const head = new THREE.Mesh(headGeo, skinMat);
    head.castShadow = true;
    this.headGroup.add(head);

    const helmetGeo = getGeo("helmet", () => new THREE.SphereGeometry(0.295, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62));
    const helmet = new THREE.Mesh(helmetGeo, helmetMat);
    helmet.position.y = 0.03;
    helmet.castShadow = true;
    this.headGroup.add(helmet);

    // Helmet racing stripe
    const stripeGeo = getGeo("hstripe", () => new THREE.BoxGeometry(0.09, 0.2, 0.56));
    const stripe = new THREE.Mesh(stripeGeo, whiteMat);
    stripe.position.set(0, 0.21, 0);
    this.headGroup.add(stripe);

    // Goggles / Visor (front is -Z in our character space? Let's make +Z forward or -Z? Let's standardize +Z forward in local mesh!)
    const visorGeo = getGeo("visor", () => new THREE.BoxGeometry(0.36, 0.12, 0.14));
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 0.04, 0.22);
    this.headGroup.add(visor);

    // Arms
    const armGeo = getGeo("arm", () => new THREE.BoxGeometry(0.2, 0.62, 0.2));
    const gloveGeo = getGeo("glove", () => new THREE.SphereGeometry(0.13, 10, 8));

    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.46, 1.42, 0);
    const lArmMesh = new THREE.Mesh(armGeo, suitMat);
    lArmMesh.position.y = -0.26;
    lArmMesh.castShadow = true;
    const lGlove = new THREE.Mesh(gloveGeo, padMat);
    lGlove.position.y = -0.58;
    this.leftArm.add(lArmMesh, lGlove);
    this.bodyPivot.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.46, 1.42, 0);
    const rArmMesh = new THREE.Mesh(armGeo, suitMat);
    rArmMesh.position.y = -0.26;
    rArmMesh.castShadow = true;
    const rGlove = new THREE.Mesh(gloveGeo, padMat);
    rGlove.position.y = -0.58;
    this.rightArm.add(rArmMesh, rGlove);
    this.bodyPivot.add(this.rightArm);

    // Legs
    const legGeo = getGeo("leg", () => new THREE.BoxGeometry(0.24, 0.68, 0.24));
    const kneeGeo = getGeo("knee", () => new THREE.BoxGeometry(0.27, 0.16, 0.28));
    const shoeGeo = getGeo("shoe", () => new THREE.BoxGeometry(0.26, 0.16, 0.4));

    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.19, 0.78, 0);
    const lLegMesh = new THREE.Mesh(legGeo, darkMat);
    lLegMesh.position.y = -0.34;
    lLegMesh.castShadow = true;
    const lKnee = new THREE.Mesh(kneeGeo, padMat);
    lKnee.position.set(0, -0.34, 0.03);
    const lShoe = new THREE.Mesh(shoeGeo, whiteMat);
    lShoe.position.set(0, -0.7, 0.07);
    this.leftLeg.add(lLegMesh, lKnee, lShoe);
    this.bodyPivot.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.19, 0.78, 0);
    const rLegMesh = new THREE.Mesh(legGeo, darkMat);
    rLegMesh.position.y = -0.34;
    rLegMesh.castShadow = true;
    const rKnee = new THREE.Mesh(kneeGeo, padMat);
    rKnee.position.set(0, -0.34, 0.03);
    const rShoe = new THREE.Mesh(shoeGeo, whiteMat);
    rShoe.position.set(0, -0.7, 0.07);
    this.rightLeg.add(rLegMesh, rKnee, rShoe);
    this.bodyPivot.add(this.rightLeg);

    // Floating name badge
    this.nameTag = makeNameSprite(name, country, color, isLocal);
    this.root.add(this.nameTag);

    this.animPhase = Math.random() * 10;
  }

  updateAnimation(dt, pose, speed = 0, groundGap = 0) {
    this.animPhase += dt * (pose === "run" ? 8 + speed * 1.1 : 6);
    const t = this.animPhase;

    // Shadow blob shrinks & fades cleanly with height above platform
    const gap = Math.max(0, groundGap);
    if (gap > 8 || pose === "splash") {
      this.shadowBlob.visible = false;
    } else {
      this.shadowBlob.visible = true;
      this.shadowBlob.position.y = -gap + 0.05;
      const s = Math.max(0.3, 1.0 - gap * 0.09);
      this.shadowBlob.scale.set(s, s, 1);
    }

    // Reset body pivot transforms
    this.bodyPivot.position.set(0, 0, 0);
    this.bodyPivot.rotation.set(0, 0, 0);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.rotation.set(0, 0, 0);
    this.leftLeg.rotation.set(0, 0, 0);
    this.rightLeg.rotation.set(0, 0, 0);
    this.headGroup.rotation.set(0, 0, 0);

    if (pose === "idle") {
      const bob = Math.sin(t * 0.9) * 0.04;
      this.bodyPivot.position.y = bob;
      this.leftArm.rotation.z = 0.14 + Math.sin(t * 0.9) * 0.06;
      this.rightArm.rotation.z = -0.14 - Math.sin(t * 0.9) * 0.06;
    } else if (pose === "run") {
      const amp = Math.min(1.15, 0.35 + speed * 0.075);
      const sw = Math.sin(t) * amp;
      this.leftLeg.rotation.x = sw;
      this.rightLeg.rotation.x = -sw;
      this.leftArm.rotation.x = -sw * 0.95;
      this.rightArm.rotation.x = sw * 0.95;
      this.leftArm.rotation.z = 0.18;
      this.rightArm.rotation.z = -0.18;
      this.bodyPivot.rotation.x = Math.min(0.26, speed * 0.02);
      this.bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.12;
    } else if (pose === "jump") {
      this.leftArm.rotation.x = -2.35;
      this.rightArm.rotation.x = -2.35;
      this.leftArm.rotation.z = 0.35;
      this.rightArm.rotation.z = -0.35;
      this.leftLeg.rotation.x = -0.55;
      this.rightLeg.rotation.x = 0.45;
      this.bodyPivot.rotation.x = 0.12;
    } else if (pose === "dive") {
      // Superman horizontal belly-flop!
      this.bodyPivot.position.y = 0.45;
      this.bodyPivot.rotation.x = 1.32;
      this.leftArm.rotation.x = -2.85;
      this.rightArm.rotation.x = -2.85;
      this.leftArm.rotation.z = 0.22;
      this.rightArm.rotation.z = -0.22;
      this.leftLeg.rotation.x = 0.25;
      this.rightLeg.rotation.x = -0.15;
    } else if (pose === "ragdoll") {
      // Hilarious flailing spin after getting slapped/punched!
      this.bodyPivot.position.y = 0.9;
      this.bodyPivot.rotation.x = t * 2.1;
      this.bodyPivot.rotation.z = t * 1.45;
      this.leftArm.rotation.z = 1.3 + Math.sin(t * 3) * 0.6;
      this.rightArm.rotation.z = -1.3 - Math.sin(t * 3) * 0.6;
      this.leftLeg.rotation.x = Math.sin(t * 3.5) * 1.1;
      this.rightLeg.rotation.x = -Math.sin(t * 3.5) * 1.1;
    } else if (pose === "splash") {
      this.bodyPivot.position.y = -0.65 + Math.sin(t * 2) * 0.12;
      this.leftArm.rotation.z = 2.4 + Math.sin(t * 3.2) * 0.4;
      this.rightArm.rotation.z = -2.4 - Math.sin(t * 3.2) * 0.4;
    } else if (pose === "win") {
      const hop = Math.abs(Math.sin(t * 1.3)) * 0.45;
      this.bodyPivot.position.y = hop;
      this.leftArm.rotation.z = 2.6 + Math.sin(t * 2.6) * 0.35;
      this.rightArm.rotation.z = -2.6 - Math.sin(t * 2.6) * 0.35;
      this.leftLeg.rotation.z = 0.15;
      this.rightLeg.rotation.z = -0.15;
    }
  }
}
