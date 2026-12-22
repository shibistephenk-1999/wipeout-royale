// Wipeout Royale 3D — Real Photo-Scanned Microsoft Rocketbox Skinned Human Athletes
// Driven by real Motion-Captured FBX Animations (Run, Idle, Cheer) via THREE.AnimationMixer!
import * as THREE from "./vendor/three.module.js";
import { ASSETS, cloneRocketboxAthlete } from "./assets.js";

function makeNameSprite(name, country, color, isLocal) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 60;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 256, 60);

  const r = 10;
  ctx.fillStyle = isLocal ? "rgba(10, 16, 28, 0.86)" : "rgba(10, 16, 28, 0.72)";
  ctx.beginPath();
  ctx.moveTo(10 + r, 8);
  ctx.lineTo(246 - r, 8);
  ctx.quadraticCurveTo(246, 8, 246, 8 + r);
  ctx.lineTo(246, 52 - r);
  ctx.quadraticCurveTo(246, 52, 246 - r, 52);
  ctx.lineTo(10 + r, 52);
  ctx.quadraticCurveTo(10, 52, 10, 52 - r);
  ctx.lineTo(10, 8 + r);
  ctx.quadraticCurveTo(10, 8, 10 + r, 8);
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = isLocal ? 3.5 : 2;
  ctx.strokeStyle = isLocal ? "#f59e0b" : color;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(27, 30, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f8fafc";
  ctx.font = "800 20px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(String(name || "ATHLETE").slice(0, 12), 42, 30);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "800 14px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(country || "", 236, 30);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  if (isLocal) {
    sprite.scale.set(1.32, 0.31, 1);
    sprite.position.set(0, 2.22, 0);
  } else {
    sprite.scale.set(1.65, 0.39, 1);
    sprite.position.set(0, 2.32, 0);
  }
  sprite.renderOrder = 20;
  return sprite;
}

const SHADOW_GEO = new THREE.CircleGeometry(0.45, 20);

export class ContestantMesh {
  constructor({
    id,
    name,
    color = "#e11d48",
    country = "IND",
    bib = 1,
    gender = null,
    isLocal = false,
  }) {
    this.id = id;
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    // Subtle ground contact shadow disc (helps judge exact jump landing!)
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x050a14,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.shadowBlob = new THREE.Mesh(SHADOW_GEO, shadowMat);
    this.shadowBlob.rotation.x = -Math.PI / 2;
    this.shadowBlob.position.y = 0.03;
    this.root.add(this.shadowBlob);

    // Subtle team ring at feet for local player
    if (isLocal) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.46, 0.54, 28),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.035;
      this.root.add(ring);
    }

    // Choose real photo-scanned Microsoft Rocketbox Sports Male or Female!
    const chosenGender = gender || (bib % 2 === 0 ? "female" : "male");
    this.model = cloneRocketboxAthlete(chosenGender, bib);
    this.mixer = null;
    this.actions = {};
    this.activeActionName = null;

    if (this.model) {
      this.bodyPivot.add(this.model);
      this.mixer = new THREE.AnimationMixer(this.model);
      if (ASSETS.clips.idle) {
        this.actions.idle = this.mixer.clipAction(ASSETS.clips.idle);
      }
      if (ASSETS.clips.run) {
        this.actions.run = this.mixer.clipAction(ASSETS.clips.run);
      }
      if (ASSETS.clips.cheer) {
        this.actions.cheer = this.mixer.clipAction(ASSETS.clips.cheer);
      }
      // Start smoothly in idle
      this._switchAction("idle", 0.01);
      // Offset phase slightly so contestants don't breathe in eerie sync
      this.mixer.update(Math.random() * 1.5);
    } else {
      // Minimal placeholder only if assets somehow haven't loaded yet
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 1.75, 12),
        new THREE.MeshStandardMaterial({ color, roughness: 0.6 })
      );
      cap.position.y = 0.9;
      cap.castShadow = true;
      this.bodyPivot.add(cap);
    }

    this.nameTag = makeNameSprite(name, country, color, isLocal);
    this.root.add(this.nameTag);
    this.animClock = Math.random() * 10;
  }

  _switchAction(name, fadeSec = 0.16) {
    if (!this.mixer || !this.actions[name]) return;
    if (this.activeActionName === name) return;
    const prev = this.activeActionName ? this.actions[this.activeActionName] : null;
    const next = this.actions[name];
    next.reset();
    next.enabled = true;
    next.play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, fadeSec, false);
    }
    this.activeActionName = name;
  }

  updateAnimation(dt, pose, speed = 0, groundGap = 0) {
    this.animClock += dt * 6;

    // Ground contact shadow
    const gap = Math.max(0, groundGap);
    if (gap > 8 || pose === "splash") {
      this.shadowBlob.visible = false;
    } else {
      this.shadowBlob.visible = true;
      this.shadowBlob.position.y = -gap + 0.03;
      const s = Math.max(0.3, 1.0 - gap * 0.085);
      this.shadowBlob.scale.set(s, s, 1);
    }

    // Smoothly reset bodyPivot tilt/offset
    let targetY = 0;
    let targetRX = 0;
    let targetRZ = 0;

    if (pose === "idle") {
      this._switchAction("idle", 0.2);
      if (this.actions.idle) this.actions.idle.timeScale = 1.0;
    } else if (pose === "run") {
      this._switchAction("run", 0.14);
      if (this.actions.run) {
        this.actions.run.timeScale = Math.max(0.75, Math.min(1.65, speed / 8.8));
      }
      targetRX = Math.min(0.14, speed * 0.01);
    } else if (pose === "jump") {
      // Mid-air athletic stride hold!
      this._switchAction("run", 0.12);
      if (this.actions.run) this.actions.run.timeScale = 0.35;
      targetRX = 0.18;
    } else if (pose === "dive") {
      // Full-body athletic Superman belly-flop dive!
      this._switchAction("run", 0.1);
      if (this.actions.run) this.actions.run.timeScale = 0.15;
      targetY = 0.65;
      targetRX = 1.32;
    } else if (pose === "ragdoll") {
      // Dramatic tumbling launch after getting hit by wrecking ball / sweeper / punch wall!
      this._switchAction("cheer", 0.08);
      if (this.actions.cheer) this.actions.cheer.timeScale = 1.8;
      this.bodyPivot.position.y = 0.95;
      this.bodyPivot.rotation.x += dt * 8.5;
      this.bodyPivot.rotation.z += dt * 5.2;
      if (this.mixer) this.mixer.update(dt);
      return;
    } else if (pose === "splash") {
      // Treading water in the reservoir!
      this._switchAction("cheer", 0.15);
      if (this.actions.cheer) this.actions.cheer.timeScale = 1.3;
      targetY = -0.85 + Math.sin(this.animClock * 1.4) * 0.12;
    } else if (pose === "win") {
      // Real motion-captured Rocketbox victory cheer!
      this._switchAction("cheer", 0.2);
      if (this.actions.cheer) this.actions.cheer.timeScale = 1.0;
    }

    const k = Math.min(1, dt * 14);
    this.bodyPivot.position.y += (targetY - this.bodyPivot.position.y) * k;
    this.bodyPivot.rotation.x += (targetRX - this.bodyPivot.rotation.x) * k;
    this.bodyPivot.rotation.z += (targetRZ - this.bodyPivot.rotation.z) * k;

    if (this.mixer) this.mixer.update(dt);
  }
}
