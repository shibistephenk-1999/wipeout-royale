// Wipeout Royale 3D — Real Photorealistic Asset Pipeline
// Loads: Microsoft Rocketbox Sports Athletes (.fbx + photo-scanned diffuse/normal),
// Rocketbox Motion-Captured Animations (run, idle, cheer),
// Poly Haven CC0 1K HDRI Sky Environments (Day + Sunset) with PMREM IBL,
// and Poly Haven CC0 1K Photographed PBR Texture Sets (Diffuse + Normal + Roughness).

import * as THREE from "./vendor/three.module.js";
import { FBXLoader } from "./vendor/FBXLoader.js";
import { RGBELoader } from "./vendor/RGBELoader.js";
import * as SkeletonUtils from "./vendor/SkeletonUtils.js";

const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

export const ASSETS = {
  ready: false,
  hdris: {
    day: null,    // { bgTex, envTex }
    sunset: null, // { bgTex, envTex }
  },
  pbr: {},        // concrete, metal, asphalt, wood, rock -> { map, normalMap, roughnessMap }
  waterNormals: null,
  athletes: {
    male: null,   // { proto, scale, yOffset, textures }
    female: null,
  },
  clips: {
    run: null,
    idle: null,
    cheer: null,
  },
};

function loadTex(loader, url, isSRGB, repeatX = 1, repeatY = 1, maxAniso = 8) {
  return new Promise((resolve) => {
    loader.load(
      url,
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        tex.anisotropy = maxAniso;
        if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}

function loadHDRI(renderer, url) {
  return new Promise((resolve) => {
    const rgbe = new RGBELoader();
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    rgbe.load(
      url,
      (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        const envRT = pmrem.fromEquirectangular(tex);
        pmrem.dispose();
        resolve({ bgTex: tex, envTex: envRT.texture });
      },
      undefined,
      () => {
        pmrem.dispose();
        resolve(null);
      }
    );
  });
}

function makeSilentFBXLoader() {
  const manager = new THREE.LoadingManager();
  // Prevent FBXLoader from 404-ing on embedded .tga texture references inside Rocketbox FBXs
  manager.setURLModifier((url) => {
    if (/\.tga(\?|$)/i.test(url)) return TINY_PNG;
    return url;
  });
  return new FBXLoader(manager);
}

function loadFBX(url) {
  return new Promise((resolve, reject) => {
    const loader = makeSilentFBXLoader();
    loader.load(url, resolve, undefined, reject);
  });
}

// Strips horizontal root-motion drift from Rocketbox mocap clips so they loop cleanly in-place!
function sanitizeMocapClip(clip, name, stripHorizontal = true) {
  if (!clip) return null;
  const cleanTracks = [];
  for (const track of clip.tracks) {
    // Never scale bones unexpectedly
    if (track.name.endsWith(".scale")) continue;

    const cloned = track.clone();
    // Root bone position: lock any axis that drifts significantly across the clip (forward run motion!)
    if (stripHorizontal && cloned.name.endsWith(".position") && /Bip01(\.position)?$/i.test(cloned.name)) {
      const vals = cloned.values;
      const n = vals.length / 3;
      if (n >= 2) {
        for (let axis = 0; axis < 3; axis++) {
          let minV = Infinity;
          let maxV = -Infinity;
          for (let i = 0; i < n; i++) {
            const v = vals[i * 3 + axis];
            if (v < minV) minV = v;
            if (v > maxV) maxV = v;
          }
          const startV = vals[axis];
          const endV = vals[(n - 1) * 3 + axis];
          // If the root drifts linearly along this axis (walking/running forward), lock it to startV!
          if (Math.abs(endV - startV) > 8.0 || maxV - minV > 22.0) {
            for (let i = 0; i < n; i++) {
              vals[i * 3 + axis] = startV;
            }
          }
        }
      }
    }
    cleanTracks.push(cloned);
  }
  const out = new THREE.AnimationClip(name, clip.duration, cleanTracks);
  return out;
}

async function loadRocketboxAthlete(texLoader, maxAniso, folder, prefix) {
  const fbxUrl = `assets/athletes/${folder}/${folder}.fbx`;
  const [fbx, bodyColor, bodyNormal, headColor, headNormal] = await Promise.all([
    loadFBX(fbxUrl),
    loadTex(texLoader, `assets/athletes/${folder}/${prefix}_body_color.jpg`, true, 1, 1, maxAniso),
    loadTex(texLoader, `assets/athletes/${folder}/${prefix}_body_normal.jpg`, false, 1, 1, maxAniso),
    loadTex(texLoader, `assets/athletes/${folder}/${prefix}_head_color.jpg`, true, 1, 1, maxAniso),
    loadTex(texLoader, `assets/athletes/${folder}/${prefix}_head_normal.jpg`, false, 1, 1, maxAniso),
  ]);

  if (bodyColor) bodyColor.wrapS = bodyColor.wrapT = THREE.ClampToEdgeWrapping;
  if (bodyNormal) bodyNormal.wrapS = bodyNormal.wrapT = THREE.ClampToEdgeWrapping;
  if (headColor) headColor.wrapS = headColor.wrapT = THREE.ClampToEdgeWrapping;
  if (headNormal) headNormal.wrapS = headNormal.wrapT = THREE.ClampToEdgeWrapping;

  // Measure raw bounding box to normalize cleanly to 1.90m standing adult height!
  fbx.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(fbx);
  const size = new THREE.Vector3();
  box.getSize(size);
  const targetH = 1.9;
  const normScale = size.y > 0.01 ? targetH / size.y : 0.01;
  const yOffset = -box.min.y * normScale;

  // Assign realistic PBR StandardMaterials using the real photo-scanned Rocketbox textures!
  fbx.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
    child.frustumCulled = false;

    const mats = Array.isArray(child.material) ? child.material : [child.material];
    const newMats = mats.map((m) => {
      const mName = ((m && m.name) || child.name || "").toLowerCase();
      const isHead = mName.includes("head") || mName.includes("face") || mName.includes("hair") || mName.includes("eye");
      return new THREE.MeshStandardMaterial({
        name: isHead ? "rb_head" : "rb_body",
        map: isHead ? headColor : bodyColor,
        normalMap: isHead ? headNormal : bodyNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: isHead ? 0.58 : 0.68,
        metalness: 0.03,
        envMapIntensity: 0.85,
      });
    });
    child.material = Array.isArray(child.material) ? newMats : newMats[0];
  });

  return {
    proto: fbx,
    scale: normScale,
    yOffset,
    bodyColor,
    bodyNormal,
    headColor,
    headNormal,
  };
}

const NATURAL_TINTS = [
  0xffffff, // Natural fair
  0xf2d9c6, // Warm olive
  0xdcb89a, // Sun-tanned
  0xb98c6c, // Deep bronze
  0x8c6248, // Rich dark brown
];

export function cloneRocketboxAthlete(gender = "male", bib = 1) {
  const rec = ASSETS.athletes[gender] || ASSETS.athletes.male || ASSETS.athletes.female;
  if (!rec || !rec.proto) return null;
  const cloned = SkeletonUtils.clone(rec.proto);
  cloned.scale.setScalar(rec.scale);
  cloned.position.y = rec.yOffset;

  const skinTint = new THREE.Color(NATURAL_TINTS[(bib - 1) % NATURAL_TINTS.length]);

  // Unique material clone per athlete with natural human skin diversity
  cloned.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
    child.frustumCulled = false;
    if (Array.isArray(child.material)) {
      child.material = child.material.map((m) => {
        const cm = m.clone();
        cm.color.copy(skinTint);
        return cm;
      });
    } else if (child.material) {
      const cm = child.material.clone();
      cm.color.copy(skinTint);
      child.material = cm;
    }
  });
  return cloned;
}

