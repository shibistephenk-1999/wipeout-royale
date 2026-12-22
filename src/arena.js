// Wipeout Royale 3D — Photorealistic Outdoor Stunt Stadium
// Powered by: Poly Haven CC0 360° HDRI Sky + PMREM Image-Based Lighting (scene.environment),
// Three.js Official Real-Time Planar Reflection Water Shader (Water.js + waternormals.jpg),
// and Real Photographed Poly Haven 1K PBR Concrete & Steel Textures!

import * as THREE from "./vendor/three.module.js";
import { Water } from "./vendor/Water.js";
import { ASSETS, makePBRMaterial } from "./assets.js";

function makeBroadcastBanner(text) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0e1624";
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = "#dc2626";
  ctx.fillRect(0, 0, 14, 96);
  ctx.fillRect(498, 0, 14, 96);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(0, 0, 512, 5);
  ctx.fillRect(0, 91, 512, 5);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "900 40px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WipeoutArena {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.water = null;
    this.stadiumBuilt = false;
    this.chopper = null;
    this.chopperRotor = null;
    this.crowdInstanced = null;
    this.crowdBase = [];
    this.crowdCount = 0;
    this.cheerTimer = 0;
    this.currentMood = "day";

    this.particles = [];
    this.rings = [];
    this.fxGroup = new THREE.Group();
    this.scene.add(this.fxGroup);

    this._initLights();
    this._initFxPools();
  }

  _initLights() {
    // Balanced outdoor sunlit illumination complementing the Poly Haven HDRI IBL!
    this.hemiLight = new THREE.HemisphereLight(0xdff0ff, 0x2c4a5e, 0.55);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4e2, 2.2);
    this.sunLight.position.set(70, 115, 52);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 15;
    this.sunLight.shadow.camera.far = 290;
    const d = 100;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
  }

  // Called once real Poly Haven HDRIs & PBR textures finish preloading!
  buildPhotorealEnvironment() {
    if (this.stadiumBuilt) return;
    this.stadiumBuilt = true;

    // 1. REAL-TIME PLANAR REFLECTION WATER SHADER (Three.js official Water.js!)
    const waterGeo = new THREE.PlaneGeometry(600, 600);
    const normals = ASSETS.waterNormals;
    if (normals) {
      normals.wrapS = THREE.RepeatWrapping;
      normals.wrapT = THREE.RepeatWrapping;
    }
    this.water = new Water(waterGeo, {
      textureWidth: 256,
      textureHeight: 256,
      waterNormals: normals,
      sunDirection: new THREE.Vector3(0.55, 0.72, 0.42).normalize(),
      sunColor: 0xfff5e0,
      waterColor: 0x0b4c6b,
      distortionScale: 2.6,
      fog: false,
    });
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = 0;
    this.group.add(this.water);

    // 2. REAL PHOTOGRAPHED PBR CONCRETE STADIUM QUAYS, TIERED GRANDSTANDS & FLOODLIGHT TOWERS
    const concreteMat = makePBRMaterial("concrete", {
      repeatX: 14,
      repeatY: 2,
      roughness: 0.88,
      metalness: 0.04,
      normalScale: 1.0,
    });
    const standConcreteMat = makePBRMaterial("concrete", {
      repeatX: 6,
      repeatY: 1,
      color: 0xdbe2ea,
      roughness: 0.86,
      metalness: 0.04,
    });
    const steelMat = makePBRMaterial("metal", {
      repeatX: 2,
      repeatY: 4,
      color: 0x9aa5b4,
      roughness: 0.42,
      metalness: 0.72,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xe6ecf2,
      roughness: 0.48,
      metalness: 0.22,
    });
    const ledWhiteMat = new THREE.MeshBasicMaterial({ color: 0xfffaf0 });
    const bannerMat = new THREE.MeshStandardMaterial({
      map: makeBroadcastBanner("WIPEOUT ROYALE • LIVE"),
      roughness: 0.48,
      metalness: 0.12,
    });

    // Concrete Stadium Embankment Quays flanking the water basin
    for (const side of [-1, 1]) {
      const quay = new THREE.Mesh(new THREE.BoxGeometry(26, 4.2, 240), concreteMat);
      quay.position.set(side * 46, 1.2, -55);
      quay.receiveShadow = true;
      this.group.add(quay);

      // Brushed stainless waterfront railing
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 236, 8), steelMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(side * 33.4, 4.15, -55);
      this.group.add(rail);
      for (let rz = 55; rz >= -165; rz -= 10) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.15, 6), steelMat);
        post.position.set(side * 33.4, 3.65, rz);
        this.group.add(post);
      }
    }

    // Bright Modern Olympic/Champion-Games-Style Architectural Concrete & White-Canopy Grandstands!
    const crowdPositions = [];
    const fanPalette = [0x1e293b, 0x334155, 0x475569, 0x991b1b, 0x1d4ed8, 0xb45309, 0x0f766e, 0xe2e8f0, 0x64748b];

    for (const side of [-1, 1]) {
      for (const zCenter of [5, -55, -115]) {
        const stand = new THREE.Group();
        stand.position.set(side * 39, 3.3, zCenter);

        for (let tier = 0; tier < 6; tier++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.05, 40), standConcreteMat);
          step.position.set(side * tier * 1.9, tier * 1.05 + 0.52, 0);
          step.receiveShadow = true;
          stand.add(step);

          for (let cz = -18; cz <= 18; cz += 1.55) {
            if ((Math.abs(Math.round(cz * 3 + tier * 5)) % 9) === 0) continue; // realistic seat gaps
            crowdPositions.push({
              x: side * (39 + tier * 1.9 - side * 0.25),
              y: 3.3 + tier * 1.05 + 1.45,
              z: zCenter + cz,
              color: fanPalette[Math.abs(Math.round(cz * 7 + tier * 13)) % fanPalette.length],
            });
          }
        }

        // Front broadcast fascia wall
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.0, 40), bannerMat);
        fascia.position.set(-side * 1.25, 1.05, 0);
        stand.add(fascia);

        // Sleek white architectural stadium roof canopy + steel back pillars (like Champion Games!)
        const roof = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.35, 42), canopyMat);
        roof.position.set(side * 5.2, 10.6, 0);
        roof.rotation.z = side * 0.12;
        roof.castShadow = true;
        stand.add(roof);

        for (const pz of [-18, 0, 18]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 10.4, 8), steelMat);
          col.position.set(side * 10.8, 5.2, pz);
          stand.add(col);
        }

        this.group.add(stand);
      }

      // Galvanized Steel Stadium Floodlight Towers
      for (const tz of [28, -28, -84, -142]) {
        const tower = new THREE.Group();
        tower.position.set(side * 35.5, 3.3, tz);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.52, 26, 10), steelMat);
        mast.position.y = 13;
        const head = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.2, 6.2), steelMat);
        head.position.set(-side * 0.75, 25.5, 0);
        head.rotation.z = side * 0.32;
        const leds = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.6), ledWhiteMat);
        leds.position.set(-side * 1.32, 25.3, 0);
        leds.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        tower.add(mast, head, leds);
        this.group.add(tower);
      }
    }

    // Instanced smooth capsule spectators
    this.crowdCount = crowdPositions.length;
    const fanGeo = new THREE.CapsuleGeometry(0.22, 0.42, 4, 8);
    const fanMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    this.crowdInstanced = new THREE.InstancedMesh(fanGeo, fanMat, this.crowdCount);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    this.crowdBase = [];
    crowdPositions.forEach((p, idx) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.updateMatrix();
      this.crowdInstanced.setMatrixAt(idx, dummy.matrix);
      col.setHex(p.color);
      this.crowdInstanced.setColorAt(idx, col);
      this.crowdBase.push(p);
    });
    this.crowdInstanced.instanceMatrix.needsUpdate = true;
    if (this.crowdInstanced.instanceColor) this.crowdInstanced.instanceColor.needsUpdate = true;
    this.group.add(this.crowdInstanced);

    // Marine safety lane cables + realistic orange buoys
    const buoyGeo = new THREE.SphereGeometry(0.3, 12, 8);
    const buoyMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.32, metalness: 0.08 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.5 });
    for (const side of [-24, 24]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 195, 6), cableMat);
      cable.rotation.x = Math.PI / 2;
      cable.position.set(side, 0.14, -62);
      this.group.add(cable);
      for (let z = 30; z >= -155; z -= 8) {
        const b = new THREE.Mesh(buoyGeo, buoyMat);
        b.position.set(side, 0.16, z);
        this.group.add(b);
      }
    }

    // Live TV Broadcast Helicopter
    this.chopper = new THREE.Group();
    const heliBody = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25, metalness: 0.55 })
    );
    heliBody.scale.set(0.82, 0.76, 1.85);
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.08, metalness: 0.9 })
    );
    canopy.position.set(0, 0.14, 1.4);
    canopy.scale.set(0.8, 0.66, 0.94);
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.5, 6.2, 8), steelMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 0.22, -4.4);
    const tailFin = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 1.7, 1.0),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
    );
    tailFin.position.set(0, 0.8, -7.2);
    this.chopperRotor = new THREE.Mesh(
      new THREE.BoxGeometry(9.0, 0.06, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
    );
    this.chopperRotor.position.set(0, 2.0, 0);
    this.chopper.add(heliBody, canopy, tailBoom, tailFin, this.chopperRotor);
    this.chopper.position.set(0, 44, -55);
    this.group.add(this.chopper);

    this.setMood(this.currentMood);
  }

  setMood(mode = "day") {
    this.currentMood = mode;
    const hdri = mode === "sunset" ? ASSETS.hdris.sunset : ASSETS.hdris.day;

    if (hdri && hdri.bgTex && hdri.envTex) {
      this.scene.background = hdri.bgTex;
      this.scene.environment = hdri.envTex;
      this.scene.fog = null; // Let the real photographed 360° HDRI horizon shine crystal-clear!
    } else {
      this.scene.background = new THREE.Color(mode === "sunset" ? 0x1b213a : 0x8cc0e0);
    }

    if (mode === "sunset") {
      this.hemiLight.color.setHex(0xf0a070);
      this.hemiLight.groundColor.setHex(0x16243d);
      this.hemiLight.intensity = 0.55;
      this.sunLight.color.setHex(0xff9b60);
      this.sunLight.intensity = 1.95;
      this.sunLight.position.set(-65, 45, -80);
      if (this.water) {
        this.water.material.uniforms["sunColor"].value.setHex(0xff9855);
        this.water.material.uniforms["waterColor"].value.setHex(0x0a2942);
        this.water.material.uniforms["sunDirection"].value.copy(this.sunLight.position).normalize();
      }
    } else {
      this.hemiLight.color.setHex(0xe4f3ff);
      this.hemiLight.groundColor.setHex(0x28546b);
      this.hemiLight.intensity = 0.6;
      this.sunLight.color.setHex(0xfff5e4);
      this.sunLight.intensity = 2.25;
      this.sunLight.position.set(70, 115, 52);
      if (this.water) {
        this.water.material.uniforms["sunColor"].value.setHex(0xfff5e0);
        this.water.material.uniforms["waterColor"].value.setHex(0x0b4c6b);
        this.water.material.uniforms["sunDirection"].value.copy(this.sunLight.position).normalize();
      }
    }
  }

  _initFxPools() {
    const pGeo = new THREE.SphereGeometry(0.15, 6, 6);
    for (let i = 0; i < 160; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.fxGroup.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, gravity: 22 });
    }

    const rGeo = new THREE.RingGeometry(0.55, 1.05, 24);
    for (let i = 0; i < 20; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe6f7ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      });
      const mesh = new THREE.Mesh(rGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.fxGroup.add(mesh);
      this.rings.push({ mesh, life: 0, maxLife: 1.05 });
    }
  }

  triggerCrowdCheer(sec = 2.4) {
    this.cheerTimer = Math.max(this.cheerTimer, sec);
  }

  spawnSplash(x, z) {
    this.triggerCrowdCheer(1.6);
    const ring = this.rings.find((r) => r.life <= 0);
    if (ring) {
      ring.life = ring.maxLife;
      ring.mesh.position.set(x, 0.08, z);
      ring.mesh.scale.set(0.6, 0.6, 1);
      ring.mesh.material.opacity = 0.8;
      ring.mesh.visible = true;
    }
    this.spawnBurst(x, 0.25, z, 28, [0xf1faff, 0xd4f0ff, 0x8cc9de], 8.5, 13.5, 25, 0.95);
  }

  spawnBurst(x, y, z, count, colors, horizSpeed = 7, upSpeed = 8, gravity = 22, life = 0.85) {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.life > 0) continue;
      const ang = Math.random() * Math.PI * 2;
      const spd = horizSpeed * (0.28 + Math.random() * 0.85);
      p.vx = Math.cos(ang) * spd;
      p.vz = Math.sin(ang) * spd;
      p.vy = upSpeed * (0.45 + Math.random() * 0.75);
      p.life = life * (0.7 + Math.random() * 0.4);
      p.maxLife = p.life;
      p.gravity = gravity;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(0.75 + Math.random() * 0.8);
      p.mesh.material.color.setHex(colors[spawned % colors.length]);
      p.mesh.visible = true;
      spawned++;
    }
  }

  spawnConfetti(x, y, z) {
    this.triggerCrowdCheer(4.0);
    this.spawnBurst(x, y + 1.5, z, 46, [0xe11d48, 0xf59e0b, 0xf8fafc, 0x38bdf8, 0xfacc15], 10, 13.5, 11, 2.2);
  }

  update(dt, elapsed) {
    if (this.water) {
      this.water.material.uniforms["time"].value += dt * 0.75;
    }

    if (this.chopper) {
      const a = elapsed * 0.16;
      this.chopper.position.x = Math.cos(a) * 62;
      this.chopper.position.z = -55 + Math.sin(a) * 70;
      this.chopper.rotation.y = -a;
      if (this.chopperRotor) this.chopperRotor.rotation.y += dt * 28;
    }

    if (this.crowdInstanced) {
      const dummy = new THREE.Object3D();
      const hype = this.cheerTimer > 0 ? 0.5 : 0.08;
      if (this.cheerTimer > 0) this.cheerTimer = Math.max(0, this.cheerTimer - dt);
      for (let i = 0; i < this.crowdCount; i++) {
        const p = this.crowdBase[i];
        const hop = Math.abs(Math.sin(elapsed * (this.cheerTimer > 0 ? 10 : 2.8) + i * 0.9)) * 0.4 * hype;
        dummy.position.set(p.x, p.y + hop, p.z);
        dummy.updateMatrix();
        this.crowdInstanced.setMatrixAt(i, dummy.matrix);
      }
      this.crowdInstanced.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const frac = Math.max(0.05, p.life / p.maxLife);
      p.mesh.scale.setScalar(frac);
    }

    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      const sc = 0.7 + prog * 5.2;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = (1 - prog) * 0.78;
    }
  }
}
