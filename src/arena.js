// Wipeout Royale 3D — Sunlit Lakeside TV Game-Show Arena & Particle Pools
// Strict Performance: ZERO dynamic PointLights!
import * as THREE from "./vendor/three.module.js";

function makeWaterTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#08a6d6";
  ctx.fillRect(0, 0, 256, 256);

  // Bright caustic ripples
  ctx.strokeStyle = "rgba(170, 245, 255, 0.32)";
  ctx.lineWidth = 4;
  for (let i = 0; i < 24; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const rad = 18 + (i % 4) * 10;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 2;
  for (let y = 16; y < 256; y += 32) {
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wy = y + Math.sin((x / 256) * Math.PI * 4) * 5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  return tex;
}

function makeBannerTexture(text, bg = "#ff1f4b", fg = "#ffffff") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 112);
  ctx.fillStyle = "#ffe600";
  ctx.fillRect(0, 0, 512, 12);
  ctx.fillRect(0, 100, 512, 12);
  ctx.fillStyle = fg;
  ctx.font = "900 54px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export class WipeoutArena {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.waterTex = null;
    this.waterMesh = null;
    this.blimp = null;
    this.crowdInstanced = null;
    this.crowdBaseY = [];
    this.crowdCount = 0;
    this.cheerTimer = 0;

    // Pooled particle effects (splash droplets, foam/glass shards, confetti, water rings)
    this.particles = [];
    this.rings = [];
    this.fxGroup = new THREE.Group();
    this.scene.add(this.fxGroup);

    this._initLights();
    this._buildLakeAndBackdrop();
    this._buildBroadcastStadium();
    this._initFxPools();
  }

  _initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xd9f6ff, 0x1088a8, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff9e8, 1.15);
    this.sunLight.position.set(55, 95, 45);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const d = 95;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
  }

  setMood(mode = "day") {
    if (mode === "sunset") {
      // Dramatic floodlit twilight Wipeout Zone Finale!
      this.scene.background = new THREE.Color(0x1f1947);
      this.scene.fog = new THREE.Fog(0x2d1f59, 95, 290);
      this.hemiLight.color.setHex(0xffb478);
      this.hemiLight.groundColor.setHex(0x162447);
      this.hemiLight.intensity = 0.85;
      this.sunLight.color.setHex(0xff8c52);
      this.sunLight.intensity = 1.2;
      if (this.waterMesh) this.waterMesh.material.color.setHex(0x1970b8);
    } else {
      // Sunlit vibrant summer Wipeout Lake!
      this.scene.background = new THREE.Color(0x6fd4ff);
      this.scene.fog = new THREE.Fog(0x8be2ff, 110, 310);
      this.hemiLight.color.setHex(0xdff7ff);
      this.hemiLight.groundColor.setHex(0x0b96ba);
      this.hemiLight.intensity = 0.95;
      this.sunLight.color.setHex(0xfff8e6);
      this.sunLight.intensity = 1.18;
      if (this.waterMesh) this.waterMesh.material.color.setHex(0x14c8f2);
    }
  }

  _buildLakeAndBackdrop() {
    this.setMood("day");

    // Turquoise Lake surface at y = 0
    this.waterTex = makeWaterTexture();
    const waterGeo = new THREE.PlaneGeometry(520, 520);
    const waterMat = new THREE.MeshLambertMaterial({
      color: 0x14c8f2,
      map: this.waterTex,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.y = 0;
    this.waterMesh.receiveShadow = true;
    this.group.add(this.waterMesh);

    // Distant sunny mountain ring + sandy island shoreline
    const hillMat1 = new THREE.MeshLambertMaterial({ color: 0x38b062 });
    const hillMat2 = new THREE.MeshLambertMaterial({ color: 0x2a9456 });
    const sandMat = new THREE.MeshLambertMaterial({ color: 0xf6d88b });
    const hillGeo = new THREE.ConeGeometry(42, 34, 7);

    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const dist = 175 + (i % 3) * 26;
      const m = new THREE.Mesh(hillGeo, i % 2 === 0 ? hillMat1 : hillMat2);
      m.position.set(Math.cos(ang) * dist, 12, Math.sin(ang) * dist - 40);
      const sx = 0.9 + (i % 4) * 0.35;
      const sy = 0.8 + ((i * 7) % 5) * 0.35;
      m.scale.set(sx, sy, sx);
      this.group.add(m);
    }

    // Perimeter floating stadium shoreline decks
    const shoreLeft = new THREE.Mesh(new THREE.BoxGeometry(28, 3.2, 230), sandMat);
    shoreLeft.position.set(-48, 0.8, -55);
    const shoreRight = new THREE.Mesh(new THREE.BoxGeometry(28, 3.2, 230), sandMat);
    shoreRight.position.set(48, 0.8, -55);
    this.group.add(shoreLeft, shoreRight);

    // Palm trees lining both shores
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.5, 7.5, 6);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x8d5b34 });
    const frondGeo = new THREE.ConeGeometry(2.6, 2.2, 6);
    const frondMat = new THREE.MeshLambertMaterial({ color: 0x22c55e });

    for (let side of [-1, 1]) {
      for (let z = 30; z >= -150; z -= 26) {
        const palm = new THREE.Group();
        palm.position.set(side * 42, 2.2, z);
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 3.75;
        trunk.rotation.z = side * -0.12;
        const crown = new THREE.Mesh(frondGeo, frondMat);
        crown.position.set(side * 0.45, 7.5, 0);
        palm.add(trunk, crown);
        this.group.add(palm);
      }
    }

    // Fluffy stylized low-poly clouds
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const puffGeo = new THREE.SphereGeometry(5.5, 8, 6);
    for (let i = 0; i < 12; i++) {
      const cg = new THREE.Group();
      const ang = (i / 12) * Math.PI * 2;
      cg.position.set(Math.cos(ang) * 125, 48 + (i % 3) * 8, Math.sin(ang) * 125 - 45);
      for (let j = -1; j <= 1; j++) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set(j * 4.8, j === 0 ? 1.5 : 0, 0);
        puff.scale.set(1.2, 0.65, 0.9);
        cg.add(puff);
      }
      this.group.add(cg);
    }
  }

  _buildBroadcastStadium() {
    // Cheering Bleacher Stands on Left & Right shores
    const standMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const railMat = new THREE.MeshLambertMaterial({ color: 0xffe600 });
    const bannerTex = makeBannerTexture("WIPEOUT ROYALE 3D", "#ff1f4b", "#ffffff");
    const bannerMat = new THREE.MeshBasicMaterial({ map: bannerTex });

    const crowdPositions = [];
    const crowdColors = [0xff3b5c, 0xffe600, 0x00e676, 0x38bdf8, 0xf97316, 0xe879f9, 0xffffff];

    for (const side of [-1, 1]) {
      for (const zCenter of [5, -55, -115]) {
        const stand = new THREE.Group();
        stand.position.set(side * 38, 2.2, zCenter);
        for (let tier = 0; tier < 4; tier++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5, 34), standMat);
          step.position.set(side * tier * 2.4, tier * 1.45 + 0.75, 0);
          stand.add(step);

          for (let cz = -15; cz <= 15; cz += 2.3) {
            crowdPositions.push({
              x: side * (38 + tier * 2.4 - side * 0.4),
              y: 2.2 + tier * 1.45 + 2.05,
              z: zCenter + cz,
              color: crowdColors[(Math.abs(Math.round(cz * 3 + tier * 5))) % crowdColors.length],
            });
          }
        }
        // Front sponsor banner board
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.2, 34), bannerMat);
        board.position.set(-side * 1.9, 1.4, 0);
        stand.add(board);

        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 34), railMat);
        rail.position.set(-side * 1.9, 2.6, 0);
        stand.add(rail);
        this.group.add(stand);
      }
    }

    // Instanced crowd dots for ultra-high FPS cheering!
    this.crowdCount = crowdPositions.length;
    const fanGeo = new THREE.BoxGeometry(0.72, 1.15, 0.72);
    const fanMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.crowdInstanced = new THREE.InstancedMesh(fanGeo, fanMat, this.crowdCount);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    this.crowdBaseY = [];
    crowdPositions.forEach((p, idx) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.updateMatrix();
      this.crowdInstanced.setMatrixAt(idx, dummy.matrix);
      col.setHex(p.color);
      this.crowdInstanced.setColorAt(idx, col);
      this.crowdBaseY.push(p);
    });
    this.crowdInstanced.instanceMatrix.needsUpdate = true;
    if (this.crowdInstanced.instanceColor) this.crowdInstanced.instanceColor.needsUpdate = true;
    this.group.add(this.crowdInstanced);

    // Overhead WIPEOUT TV Blimp circling above the lake!
    this.blimp = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.SphereGeometry(7, 16, 12),
      new THREE.MeshPhongMaterial({ color: 0xff224e, shininess: 80 })
    );
    hull.scale.set(1.0, 0.85, 2.4);
    const fin1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 8, 5),
      new THREE.MeshLambertMaterial({ color: 0xffe600 })
    );
    fin1.position.set(0, 0, -12);
    const fin2 = new THREE.Mesh(
      new THREE.BoxGeometry(8, 0.4, 5),
      new THREE.MeshLambertMaterial({ color: 0xffe600 })
    );
    fin2.position.set(0, 0, -12);
    const gondola = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.8, 5),
      new THREE.MeshLambertMaterial({ color: 0x0f172a })
    );
    gondola.position.set(0, -6.2, 0);
    this.blimp.add(hull, fin1, fin2, gondola);
    this.blimp.position.set(0, 44, -55);
    this.group.add(this.blimp);

    // Floating yellow/red lake safety buoy lines
    const buoyGeo = new THREE.SphereGeometry(0.42, 8, 6);
    const buoyMatR = new THREE.MeshLambertMaterial({ color: 0xff2b4f });
    const buoyMatY = new THREE.MeshLambertMaterial({ color: 0xffe600 });
    for (const side of [-26, 26]) {
      for (let z = 32; z >= -155; z -= 6) {
        const b = new THREE.Mesh(buoyGeo, Math.abs(z) % 12 === 0 ? buoyMatR : buoyMatY);
        b.position.set(side, 0.15, z);
        this.group.add(b);
      }
    }
  }

  _initFxPools() {
    const pGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    for (let i = 0; i < 140; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.fxGroup.add(mesh);
      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        gravity: 20,
        spin: 6,
      });
    }

    const rGeo = new THREE.RingGeometry(0.6, 1.1, 20);
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe6fbff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      });
      const mesh = new THREE.Mesh(rGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.fxGroup.add(mesh);
      this.rings.push({ mesh, life: 0, maxLife: 0.9 });
    }
  }

  triggerCrowdCheer(sec = 2.6) {
    this.cheerTimer = Math.max(this.cheerTimer, sec);
  }

  spawnSplash(x, z) {
    this.triggerCrowdCheer(1.8);
    // Expanding white water ring
    const ring = this.rings.find((r) => r.life <= 0);
    if (ring) {
      ring.life = ring.maxLife;
      ring.mesh.position.set(x, 0.08, z);
      ring.mesh.scale.set(0.6, 0.6, 1);
      ring.mesh.material.opacity = 0.9;
      ring.mesh.visible = true;
    }
    // 22 flying turquoise/white droplets
    this.spawnBurst(x, 0.3, z, 22, [0xffffff, 0xb8f4ff, 0x38d9ff], 9.5, 13.5, 24, 0.95);
  }

  spawnBurst(x, y, z, count, colors, horizSpeed = 7, upSpeed = 8, gravity = 20, life = 0.85) {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.life > 0) continue;
      const ang = Math.random() * Math.PI * 2;
      const spd = horizSpeed * (0.3 + Math.random() * 0.85);
      p.vx = Math.cos(ang) * spd;
      p.vz = Math.sin(ang) * spd;
      p.vy = upSpeed * (0.45 + Math.random() * 0.75);
      p.life = life * (0.7 + Math.random() * 0.4);
      p.maxLife = p.life;
      p.gravity = gravity;
      p.spin = 4 + Math.random() * 8;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(0.75 + Math.random() * 0.7);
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
      48,
      [0xff2b5e, 0xffe600, 0x00e676, 0x38bdf8, 0xd946ef, 0xff7b00],
      11,
      14,
      11,
      2.2
    );
  }

  update(dt, elapsed) {
    if (this.waterTex) {
      this.waterTex.offset.x = (elapsed * 0.035) % 1;
      this.waterTex.offset.y = (elapsed * 0.025) % 1;
    }

    if (this.blimp) {
      const a = elapsed * 0.14;
      this.blimp.position.x = Math.cos(a) * 65;
      this.blimp.position.z = -55 + Math.sin(a) * 75;
      this.blimp.rotation.y = -a;
    }

    // Crowd cheering bounce!
    if (this.crowdInstanced) {
      const dummy = new THREE.Object3D();
      const hype = this.cheerTimer > 0 ? 1.0 : 0.18;
      if (this.cheerTimer > 0) this.cheerTimer = Math.max(0, this.cheerTimer - dt);
      for (let i = 0; i < this.crowdCount; i++) {
        const p = this.crowdBaseY[i];
        const hop = Math.abs(Math.sin(elapsed * (this.cheerTimer > 0 ? 11 : 3.2) + i * 0.7)) * 0.65 * hype;
        dummy.position.set(p.x, p.y + hop, p.z);
        dummy.updateMatrix();
        this.crowdInstanced.setMatrixAt(i, dummy.matrix);
      }
      this.crowdInstanced.instanceMatrix.needsUpdate = true;
    }

    // Update particles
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
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * 0.8 * dt;
      const frac = Math.max(0.05, p.life / p.maxLife);
      p.mesh.scale.setScalar(frac);
    }

    // Update splash rings
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      const sc = 0.7 + prog * 4.8;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = (1 - prog) * 0.85;
    }
  }
}