let _loadPromise = null;

export function preloadRealAssets(renderer, onProgress) {
  if (_loadPromise) return _loadPromise;

  const texLoader = new THREE.TextureLoader();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);

  const report = (msg) => {
    if (onProgress) onProgress(msg);
  };

  _loadPromise = (async () => {
    report("Loading Poly Haven HDRI skies & PBR textures...");
    const pbrNames = ["concrete", "metal", "asphalt", "wood", "rock"];

    const [dayHDR, sunsetHDR, waterNor, ...pbrFlat] = await Promise.all([
      loadHDRI(renderer, "assets/hdri/day_sky.hdr"),
      loadHDRI(renderer, "assets/hdri/sunset_sky.hdr"),
      loadTex(texLoader, "assets/textures/waternormals.jpg", false, 1, 1, maxAniso),
      ...pbrNames.flatMap((n) => [
        loadTex(texLoader, `assets/textures/${n}_diff.jpg`, true, 1, 1, maxAniso),
        loadTex(texLoader, `assets/textures/${n}_nor.jpg`, false, 1, 1, maxAniso),
        loadTex(texLoader, `assets/textures/${n}_rough.jpg`, false, 1, 1, maxAniso),
      ]),
    ]);

    ASSETS.hdris.day = dayHDR;
    ASSETS.hdris.sunset = sunsetHDR;
    ASSETS.waterNormals = waterNor;

    pbrNames.forEach((n, idx) => {
      ASSETS.pbr[n] = {
        map: pbrFlat[idx * 3],
        normalMap: pbrFlat[idx * 3 + 1],
        roughnessMap: pbrFlat[idx * 3 + 2],
      };
    });

    report("Loading Microsoft Rocketbox photo-scanned athletes & mocap...");
    const [male, female, runFbx, idleFbx, cheerFbx] = await Promise.all([
      loadRocketboxAthlete(texLoader, maxAniso, "Sports_Male_01", "m021").catch((e) => {
        console.warn("Male athlete load warning:", e);
        return null;
      }),
      loadRocketboxAthlete(texLoader, maxAniso, "Sports_Female_01", "f021").catch((e) => {
        console.warn("Female athlete load warning:", e);
        return null;
      }),
      loadFBX("assets/anims/run.fbx").catch(() => null),
      loadFBX("assets/anims/idle.fbx").catch(() => null),
      loadFBX("assets/anims/cheer.fbx").catch(() => null),
    ]);

    ASSETS.athletes.male = male;
    ASSETS.athletes.female = female;
    ASSETS.clips.run = sanitizeMocapClip(runFbx?.animations?.[0], "run", true);
    ASSETS.clips.idle = sanitizeMocapClip(idleFbx?.animations?.[0], "idle", false);
    ASSETS.clips.cheer = sanitizeMocapClip(cheerFbx?.animations?.[0], "cheer", false);

    ASSETS.ready = true;
    report("Ready");
    return ASSETS;
  })();

  return _loadPromise;
}

// Helper to create a cloned tiled PBR MeshStandardMaterial from our downloaded Poly Haven textures!
export function makePBRMaterial(pbrKey, opts = {}) {
  const {
    repeatX = 1,
    repeatY = 1,
    color = 0xffffff,
    roughness = 0.85,
    metalness = 0.08,
    normalScale = 0.85,
  } = opts;

  const set = ASSETS.pbr[pbrKey];
  if (!set || !set.map) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness });
  }

  const cloneRep = (tex) => {
    if (!tex) return null;
    const t = tex.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.needsUpdate = true;
    return t;
  };

  return new THREE.MeshStandardMaterial({
    color,
    map: cloneRep(set.map),
    normalMap: cloneRep(set.normalMap),
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: cloneRep(set.roughnessMap),
    roughness,
    metalness,
  });
}
