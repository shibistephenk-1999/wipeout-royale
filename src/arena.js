// Wipeout Royale 3D — Realistic Prime-Time Stunt Arena, Sky Dome, Normal-Mapped Deep Water & Floodlight Stadium
// Strict Performance: ZERO dynamic PointLights! Uses HemisphereLight + Sun DirectionalLight + ACES ToneMapping.
import * as THREE from "./vendor/three.module.js";

function makeWaterTextures() {
  // 1. Deep reservoir water diffuse texture (subtle natural color variation)
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, "#0b3b52");
  grad.addColorStop(0.5, "#0e4d68");
  grad.addColorStop(1, "#093449");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle organic wave streaks
  for (let i = 0; i < 65; i++) {
    const x = (i * 47) % 256;
    const y = (i * 83) % 256;
    const w = 18 + (i % 5) * 10;
    ctx.fillStyle = i % 2 === 0 ? "rgba(120, 210, 235, 0.08)" : "rgba(4, 24, 38, 0.14)";
    ctx.beginPath();
    ctx.ellipse(x, y, w, 3 + (i % 3), 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  const colorTex = new THREE.CanvasTexture(c);
  colorTex.wrapS = THREE.RepeatWrapping;
  colorTex.wrapT = THREE.RepeatWrapping;
  colorTex.repeat.set(42, 42);
  colorTex.colorSpace = THREE.SRGBColorSpace;

  // 2. Procedural Wave Height/Bump map for realistic sunlight specular shimmer!
  const b = document.createElement("canvas");
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext("2d");
  const img = bctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * Math.PI * 2;
      const v = (y / 256) * Math.PI * 2;
      const h =
        Math.sin(u * 4 + v * 2) * 0.35 +
        Math.cos(u * 3 - v * 5) * 0.3 +
        Math.sin(u * 9 + v * 7) * 0.18 +
        Math.cos(v * 11 - u * 4) * 0.17;
      const val = Math.max(0, Math.min(255, Math.floor(128 + h * 110)));
      const idx = (y * 256 + x) * 4;
      img.data[idx] = val;
      img.data[idx + 1] = val;
      img.data[idx + 2] = val;
      img.data[idx + 3] = 255;
    }
  }
  bctx.putImageData(img, 0, 0);
  const bumpTex = new THREE.CanvasTexture(b);
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(38, 38);

  return { colorTex, bumpTex };
}

function makeConcreteTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#525b66";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 256;
    const v = 70 + (i % 38);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
    ctx.fillRect(x, y, 3, 3);
  }
  // Subtle expansion joint seams
  ctx.strokeStyle = "rgba(18, 24, 34, 0.45)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 126);
  ctx.strokeRect(1, 128, 254, 127);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkyDomeTexture(mode = "day") {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  if (mode === "sunset") {
    g.addColorStop(0.0, "#090d1f");
    g.addColorStop(0.32, "#171c3a");
    g.addColorStop(0.55, "#3a2549");
    g.addColorStop(0.74, "#8a3d3b");
    g.addColorStop(0.88, "#d47644");
    g.addColorStop(1.0, "#1c2438");
  } else {
    g.addColorStop(0.0, "#1d4e89");
    g.addColorStop(0.34, "#4a89c7");
    g.addColorStop(0.64, "#8dbfe3");
    g.addColorStop(0.82, "#d2e5f2");
    g.addColorStop(0.92, "#e8edf0");
    g.addColorStop(1.0, "#6c8aa3");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBroadcastBanner(text) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0e1524";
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

    this.waterColorTex = null;
    this.waterBumpTex = null;
    this.waterMesh = null;
    this.skyDome = null;
    this.skyDayTex = makeSkyDomeTexture("day");
    this.skySunsetTex = makeSkyDomeTexture("sunset");
    this.chopper = null;
    this.chopperRotor = null;
    this.crowdInstanced = null;
    this.crowdBase = [];
    this.crowdCount = 0;
    this.cheerTimer = 0;

    this.particles = [];
    this.rings = [];
    this.fxGroup = new THREE.Group();
    this.scene.add(this.fxGroup);

    this._initLights();
    this._buildSkyWaterTerrain();
    this._buildRealStadium();
    this._initFxPools();
  }

  _initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xcbe6ff, 0x16384c, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 1.45);
    this.sunLight.position.set(65, 110, 48);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 15;
    this.sunLight.shadow.camera.far = 280;
    const d = 95;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Subtle cool rim fill from opposite side for realistic 3D depth (Directional, zero PointLights!)
    this.rimLight = new THREE.DirectionalLight(0x7cb8e8, 0.45);
    this.rimLight.position.set(-60, 45, -80);
    this.scene.add(this.rimLight);
  }

  setMood(mode = "day") {
    if (this.skyDome) {
      this.skyDome.material.map = mode === "sunset" ? this.skySunsetTex : this.skyDayTex;
      this.skyDome.material.needsUpdate = true;
    }
    if (mode === "sunset") {
      this.scene.background = new THREE.Color(0x161b33);
      this.scene.fog = new THREE.FogExp2(0x1e203a, 0.0038);
      this.hemiLight.color.setHex(0xe89970);
      this.hemiLight.groundColor.setHex(0x101c33);
      this.hemiLight.intensity = 0.78;
      this.sunLight.color.setHex(0xff9b62);
      this.sunLight.intensity = 1.4;
      this.rimLight.color.setHex(0x5b8ef0);
      this.rimLight.intensity = 0.65;
      if (this.waterMesh) this.waterMesh.material.color.setHex(0x112b45);
    } else {
      this.scene.background = new THREE.Color(0x9ac7e3);
      this.scene.fog = new THREE.FogExp2(0xb8d7e8, 0.0022);
      this.hemiLight.color.setHex(0xe4f3ff);
      this.hemiLight.groundColor.setHex(0x28566e);
      this.hemiLight.intensity = 1.18;
      this.sunLight.color.setHex(0xfff6e8);
      this.sunLight.intensity = 1.65;
      this.rimLight.color.setHex(0x9bcdf0);
      this.rimLight.intensity = 0.58;
      if (this.waterMesh) this.waterMesh.material.color.setHex(0x186888);
    }
  }

  _buildSkyWaterTerrain() {
    // Atmospheric Sky Dome
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(340, 24, 16),
      new THREE.MeshBasicMaterial({ map: this.skyDayTex, side: THREE.BackSide, fog: false })
    );
    this.group.add(this.skyDome);

    // Realistic Deep Reservoir Water with Specular Wave Bump Map
    const { colorTex, bumpTex } = makeWaterTextures();
    this.waterColorTex = colorTex;
    this.waterBumpTex = bumpTex;
    this.waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(580, 580),
      new THREE.MeshStandardMaterial({
        color: 0x135a78,
        map: colorTex,
        bumpMap: bumpTex,
        bumpScale: 0.28,
        roughness: 0.22,
        metalness: 0.08,
      })
    );
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.y = 0;
    this.waterMesh.receiveShadow = true;
    this.group.add(this.waterMesh);

    // Sculpted Organic Mountain Ridge Silhouette around the Reservoir (NO cartoon cones!)
    const ridgeGeo = new THREE.CylinderGeometry(215, 245, 58, 64, 4, true);
    const pos = ridgeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (y > 0) {
        const ang = Math.atan2(z, x);
        const h =
          Math.sin(ang * 5) * 14 +
          Math.cos(ang * 11 + 1.2) * 8 +
          Math.sin(ang * 19) * 4.5 +
          Math.cos(ang * 3) * 10;
        pos.setY(i, y + h);
      }
    }
    ridgeGeo.computeVertexNormals();
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: 0x3f544a,
      roughness: 0.94,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridge.position.set(0, 14, -50);
    this.group.add(ridge);

    this.setMood("day");
  }

  _buildRealStadium() {
    const concreteTex = makeConcreteTexture();
    const concreteMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.88,
      metalness: 0.04,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.52,
      metalness: 0.32,
    });
    const darkRoofMat = new THREE.MeshStandardMaterial({
      color: 0x161d28,
      roughness: 0.62,
      metalness: 0.35,
    });
    const ledWhiteMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });
    const bannerMat = new THREE.MeshStandardMaterial({
      map: makeBroadcastBanner("WIPEOUT ROYALE • LIVE"),
      roughness: 0.5,
      metalness: 0.1,
    });

    // Concrete Stadium Embankment Quays on Left & Right of the Water Basin
    for (const side of [-1, 1]) {
      const quay = new THREE.Mesh(new THREE.BoxGeometry(26, 4.2, 240), concreteMat);
      quay.position.set(side * 46, 1.2, -55);
      quay.receiveShadow = true;
      this.group.add(quay);

      // Steel waterfront safety guardrail along the concrete edge
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 236), steelMat);
      rail.position.set(side * 33.4, 4.2, -55);
      this.group.add(rail);
      for (let rz = 55; rz >= -165; rz -= 10) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.2, 0.16), steelMat);
        post.position.set(side * 33.4, 3.7, rz);
        this.group.add(post);
      }
    }

    // Architectural Tiered Steel-Canopy Grandstands + Subtle Realistic Spectators
    const crowdPositions = [];
    // Realistic muted stadium apparel palette (not neon Legos!)
    const fanPalette = [0x1e293b, 0x334155, 0x475569, 0x991b1b, 0x1e40af, 0xb45309, 0x3f6212, 0xe2e8f0, 0x64748b];

    for (const side of [-1, 1]) {
      for (const zCenter of [5, -55, -115]) {
        const stand = new THREE.Group();
        stand.position.set(side * 39, 3.3, zCenter);

        for (let tier = 0; tier < 5; tier++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 38), concreteMat);
          step.position.set(side * tier * 2.1, tier * 1.15 + 0.55, 0);
          step.receiveShadow = true;
          stand.add(step);

          for (let cz = -17; cz <= 17; cz += 1.65) {
            crowdPositions.push({
              x: side * (39 + tier * 2.1 - side * 0.3),
              y: 3.3 + tier * 1.15 + 1.55,
              z: zCenter + cz,
              color: fanPalette[Math.abs(Math.round(cz * 7 + tier * 11)) % fanPalette.length],
            });
          }
        }

        // Sleek Broadcast Fascia Wall
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.0, 38), bannerMat);
        fascia.position.set(-side * 1.4, 1.1, 0);
        stand.add(fascia);

        // Cantilevered Steel Stadium Canopy Roof
        const roof = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.45, 40), darkRoofMat);
        roof.position.set(side * 4.5, 9.8, 0);
        roof.rotation.z = side * 0.14;
        stand.add(roof);

        for (const pz of [-17, 0, 17]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 9.5, 8), steelMat);
          col.position.set(side * 9.5, 4.8, pz);
          stand.add(col);
        }

        this.group.add(stand);
      }

      // Tall Broadcast Steel Stadium Floodlight Towers!
      for (const tz of [25, -30, -85, -140]) {
        const tower = new THREE.Group();
        tower.position.set(side * 36, 3.3, tz);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 26, 8), steelMat);
        mast.position.y = 13;
        const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 6.4), steelMat);
        head.position.set(-side * 0.8, 25.5, 0);
        head.rotation.z = side * 0.32;
        const leds = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.6), ledWhiteMat);
        leds.position.set(-side * 1.42, 25.3, 0);
        leds.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        tower.add(mast, head, leds);
        this.group.add(tower);
      }
    }

    // Instanced subtle stadium spectators (rounded capsule proportions)
    this.crowdCount = crowdPositions.length;
    const fanGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.85, 6);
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

    // Floating Industrial Safety Lane Cables + Marine Buoys
    const buoyGeo = new THREE.SphereGeometry(0.32, 10, 8);
    const buoyMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35 });
    const cableMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    for (const side of [-24, 24]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 195, 6), cableMat);
      cable.rotation.x = Math.PI / 2;
      cable.position.set(side, 0.12, -62);
      this.group.add(cable);
      for (let z = 30; z >= -155; z -= 8) {
        const b = new THREE.Mesh(buoyGeo, buoyMat);
        b.position.set(side, 0.14, z);
        this.group.add(b);
      }
    }

    // Overhead Live TV Broadcast Helicopter circling the stadium!
    this.chopper = new THREE.Group();
    const heliBody = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.65 })
    );
    heliBody.scale.set(0.85, 0.78, 1.85);
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.8 })
    );
    canopy.position.set(0, 0.15, 1.45);
    canopy.scale.set(0.82, 0.68, 0.95);
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.55, 6.5, 8), steelMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 0.25, -4.6);
    const tailFin = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.8, 1.1),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
    );
    tailFin.position.set(0, 0.85, -7.6);
    this.chopperRotor = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.08, 0.38), darkRoofMat);
    this.chopperRotor.position.set(0, 2.05, 0);
    this.chopper.add(heliBody, canopy, tailBoom, tailFin, this.chopperRotor);
    this.chopper.position.set(0, 42, -55);
    this.group.add(this.chopper);
  }

  _initFxPools() {
    const pGeo = new THREE.SphereGeometry(0.16, 6, 6);
    for (let i = 0; i < 160; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.fxGroup.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, gravity: 22, spin: 6 });
    }

    const rGeo = new THREE.RingGeometry(0.55, 1.05, 24);
    for (let i = 0; i < 20; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xdff5ff,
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
    this.spawnBurst(x, 0.25, z, 26, [0xf1faff, 0xcbeeff, 0x7bc3dc], 8.5, 13.5, 25, 0.95);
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
      p.spin = 4 + Math.random() * 8;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(0.75 + Math.random() * 0.8);
      p.mesh.material.color.setHex(colors[spawned % colors.length]);
      p.mesh.visible = true;
      spawned++;
    }
  }

  spawnConfetti(x, y, z) {
    this.triggerCrowdCheer(4.0);
    this.spawnBurst(
      x,
      y + 1.5,
      z,
      46,
      [0xe11d48, 0xf59e0b, 0xf8fafc, 0x38bdf8, 0xfacc15],
      10,
      13.5,
      11,
      2.2
    );
  }

  update(dt, elapsed) {
    if (this.waterColorTex && this.waterBumpTex) {
      this.waterColorTex.offset.x = (elapsed * 0.018) % 1;
      this.waterColorTex.offset.y = (elapsed * 0.012) % 1;
      this.waterBumpTex.offset.x = (-elapsed * 0.028) % 1;
      this.waterBumpTex.offset.y = (elapsed * 0.022) % 1;
    }

    if (this.chopper) {
      const a = elapsed * 0.18;
      this.chopper.position.x = Math.cos(a) * 62;
      this.chopper.position.z = -55 + Math.sin(a) * 70;
      this.chopper.rotation.y = -a;
      if (this.chopperRotor) this.chopperRotor.rotation.y += dt * 28;
    }

    if (this.crowdInstanced) {
      const dummy = new THREE.Object3D();
      const hype = this.cheerTimer > 0 ? 0.55 : 0.08;
      if (this.cheerTimer > 0) this.cheerTimer = Math.max(0, this.cheerTimer - dt);
      for (let i = 0; i < this.crowdCount; i++) {
        const p = this.crowdBase[i];
        const hop = Math.abs(Math.sin(elapsed * (this.cheerTimer > 0 ? 10 : 2.8) + i * 0.9)) * 0.45 * hype;
        dummy.position.set(p.x, p.y + hop, p.z);
        dummy.updateMatrix();
        this.crowdInstanced.setMatrixAt(idxSafe(i, this.crowdCount), dummy.matrix);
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

function idxSafe(i, max) {
  return i < max ? i : max - 1;
}
