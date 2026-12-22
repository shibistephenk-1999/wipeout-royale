// Wipeout Royale 3D — Core 3D Game Engine, Physics, Smart AI Bots & Multiplayer Sync
import * as THREE from "./vendor/three.module.js";
import { audio } from "./audio.js";
import { ASSETS, preloadRealAssets } from "./assets.js";
import { WipeoutArena } from "./arena.js";
import { ContestantMesh } from "./contestant.js";
import { createCourse, createPodiumStage, ROUND_META } from "./courses.js";

const ALL_ROUNDS = [
  "qualifier",
  "sweeper",
  "punchwall",
  "doordash",
  "rollinglogs",
  "glassbridge",
  "hexdrop",
  "wipeoutzone",
];
const QUICK4_ROUNDS = ["qualifier", "sweeper", "punchwall", "wipeoutzone"];
const ROUND_POINTS = [100, 80, 65, 55, 45, 35, 25, 15, 10, 5];

const BOT_PROFILES = [
  { name: "MARCUS-PRO", color: "#ff2b5e", country: "USA", gender: "male" },
  { name: "KENJI-RUN", color: "#00d4ff", country: "JPN", gender: "male" },
  { name: "CLAIRE-GBR", color: "#ffe600", country: "GBR", gender: "female" },
  { name: "SOFIA-BRA", color: "#a855f7", country: "BRA", gender: "female" },
  { name: "ARJUN-IND", color: "#00e676", country: "IND", gender: "male" },
  { name: "ELENA-AUS", color: "#ff6d00", country: "AUS", gender: "female" },
];

const WIPEOUT_QUIPS = [
  "HARD IMPACT — INTO THE WATER!",
  "DOWN IN THE BASIN!",
  "LOST FOOTING — WIPEOUT!",
  "OFF THE COURSE!",
  "HEAVY SPLASHDOWN!",
];

// =========================================================================
// CONTESTANT RUNTIME PHYSICS STATE
// =========================================================================
class ContestantActor {
  constructor(info, isLocal, isBot) {
    this.id = info.id;
    this.name = info.name;
    this.color = info.color;
    this.country = info.country;
    this.bib = info.bib || 1;
    this.isLocal = isLocal;
    this.isBot = isBot;

    this.x = 0;
    this.y = 3;
    this.z = 12;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.ry = Math.PI; // facing -Z (down the course!)

    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.diveTimer = 0;
    this.diveCooldown = 0;
    this.ragdollTimer = 0;
    this.splashTimer = 0;
    this.groundGap = 0;
    this.pose = "idle";

    this.checkpoint = { x: 0, y: 3, z: 12 };
    this.checkpointIdx = 0;
    this.progress = 0;
    this.finished = false;
    this.eliminated = false;
    this.finishTime = null;
    this.survivalTime = 0;
    this.roundWipeouts = 0;
    this.totalWipeouts = info.totalWipeouts || 0;
    this.totalPoints = info.totalPoints || 0;
    this.roundWins = info.roundWins || 0;
    this.lastRoundPoints = 0;

    // Remote interpolation targets
    this.tx = 0;
    this.ty = 3;
    this.tz = 12;
    this.try = Math.PI;

    // Bot brain state
    this.botSkill = 0.72 + Math.random() * 0.25;
    this.botDoorChoice = {};
    this.botGlassChoice = {};
    this.botThinkTimer = 0;
    this.botStrafeBias = (Math.random() - 0.5) * 1.4;

    this.visual = new ContestantMesh({
      id: this.id,
      name: this.name,
      color: this.color,
      country: this.country,
      bib: this.bib,
      gender: info.gender || null,
      isLocal: this.isLocal,
    });
  }

  placeAt(sp) {
    this.x = sp.x;
    this.y = sp.y;
    this.z = sp.z;
    this.tx = sp.x;
    this.ty = sp.y;
    this.tz = sp.z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.ry = Math.PI;
    this.grounded = true;
    this.coyoteTimer = 0.14;
    this.jumpBuffer = 0;
    this.diveTimer = 0;
    this.diveCooldown = 0;
    this.ragdollTimer = 0;
    this.splashTimer = 0;
    this.pose = "idle";
    this.checkpoint = { x: sp.x, y: sp.y, z: sp.z };
    this.checkpointIdx = 0;
    this.progress = 0;
    this.finished = false;
    this.eliminated = false;
    this.finishTime = null;
    this.survivalTime = 0;
    this.roundWipeouts = 0;
    this.botDoorChoice = {};
    this.botGlassChoice = {};
    this.visual.root.position.set(this.x, this.y, this.z);
    this.visual.root.rotation.y = this.ry;
  }
}

// =========================================================================
// MAIN GAME CONTROLLER
// =========================================================================
class WipeoutRoyaleGame {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 420);
    this.camera.position.set(0, 12, 26);

    this.arena = new WipeoutArena(this.scene);
    this.course = null;
    this.podiumStage = null;

    // Mode & Session state
    this.netMode = "solo"; // solo | mp
    this.ws = null;
    this.myId = "local";
    this.hostId = "local";
    this.roomCode = "";
    this.serverOffsetMs = 0;
    this.selectedMode = "grand8";
    this.selectedColor = "#ff2b5e";
    this.selectedGender = "male";
    this.botsCount = 5;

    this.phase = "menu"; // menu | lobby | countdown | playing | results | podium
    this.roundList = [...ALL_ROUNDS];
    this.roundIndex = 0;
    this.roundSeed = 12345;
    this.courseTime = 0;
    this.countdownLeft = 3.4;
    this.lastCountdownInt = 4;
    this.roundTimeLimit = 75;
    this.roundEndHold = 0;

    this.actors = new Map();
    this.actorGroup = new THREE.Group();
    this.scene.add(this.actorGroup);

    // Camera & feel
    this.camMode = 0; // 0=CHASE, 1=TV WIDE, 2=CLOSE
    this.camShake = 0;
    this.slowMoTimer = 0;
    this.spectateId = null;
    this.bannerTimer = 0;
    this.lastSweeperWarn = false;

    // Input
    this.keys = {};
    this.netSendAccum = 0;
    this.botSendAccum = 0;
    this.podiumConfettiAccum = 0;
    this.lastFrameTime = performance.now();
    this.elapsedGlobal = 0;

    this._bindUI();
    this._bindInputs();
    this._bootRealAssets();

    window.addEventListener("resize", () => this._onResize());
    requestAnimationFrame((t) => this._loop(t));
  }

  async _bootRealAssets() {
    const soloBtn = document.getElementById("btn-play-solo");
    const createBtn = document.getElementById("btn-create-room");
    if (soloBtn) {
      soloBtn.disabled = true;
      soloBtn.textContent = "LOADING PHOTOREALISTIC ASSETS...";
    }
    if (createBtn) createBtn.disabled = true;

    await preloadRealAssets(this.renderer, (msg) => {
      if (soloBtn && msg !== "Ready") soloBtn.textContent = msg.toUpperCase();
    });

    this.arena.buildPhotorealEnvironment();
    this._loadPreviewCourse();

    if (soloBtn) {
      soloBtn.disabled = false;
      soloBtn.textContent = "START SOLO SHOWDOWN";
    }
    if (createBtn) createBtn.disabled = false;
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _loadPreviewCourse() {
    this._clearCourse();
    this.course = createCourse("qualifier", 424242);
    this.scene.add(this.course.group);
    this.arena.setMood("day");
  }

  _clearCourse() {
    if (this.course) {
      this.scene.remove(this.course.group);
      this.course.dispose();
      this.course = null;
    }
    if (this.podiumStage) {
      this.scene.remove(this.podiumStage.group);
      this.podiumStage = null;
    }
  }

  _clearActors() {
    for (const a of this.actors.values()) {
      this.actorGroup.remove(a.visual.root);
    }
    this.actors.clear();
  }

  // =========================================================================
  // UI BINDINGS
  // =========================================================================
  _bindUI() {
    // Swatches
    document.querySelectorAll("#color-swatches .swatch").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#color-swatches .swatch").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.selectedColor = btn.dataset.color;
      });
    });

    // Athlete model selector (Real Microsoft Rocketbox Male / Female!)
    document.querySelectorAll("#gender-selector .hair-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#gender-selector .hair-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.selectedGender = btn.dataset.gender;
      });
    });

    // Mode buttons (Grand 8 / Quick 4 / Single Events)
    const allModeBtns = document.querySelectorAll("#mode-selector .mode-btn, #single-selector .single-btn");
    allModeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        allModeBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.selectedMode = btn.dataset.mode;
      });
    });

    // Bot slider
    const botSlider = document.getElementById("inp-bots");
    const botLbl = document.getElementById("lbl-bots");
    botSlider.addEventListener("input", () => {
      this.botsCount = parseInt(botSlider.value, 10);
      botLbl.textContent = String(this.botsCount);
    });

    // Solo Start
    document.getElementById("btn-play-solo").addEventListener("click", () => {
      audio.unlock();
      this.startSoloShow();
    });

    // Multiplayer Create / Join
    document.getElementById("btn-create-room").addEventListener("click", () => {
      audio.unlock();
      this.createMultiplayerRoom();
    });
    document.getElementById("btn-join-room").addEventListener("click", () => {
      audio.unlock();
      const code = document.getElementById("inp-room-code").value.trim().toUpperCase();
      if (code.length < 4) {
        this._setMenuError("Enter a valid 4-letter Room Code.");
        return;
      }
      this.joinMultiplayerRoom(code);
    });

    // Lobby controls
    document.getElementById("lobby-mode").addEventListener("change", (e) => {
      this._wsSend({ type: "update_settings", mode: e.target.value });
    });
    document.getElementById("lobby-bots").addEventListener("input", (e) => {
      document.getElementById("lobby-bots-val").textContent = e.target.value;
      this._wsSend({ type: "update_settings", botsCount: parseInt(e.target.value, 10) });
    });
    document.getElementById("btn-lobby-start").addEventListener("click", () => {
      audio.unlock();
      this._wsSend({ type: "start_show" });
    });
    document.getElementById("btn-lobby-leave").addEventListener("click", () => {
      this.returnToMainMenu();
    });

    // HUD buttons
    document.getElementById("btn-cam").addEventListener("click", () => this.cycleCamera());
    document.getElementById("btn-mute").addEventListener("click", (e) => {
      audio.setMuted(!audio.muted);
      e.target.textContent = audio.muted ? "🔇 MUTE" : "🔊 SFX";
    });
    document.getElementById("btn-quit").addEventListener("click", () => this.returnToMainMenu());

    // Results Next Round
    document.getElementById("btn-next-round").addEventListener("click", () => {
      if (this.netMode === "solo") {
        this._advanceSoloRound();
      } else if (this.myId === this.hostId) {
        this._wsSend({ type: "next_round" });
      }
    });

    // Podium Buttons
    document.getElementById("btn-podium-again").addEventListener("click", () => {
      if (this.netMode === "solo") {
        this.startSoloShow();
      } else if (this.myId === this.hostId) {
        this._wsSend({ type: "return_lobby" });
      } else {
        this.returnToMainMenu();
      }
    });
    document.getElementById("btn-podium-menu").addEventListener("click", () => this.returnToMainMenu());
  }

  _bindInputs() {
    window.addEventListener("keydown", (e) => {
      if (document.activeElement && ["INPUT", "SELECT"].includes(document.activeElement.tagName)) return;
      const code = e.code;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys[code]) {
        this.keys[code] = true;
        if (code === "Space") this._onJumpPressed();
        if (code === "ShiftLeft" || code === "ShiftRight" || code === "KeyE") this._onDivePressed();
        if (code === "KeyC" || code === "KeyQ") this.cycleCamera();
        if (code === "KeyR") this._onManualRespawn();
        if (code === "Tab") this._cycleSpectate();
      }
    });
    window.addEventListener("keyup", (e) => {
      this.keys[e.code] = false;
    });
  }

  _setMenuError(msg) {
    document.getElementById("menu-error").textContent = msg || "";
  }

  _showScreen(screen) {
    document.getElementById("menu-overlay").classList.toggle("active", screen === "menu");
    document.getElementById("lobby-overlay").classList.toggle("active", screen === "lobby");
    document.getElementById("results-overlay").classList.toggle("active", screen === "results");
    document.getElementById("game-hud").classList.toggle("hidden", screen !== "hud");
    document.getElementById("podium-overlay").classList.toggle("hidden", screen !== "podium");
  }

  cycleCamera() {
    this.camMode = (this.camMode + 1) % 3;
    const labels = ["🎥 CHASE", "🎥 TV WIDE", "🎥 CLOSE"];
    document.getElementById("btn-cam").textContent = labels[this.camMode];
  }

  _cycleSpectate() {
    const alive = [...this.actors.values()].filter((a) => !a.eliminated && !a.finished);
    if (!alive.length) return;
    const idx = alive.findIndex((a) => a.id === this.spectateId);
    this.spectateId = alive[(idx + 1) % alive.length].id;
  }

  _onJumpPressed() {
    const me = this.actors.get(this.myId);
    if (!me || this.phase !== "playing" || me.finished || me.eliminated || me.ragdollTimer > 0) return;
    me.jumpBuffer = 0.16;
  }

  _onDivePressed() {
    const me = this.actors.get(this.myId);
    if (!me || this.phase !== "playing" || me.finished || me.eliminated || me.ragdollTimer > 0) return;
    if (me.diveCooldown > 0 || me.splashTimer > 0) return;
    me.diveTimer = 0.42;
    me.diveCooldown = 0.72;
    const fx = Math.sin(me.ry);
    const fz = Math.cos(me.ry);
    me.vx = fx * 15.2;
    me.vz = fz * 15.2;
    me.vy = Math.max(me.vy, me.grounded ? 5.6 : 4.2);
    me.grounded = false;
    audio.playDive();
  }

  _onManualRespawn() {
    const me = this.actors.get(this.myId);
    if (!me || this.phase !== "playing" || !this.course || this.course.meta.isSurvival) return;
    if (me.finished || me.eliminated) return;
    me.x = me.checkpoint.x;
    me.y = me.checkpoint.y + 1.0;
    me.z = me.checkpoint.z;
    me.vx = me.vy = me.vz = 0;
    me.ragdollTimer = 0;
    me.splashTimer = 0;
  }

  // =========================================================================
  // SOLO SHOWDOWN LIFECYCLE
  // =========================================================================
  _getProfile() {
    const name = (document.getElementById("inp-name").value || "CHAMP").toUpperCase().trim().slice(0, 14) || "CHAMP";
    const country = (document.getElementById("inp-country").value || "IND").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3) || "IND";
    return { name, country, color: this.selectedColor, gender: this.selectedGender };
  }

  startSoloShow() {
    this._disconnectWS();
    this.netMode = "solo";
    this.myId = "local";
    this.hostId = "local";

    if (this.selectedMode === "grand8") this.roundList = [...ALL_ROUNDS];
    else if (this.selectedMode === "quick4") this.roundList = [...QUICK4_ROUNDS];
    else this.roundList = [this.selectedMode];

    this.roundIndex = 0;
    this._clearActors();

    const prof = this._getProfile();
    const me = new ContestantActor({ id: "local", ...prof, bib: 1 }, true, false);
    this.actors.set(me.id, me);
    this.actorGroup.add(me.visual.root);

    for (let i = 0; i < this.botsCount; i++) {
      const bp = BOT_PROFILES[i % BOT_PROFILES.length];
      const bot = new ContestantActor({ id: `bot_${i + 1}`, ...bp, bib: i + 2 }, false, true);
      this.actors.set(bot.id, bot);
      this.actorGroup.add(bot.visual.root);
    }

    this._startSoloRound();
  }

  _startSoloRound() {
    const rid = this.roundList[this.roundIndex] || "qualifier";
    this.roundSeed = Math.floor(Math.random() * 9000000) + 10000;
    this._loadRoundScene(rid, this.roundSeed);
    this.phase = "countdown";
    this.countdownLeft = 3.3;
    this.lastCountdownInt = 4;
    this.courseTime = 0;
    this.roundTimeLimit = rid === "wipeoutzone" ? 95 : rid === "sweeper" || rid === "hexdrop" ? 60 : 75;
    this._showScreen("hud");
    this.showBanner("3", this.course.meta.title, 1.0);
  }

  _finishSoloRound() {
    if (this.phase !== "playing") return;
    const rid = this.course.id;
    const isSurv = this.course.meta.isSurvival;
    const list = [...this.actors.values()];

    for (const a of list) {
      if (isSurv && !a.eliminated) {
        a.survivalTime = Math.max(a.survivalTime, +(this.courseTime + 0.5).toFixed(2));
      }
    }

    const ranked = isSurv
      ? [...list].sort((a, b) => b.survivalTime - a.survivalTime || a.roundWipeouts - b.roundWipeouts)
      : [...list].sort((a, b) => {
          if (a.finished !== b.finished) return a.finished ? -1 : 1;
          if (a.finished) return (a.finishTime || 999) - (b.finishTime || 999);
          return b.progress - a.progress;
        });

    ranked.forEach((a, idx) => {
      let pts = ROUND_POINTS[idx] || 5;
      if (!isSurv && a.finished && a.roundWipeouts === 0) pts += 15;
      a.lastRoundPoints = pts;
      a.totalPoints += pts;
      if (idx === 0) a.roundWins += 1;
    });

    const standings = [...list].sort((a, b) => b.totalPoints - a.totalPoints || b.roundWins - a.roundWins);
    const isFinal = this.roundIndex >= this.roundList.length - 1;

    if (isFinal) {
      this._enterPodium(standings);
    } else {
      this.phase = "results";
      this._renderResultsOverlay(rid, ranked, standings, false);
    }
  }

  _advanceSoloRound() {
    if (this.roundIndex < this.roundList.length - 1) {
      this.roundIndex++;
      this._startSoloRound();
    } else {
      const standings = [...this.actors.values()].sort((a, b) => b.totalPoints - a.totalPoints);
      this._enterPodium(standings);
    }
  }

  // =========================================================================
  // MULTIPLAYER WEBSOCKET CLIENT
  // =========================================================================
  _connectWS(onOpen) {
    this._disconnectWS();
    this._setMenuError("");
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const url = `${proto}//${location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onopen = () => {
      this._wsSend({ type: "ping", t: Date.now() });
      if (onOpen) onOpen();
    };
    ws.onmessage = (ev) => {
      try {
        this._handleWSMessage(JSON.parse(ev.data));
      } catch (_) {}
    };
    ws.onerror = () => {
      this._setMenuError("Cannot reach multiplayer server. Run `python server.py` first!");
    };
    ws.onclose = () => {
      if (this.netMode === "mp" && this.phase !== "menu") {
        this.returnToMainMenu();
        this._setMenuError("Disconnected from room server.");
      }
    };
  }

  _disconnectWS() {
    if (this.ws) {
      try {
        this.ws.close();
      } catch (_) {}
      this.ws = null;
    }
  }

  _wsSend(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  createMultiplayerRoom() {
    const prof = this._getProfile();
    this.netMode = "mp";
    this._connectWS(() => {
      this._wsSend({
        type: "create_room",
        name: prof.name,
        color: prof.color,
        country: prof.country,
        skinTone: prof.skinTone,
        hairStyle: prof.hairStyle,
        mode: this.selectedMode,
        botsCount: this.botsCount,
      });
    });
  }

  joinMultiplayerRoom(code) {
    const prof = this._getProfile();
    this.netMode = "mp";
    this._connectWS(() => {
      this._wsSend({
        type: "join_room",
        code,
        name: prof.name,
        color: prof.color,
        country: prof.country,
        skinTone: prof.skinTone,
        hairStyle: prof.hairStyle,
      });
    });
  }

  _handleWSMessage(msg) {
    if (msg.type === "pong") {
      const rtt = Date.now() - (msg.t || Date.now());
      this.serverOffsetMs = (msg.serverNowMs || Date.now()) - (Date.now() - rtt * 0.5);
      return;
    }
    if (msg.type === "error") {
      this._setMenuError(msg.message || "Room error");
      return;
    }
    if (msg.type === "joined") {
      this.myId = msg.playerId;
      this.roomCode = msg.code;
      return;
    }
    if (msg.type === "room_state") {
      this._applyRoomSnapshot(msg);
      return;
    }
    if (msg.type === "round_go") {
      if (this.phase === "countdown") {
        this.phase = "playing";
        this.courseTime = 0;
        audio.playCountdown(0);
        this.showBanner("GO!!", "RACE TO THE BUZZER!", 1.2);
      }
      return;
    }
    if (msg.type === "peer_state") {
      const a = this.actors.get(msg.id);
      if (a && !a.isLocal) {
        a.tx = msg.x;
        a.ty = msg.y;
        a.tz = msg.z;
        a.vx = msg.vx || 0;
        a.vy = msg.vy || 0;
        a.vz = msg.vz || 0;
        a.try = msg.ry || Math.PI;
        a.pose = msg.pose || "run";
        a.progress = msg.p || a.progress;
      }
      return;
    }
    if (msg.type === "bot_states") {
      if (this.myId === this.hostId) return;
      for (const b of msg.bots || []) {
        const a = this.actors.get(b.id);
        if (a && a.isBot) {
          a.tx = b.x;
          a.ty = b.y;
          a.tz = b.z;
          a.try = b.ry || Math.PI;
          a.pose = b.pose || "run";
          a.progress = b.p || a.progress;
        }
      }
      return;
    }
    if (msg.type === "world_event" && this.course) {
      const d = msg.data || {};
      if (msg.event === "door_broken") {
        if (this.course.breakDoor(d.id, this.arena)) audio.playDoorSmash();
      } else if (msg.event === "glass_reveal") {
        const res = this.course.revealGlass(d.id, this.arena);
        if (res === "trap") audio.playGlassShatter();
        else if (res === "safe") audio.playGlassSafe();
      } else if (msg.event === "hex_step") {
        this.course.triggerHexTile(d.id);
      }
      return;
    }
    if (msg.type === "wipeout_feed") {
      this._pushFeed(`💦 ${msg.playerName}: ${msg.reason}`, false);
      return;
    }
    if (msg.type === "player_finished") {
      const a = this.actors.get(msg.playerId);
      if (a) {
        a.finished = true;
        a.finishTime = msg.finishTime;
        a.progress = 1;
      }
      this._pushFeed(`🏁 ${msg.playerName} HIT THE BUZZER (${msg.finishTime}s)!`, true);
      return;
    }
    if (msg.type === "player_eliminated") {
      const a = this.actors.get(msg.playerId);
      if (a) {
        a.eliminated = true;
        a.survivalTime = msg.survivalTime;
      }
      this._pushFeed(`💦 ${msg.playerName} ELIMINATED (${msg.survivalTime}s)`, false);
      return;
    }
    if (msg.type === "round_results") {
      // Sync total points onto actors
      for (const s of msg.standings || []) {
        const a = this.actors.get(s.id);
        if (a) {
          a.totalPoints = s.totalPoints;
          a.roundWins = s.roundWins;
          a.totalWipeouts = s.totalWipeouts;
          a.lastRoundPoints = s.lastRoundPoints;
        }
      }
      if (msg.isFinal) {
        this._enterPodium(msg.standings);
      } else {
        this.phase = "results";
        this._renderResultsOverlay(msg.roundId, msg.rankings, msg.standings, true);
      }
    }
  }

  _applyRoomSnapshot(snap) {
    this.roomCode = snap.code;
    this.hostId = snap.hostId;
    this.roundList = snap.roundList || [...ALL_ROUNDS];
    this.roundIndex = snap.roundIndex || 0;
    this.roundSeed = snap.roundSeed || 12345;
    if (snap.serverNowMs) {
      this.serverOffsetMs = snap.serverNowMs - Date.now();
    }

    if (snap.phase === "lobby") {
      this.phase = "lobby";
      this._showScreen("lobby");
      document.getElementById("lobby-code").textContent = snap.code;
      const humans = (snap.players || []).filter((p) => !p.isBot);
      document.getElementById("lobby-count").textContent = String(humans.length);
      const ul = document.getElementById("lobby-players");
      ul.innerHTML = "";
      humans.forEach((p) => {
        const li = document.createElement("li");
        const isHost = p.id === snap.hostId;
        li.innerHTML = `<span><span class="p-dot" style="background:${p.color}"></span>${p.name} [${p.country}]</span><span>${isHost ? "👑 HOST" : "READY"}</span>`;
        ul.appendChild(li);
      });

      const isMeHost = this.myId === snap.hostId;
      document.getElementById("lobby-mode").value = snap.mode;
      document.getElementById("lobby-mode").disabled = !isMeHost;
      document.getElementById("lobby-bots").value = snap.botsCount;
      document.getElementById("lobby-bots").disabled = !isMeHost;
      document.getElementById("lobby-bots-val").textContent = String(snap.botsCount);
      document.getElementById("btn-lobby-start").classList.toggle("hidden", !isMeHost);
      document.getElementById("lobby-wait-note").classList.toggle("hidden", isMeHost);
      return;
    }

    if (snap.phase === "countdown" || snap.phase === "playing") {
      // Rebuild actors if needed
      this._clearActors();
      for (const p of snap.players || []) {
        const act = new ContestantActor(p, p.id === this.myId, !!p.isBot);
        this.actors.set(act.id, act);
        this.actorGroup.add(act.visual.root);
      }
      this._loadRoundScene(snap.roundId, snap.roundSeed);
      this.phase = snap.phase;
      const serverNow = Date.now() + this.serverOffsetMs;
      this.countdownLeft = Math.max(0, (snap.countdownEndMs - serverNow) / 1000);
      this.lastCountdownInt = 4;
      this.courseTime = Math.max(0, (serverNow - snap.roundStartMs) / 1000);
      this.roundTimeLimit = Math.max(30, (snap.roundDeadlineMs - snap.roundStartMs) / 1000);
      this._showScreen("hud");
    }
  }

  returnToMainMenu() {
    this._disconnectWS();
    this.netMode = "solo";
    this.phase = "menu";
    this._clearActors();
    this._loadPreviewCourse();
    this._showScreen("menu");
  }

  // =========================================================================
  // COURSE SETUP & HUD HELPERS
  // =========================================================================
  _loadRoundScene(roundId, seed) {
    this._clearCourse();
    this.course = createCourse(roundId, seed);
    this.scene.add(this.course.group);
    this.arena.setMood(this.course.meta.mood || "day");

    // Place all contestants on spawn grid
    let i = 0;
    for (const a of this.actors.values()) {
      const sp = this.course.spawns[i % this.course.spawns.length];
      a.placeAt(sp);
      i++;
    }
    this.spectateId = this.myId;
    this.lastSweeperWarn = false;

    // Update HUD labels
    const m = this.course.meta;
    document.getElementById("hud-round-num").textContent = `ROUND ${this.roundIndex + 1}/${this.roundList.length}`;
    document.getElementById("hud-round-badge").textContent = m.badge;
    document.getElementById("hud-round-title").textContent = m.title;
    document.getElementById("hud-tip-line").textContent = m.tip;
    document.getElementById("hud-progress-label").textContent = m.isSurvival
      ? "SURVIVAL SHOWDOWN — LAST ONE DRY WINS!"
      : "COURSE PROGRESS TO FINISH BUZZER";
    document.getElementById("hud-track-bar").classList.toggle("hidden", m.isSurvival);
    document.getElementById("wipeout-feed").innerHTML = "";
    document.getElementById("spectate-hint").classList.add("hidden");
  }

  showBanner(main, sub = "", duration = 1.6) {
    const el = document.getElementById("center-banner");
    document.getElementById("banner-main").textContent = main;
    const subEl = document.getElementById("banner-sub");
    subEl.textContent = sub;
    subEl.classList.toggle("hidden", !sub);
    el.classList.remove("hidden");
    this.bannerTimer = duration;
  }

  _pushFeed(text, isGood = false) {
    const feed = document.getElementById("wipeout-feed");
    const div = document.createElement("div");
    div.className = `feed-item${isGood ? " good" : ""}`;
    div.textContent = text;
    feed.prepend(div);
    while (feed.children.length > 5) feed.lastChild.remove();
    setTimeout(() => div.remove(), 4800);
  }

  _renderResultsOverlay(roundId, rankings, standings, isMP) {
    const meta = ROUND_META[roundId] || ROUND_META.qualifier;
    document.getElementById("res-kicker").textContent = `ROUND ${this.roundIndex + 1} OF ${this.roundList.length} COMPLETE!`;
    document.getElementById("res-title").textContent = meta.title;

    const rBody = document.getElementById("res-round-body");
    rBody.innerHTML = "";
    rankings.forEach((p, idx) => {
      const tr = document.createElement("tr");
      if (p.id === this.myId) tr.className = "me";
      const val = meta.isSurvival
        ? `${(p.survivalTime || 0).toFixed(1)}s`
        : p.finished
        ? `${(p.finishTime || 0).toFixed(2)}s`
        : `${Math.round((p.progress || 0) * 100)}%`;
      const clean = !meta.isSurvival && p.finished && (p.roundWipeouts || 0) === 0 ? " ⭐" : "";
      tr.innerHTML = `<td>${idx + 1}</td><td><span class="p-dot" style="background:${p.color}"></span>${p.name}</td><td>${val}${clean}</td><td>${p.roundWipeouts || 0}</td><td>+${p.lastRoundPoints || 0}</td>`;
      rBody.appendChild(tr);
    });

    const tBody = document.getElementById("res-total-body");
    tBody.innerHTML = "";
    standings.forEach((p, idx) => {
      const tr = document.createElement("tr");
      if (p.id === this.myId) tr.className = "me";
      tr.innerHTML = `<td>${idx + 1}</td><td><span class="p-dot" style="background:${p.color}"></span>${p.name}</td><td>${p.roundWins || 0}</td><td>${p.totalPoints || 0}</td>`;
      tBody.appendChild(tr);
    });

    const nextRid = this.roundList[this.roundIndex + 1];
    const nextMeta = ROUND_META[nextRid];
    document.getElementById("res-next-info").textContent = nextMeta
      ? `UP NEXT: ${nextMeta.title}`
      : "Preparing Victory Podium...";
    const nextBtn = document.getElementById("btn-next-round");
    nextBtn.classList.toggle("hidden", isMP && this.myId !== this.hostId);
    this._showScreen("results");
  }

  _enterPodium(standings) {
    this.phase = "podium";
    this._clearCourse();
    this.arena.setMood("day");
    this.podiumStage = createPodiumStage();
    this.scene.add(this.podiumStage.group);

    // Position Top 3 on pedestals, others cheering around stage!
    standings.forEach((s, idx) => {
      const act = this.actors.get(s.id);
      if (!act) return;
      if (idx < 3) {
        const sp = this.podiumStage.spots[idx];
        act.x = sp.x;
        act.y = sp.y;
        act.z = sp.z;
        act.ry = 0; // face camera (+Z)
        act.pose = "win";
      } else {
        const ang = (idx - 3) * 0.7 - 1.2;
        act.x = Math.sin(ang) * 7.8;
        act.y = 2.25;
        act.z = Math.cos(ang) * 5.2 + 2.0;
        act.ry = 0;
        act.pose = "idle";
      }
      act.visual.root.position.set(act.x, act.y, act.z);
      act.visual.root.rotation.y = act.ry;
    });

    const champ = standings[0];
    document.getElementById("podium-winner-title").textContent = champ
      ? `🏆 ${champ.name} IS WIPEOUT CHAMPION!`
      : "🏆 CHAMPION CROWNED!";
    const box = document.getElementById("podium-standings");
    box.innerHTML = "";
    standings.slice(0, 5).forEach((p, i) => {
      const medals = ["🥇", "🥈", "🥉", "#4", "#5"];
      const chip = document.createElement("div");
      chip.className = `podium-chip${i === 0 ? " gold" : ""}`;
      chip.textContent = `${medals[i]} ${p.name} — ${p.totalPoints} pts`;
      box.appendChild(chip);
    });

    audio.playBuzzerWin();
    this.arena.spawnConfetti(0, 6, 0);
    this._showScreen("podium");
  }

  // =========================================================================
  // PHYSICS & HAZARD SIMULATION (LOCAL PLAYER + SMART AI BOTS)
  // =========================================================================
  _simulateActor(a, dt, inputX, inputZ, wantJump, wantDive) {
    const c = this.course;
    if (!c) return;

    // Handling splash respawn timer
    if (a.splashTimer > 0) {
      a.splashTimer -= dt;
      a.pose = "splash";
      a.y = 0.0;
      if (a.splashTimer <= 0) {
        if (c.meta.isSurvival) {
          this._eliminateActor(a);
        } else {
          // Respawn cleanly at last checkpoint!
          a.x = a.checkpoint.x + (Math.random() - 0.5) * 1.6;
          a.y = a.checkpoint.y + 1.0;
          a.z = a.checkpoint.z;
          a.vx = a.vy = a.vz = 0;
          a.ragdollTimer = 0;
          a.diveTimer = 0;
          a.pose = "idle";
        }
      }
      return;
    }

    if (a.finished) {
      a.pose = "win";
      a.vx *= 0.85;
      a.vz *= 0.85;
      return;
    }
    if (a.eliminated) return;

    if (wantJump) a.jumpBuffer = 0.16;
    if (wantDive && a.diveCooldown <= 0 && a.ragdollTimer <= 0) {
      a.diveTimer = 0.42;
      a.diveCooldown = 0.75;
      const fx = Math.sin(a.ry);
      const fz = Math.cos(a.ry);
      a.vx = fx * 15.0;
      a.vz = fz * 15.0;
      a.vy = Math.max(a.vy, a.grounded ? 5.5 : 4.0);
      a.grounded = false;
      if (a.isLocal) audio.playDive();
    }

    if (a.diveTimer > 0) a.diveTimer = Math.max(0, a.diveTimer - dt);
    if (a.diveCooldown > 0) a.diveCooldown = Math.max(0, a.diveCooldown - dt);
    if (a.jumpBuffer > 0) a.jumpBuffer = Math.max(0, a.jumpBuffer - dt);
    if (a.ragdollTimer > 0) a.ragdollTimer = Math.max(0, a.ragdollTimer - dt);

    // Steering & acceleration
    const maxSpeed = a.isBot ? 10.6 * a.botSkill + 1.1 : 11.8;
    const len = Math.hypot(inputX, inputZ);
    const nx = len > 0.05 ? inputX / len : 0;
    const nz = len > 0.05 ? inputZ / len : 0;

    if (a.ragdollTimer <= 0 && a.diveTimer <= 0) {
      const accel = a.grounded ? 52 : 24;
      if (len > 0.05) {
        a.vx += (nx * maxSpeed - a.vx) * Math.min(1, accel * dt * 0.22);
        a.vz += (nz * maxSpeed - a.vz) * Math.min(1, accel * dt * 0.22);
        // Smooth facing yaw
        const targetYaw = Math.atan2(nx, nz);
        let diff = targetYaw - a.ry;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.ry += diff * Math.min(1, dt * 14);
      } else {
        const drag = a.grounded ? 0.8 : 0.96;
        a.vx *= Math.pow(drag, dt * 60);
        a.vz *= Math.pow(drag, dt * 60);
      }
    } else if (a.diveTimer > 0) {
      a.vx *= Math.pow(0.97, dt * 60);
      a.vz *= Math.pow(0.97, dt * 60);
    }

    // Coyote time & jump
    if (a.grounded) a.coyoteTimer = 0.14;
    else a.coyoteTimer = Math.max(0, a.coyoteTimer - dt);

    if (a.jumpBuffer > 0 && a.coyoteTimer > 0 && a.ragdollTimer <= 0) {
      a.vy = 12.6;
      a.grounded = false;
      a.coyoteTimer = 0;
      a.jumpBuffer = 0;
      if (a.isLocal) audio.playJump();
    }

    // Gravity & integrate
    a.vy -= 29.5 * dt;
    const prevY = a.y;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.z += a.vz * dt;

    // =========================================================================
    // GROUND & PLATFORM SUPPORT CHECKS
    // =========================================================================
    let bestGroundY = -999;
    let onSlippery = false;
    let standingTurntable = null;
    let standingLog = null;

    // 1. Static / Sloped Boxes
    for (const b of c.boxes) {
      const halfW = b.w * 0.5 + 0.36;
      const halfD = b.d * 0.5 + 0.36;
      if (Math.abs(a.x - b.x) <= halfW && Math.abs(a.z - b.z) <= halfD) {
        let surfY = b.topY;
        if (b.slopeZ !== 0) {
          const frac = (b.z + b.d * 0.5 - a.z) / b.d;
          const clamped = Math.max(0, Math.min(1, frac));
          surfY = b.y + b.h * 0.5 + (clamped - 0.5) * b.slopeZ;
        }
        if (prevY >= surfY - 0.85 && a.y <= surfY + 0.35 && a.vy <= 2.5) {
          if (surfY > bestGroundY) {
            bestGroundY = surfY;
            onSlippery = !!b.slippery;
          }
        }
      }
    }

    // 2. Circular Turntables / Sweeper Deck
    for (const cy of c.cylinders) {
      const dist = Math.hypot(a.x - cy.x, a.z - cy.z);
      if (dist <= cy.radius + 0.32) {
        if (prevY >= cy.topY - 0.8 && a.y <= cy.topY + 0.35 && a.vy <= 2.5) {
          if (cy.topY > bestGroundY) {
            bestGroundY = cy.topY;
            standingTurntable = cy;
          }
        }
      }
    }

    // 3. Spinning Foam Logs
    for (const l of c.logs) {
      const halfLen = l.length * 0.5 + 0.3;
      if (Math.abs(a.z - l.z) <= halfLen) {
        const dx = a.x - l.x;
        if (Math.abs(dx) <= l.radius * 0.92) {
          const surfY = l.y + Math.sqrt(Math.max(0, l.radius * l.radius - dx * dx));
          if (prevY >= surfY - 0.9 && a.y <= surfY + 0.45 && a.vy <= 2.5) {
            if (surfY > bestGroundY) {
              bestGroundY = surfY;
              standingLog = l;
            }
          }
        }
      }
    }

    // 4. Glass Bridge Tiles
    for (const g of c.glassTiles) {
      if (g.broken) continue;
      if (Math.abs(a.x - g.x) <= g.w * 0.5 + 0.25 && Math.abs(a.z - g.z) <= g.d * 0.5 + 0.25) {
        if (prevY >= g.y - 0.8 && a.y <= g.y + 0.35 && a.vy <= 2.5) {
          const res = c.revealGlass(g.id, this.arena);
          if (res) {
            this._emitWorldEvent("glass_reveal", { id: g.id });
            if (res === "trap") {
              if (a.isLocal) {
                audio.playGlassShatter();
                this.showBanner("TRAP GLASS!!", "SHATTERED!", 1.2);
                this.camShake = 0.4;
              }
              a.ragdollTimer = 0.7;
              continue; // falls right through!
            } else if (res === "safe") {
              if (a.isLocal) audio.playGlassSafe();
            }
          }
          if (!g.broken && g.y > bestGroundY) {
            bestGroundY = g.y;
          }
        }
      }
    }

    // 5. Hex-Drop Falling Foam Tiles
    for (const h of c.hexTiles) {
      if (h.state === "gone") continue;
      if (Math.hypot(a.x - h.x, a.z - h.z) <= h.r + 0.22) {
        if (prevY >= h.y - 0.85 && a.y <= h.y + 0.35 && a.vy <= 2.5) {
          if (h.y > bestGroundY) {
            bestGroundY = h.y;
            if (c.triggerHexTile(h.id)) {
              this._emitWorldEvent("hex_step", { id: h.id });
              if (a.isLocal) audio.playHexTile();
            }
          }
        }
      }
    }

    // Apply Ground Snap + Turntable / Log forces
    if (bestGroundY > -900) {
      a.y = bestGroundY;
      a.vy = 0;
      a.grounded = true;
      a.groundGap = 0;
      if (onSlippery && len < 0.05) {
        // Extra glossy slippery momentum!
        a.vx *= 1.01;
        a.vz *= 1.01;
      }
      if (standingTurntable && standingTurntable.rotSpeed) {
        const dAng = -standingTurntable.rotSpeed * dt;
        const rx = a.x - standingTurntable.x;
        const rz = a.z - standingTurntable.z;
        const cosA = Math.cos(dAng);
        const sinA = Math.sin(dAng);
        a.x = standingTurntable.x + rx * cosA - rz * sinA;
        a.z = standingTurntable.z + rx * sinA + rz * cosA;
      }
      if (standingLog) {
        // Spinning log pushes contestant sideways tangentially!
        a.x -= standingLog.spinSpeed * standingLog.radius * 0.62 * dt;
      }
    } else {
      a.grounded = false;
      a.groundGap = Math.max(0, a.y - 2.4);
    }

    // =========================================================================
    // HAZARD INTERACTIONS!
    // =========================================================================

    // A. BIG RED BALLS (Bouncy sweet-spot launch + side bounce!)
    for (const b of c.redBalls) {
      const dx = a.x - b.x;
      const dy = a.y + 0.55 - b.y;
      const dz = a.z - b.z;
      const dist = Math.hypot(dx, dy, dz);
      const hitR = b.r + 0.52;
      if (dist < hitR && dist > 0.001) {
        b.squish = 1.0;
        const nxB = dx / dist;
        const nyB = dy / dist;
        const nzB = dz / dist;
        // Push out of sphere
        a.x = b.x + nxB * hitR;
        a.y = Math.max(a.y, b.y + nyB * hitR - 0.55);
        a.z = b.z + nzB * hitR;

        if (nyB > 0.42) {
          // Awesome clean Big Red Ball bounce forward!
          a.vy = 14.0;
          a.vx = a.vx * 0.45 + nxB * 4.5;
          a.vz = Math.min(-6.8, a.vz * 0.55 - 5.2);
          a.grounded = false;
          a.diveTimer = 0;
          if (a.isLocal) {
            audio.playBoing();
            this.showBanner("CLEAN LAUNCH", "BIG RED BALLS", 0.85);
          }
        } else {
          // Glancing side hit -> hilarious comic bounce!
          a.vx = nxB * 13.5;
          a.vy = 9.5;
          a.vz = nzB * 11.5;
          a.ragdollTimer = 0.55;
          if (a.isLocal) {
            audio.playBoing();
            this.camShake = 0.35;
          }
        }
      }
    }

    // B. SWINGING PENDULUM WRECKING BALLS
    for (const p of c.pendulums) {
      const dist = Math.hypot(a.x - p.curX, a.y + 0.9 - p.curY, a.z - p.curZ);
      if (dist < p.ballR + 0.55 && a.ragdollTimer <= 0.1) {
        const pushX = (a.x - p.curX) >= 0 ? 1 : -1;
        a.vx = pushX * 15.5;
        a.vy = 8.5;
        a.vz = 4.5;
        a.ragdollTimer = 0.85;
        a.grounded = false;
        this.arena.spawnBurst(a.x, a.y + 1, a.z, 10, [0xffe600, 0xffffff], 7, 7, 18, 0.5);
        if (a.isLocal) {
          audio.playSlap();
          this.camShake = 0.5;
          this.showBanner("SMACKED!!", "WRECKING BALL HIT!", 1.0);
        }
      }
    }

    // C. SWEEPER ARMS (Jump Red Low Bar, Dive under Yellow High Bar!)
    for (const s of c.sweepers) {
      const dx = a.x - s.cx;
      const dz = a.z - s.cz;
      // Rotate into bar's local frame (bar lies along local X axis)
      const cosA = Math.cos(-s.angle);
      const sinA = Math.sin(-s.angle);
      const lx = dx * cosA - dz * sinA;
      const lz = dx * sinA + dz * cosA;
      if (Math.abs(lx) <= s.halfLen && Math.abs(lz) <= s.r + 0.45) {
        const charBottom = a.y;
        const charTop = a.y + (a.diveTimer > 0 ? 0.85 : 1.95);
        if (s.y + s.r > charBottom + 0.12 && s.y - s.r < charTop - 0.1) {
          if (a.ragdollTimer <= 0.1) {
            const outDist = Math.max(0.5, Math.hypot(dx, dz));
            a.vx = (dx / outDist) * 14.5;
            a.vz = (dz / outDist) * 14.5;
            a.vy = 8.8;
            a.ragdollTimer = 0.9;
            a.grounded = false;
            this.arena.spawnBurst(a.x, a.y + 1, a.z, 12, [0xff1744, 0xffe600], 8, 8, 18, 0.55);
            if (a.isLocal) {
              audio.playSlap();
              this.camShake = 0.55;
              this.showBanner("SWEPT!!", s.highBar ? "DUCK UNDER YELLOW WITH [SHIFT/E]!" : "JUMP OVER RED BAR!", 1.15);
            }
          }
        }
      }
    }

    // D. SUCKER PUNCH WALL BOXING GLOVES
    for (const g of c.punchGloves) {
      if (!g.extended) continue;
      const dist = Math.hypot(a.x - g.curX, a.y + 0.9 - g.y, a.z - g.z);
      if (dist < g.radius + 0.52 && a.ragdollTimer <= 0.1) {
        a.vx = g.side * 18.5;
        a.vy = 9.2;
        a.vz = 2.0;
        a.ragdollTimer = 0.95;
        a.grounded = false;
        this.arena.spawnBurst(a.x, a.y + 1, a.z, 14, [0xff1744, 0xffe600, 0xffffff], 9, 8, 18, 0.6);
        if (a.isLocal) {
          audio.playSlap();
          this.camShake = 0.6;
          this.showBanner("SUCKER PUNCHED!!", "LAUNCHED OFF THE LEDGE!", 1.2);
        }
      }
    }

    // E. TAKESHI'S CASTLE DOOR DASH WALLS
    for (const wall of c.doorWalls) {
      if (Math.abs(a.z - wall.z) < 0.95 && a.y < 6.5) {
        let passedDoor = false;
        for (const d of wall.doors) {
          if (Math.abs(a.x - d.x) <= d.w * 0.48) {
            if (d.broken) {
              passedDoor = true;
            } else if (d.breakable) {
              c.breakDoor(d.id, this.arena);
              this._emitWorldEvent("door_broken", { id: d.id });
              passedDoor = true;
              if (a.isLocal) {
                audio.playDoorSmash();
                this.showBanner("SMASH!!", "REAL FOAM DOOR!", 0.8);
              }
            } else {
              // SOLID WOOD DOOR -> BONK!!
              a.z = wall.z + 1.05;
              a.vz = 11.5;
              a.vy = 5.0;
              a.ragdollTimer = 0.45;
              if (a.isLocal) {
                audio.playBonk();
                this.camShake = 0.42;
                this.showBanner("BONK!!", "SOLID DOOR! TRY ANOTHER!", 1.0);
              }
            }
            break;
          }
        }
        // Hit pillar between doors
        if (!passedDoor && a.ragdollTimer <= 0) {
          a.z = wall.z + 1.0;
          a.vz = Math.max(2, a.vz);
        }
      }
    }

    // F. ROLLING AVALANCHE BOULDERS
    for (const b of c.boulders) {
      const dist = Math.hypot(a.x - b.curX, a.y + 0.9 - b.curY, a.z - b.curZ);
      if (dist < b.r + 0.55 && a.ragdollTimer <= 0.1) {
        a.vx = (a.x >= b.curX ? 1 : -1) * 9.5;
        a.vy = 7.5;
        a.vz = 14.5;
        a.ragdollTimer = 0.85;
        a.grounded = false;
        if (a.isLocal) {
          audio.playSlap();
          this.camShake = 0.5;
          this.showBanner("AVALANCHE!!", "BOWLED OVER BY BOULDER!", 1.1);
        }
      }
    }

    // G. MOUNT WIPEOUT SLIDING PUSHERS
    for (const p of c.pushers) {
      if (
        Math.abs(a.x - p.curX) <= p.w * 0.5 + 0.42 &&
        Math.abs(a.z - p.z) <= p.d * 0.5 + 0.42 &&
        Math.abs(a.y + 0.8 - p.y) <= p.h * 0.5 + 0.45 &&
        a.ragdollTimer <= 0.1
      ) {
        const dir = a.x >= p.curX ? 1 : -1;
        a.vx = dir * 15.5;
        a.vy = 7.2;
        a.vz = 6.5;
        a.ragdollTimer = 0.75;
        a.grounded = false;
        if (a.isLocal) {
          audio.playSlap();
          this.camShake = 0.45;
          this.showBanner("SHOVED!!", "WATCH THE YELLOW PUSHERS!", 1.0);
        }
      }
    }

    // =========================================================================
    // CHECKPOINTS, PROGRESS, FINISH BUZZER & LAKE SPLASH!
    // =========================================================================
    if (!c.meta.isSurvival) {
      for (let ci = a.checkpointIdx + 1; ci < c.checkpoints.length; ci++) {
        const cp = c.checkpoints[ci];
        if (a.z <= cp.z + 3.5 && a.grounded) {
          a.checkpointIdx = ci;
          a.checkpoint = { x: cp.x, y: cp.y, z: cp.z };
          if (a.isLocal) {
            audio.playCheckpoint();
            this.showBanner("CHECKPOINT!", "SAVED!", 0.9);
          }
        }
      }

      const span = Math.max(10, c.startZ - c.finishZ);
      a.progress = Math.max(a.progress, Math.min(0.99, (c.startZ - a.z) / span));

      // Finish Buzzer check!
      if (c.finishBuzzer) {
        const fb = c.finishBuzzer;
        const dFin = Math.hypot(a.x - fb.x, a.z - fb.z);
        if (dFin <= fb.r && Math.abs(a.y - fb.y) < 3.2) {
          this._finishActor(a);
        }
      }
    }

    // Water Splash Wipeout!
    if (a.y < 0.22) {
      a.splashTimer = 0.68;
      a.roundWipeouts += 1;
      a.totalWipeouts += 1;
      a.vx = a.vy = a.vz = 0;
      this.arena.spawnSplash(a.x, a.z);
      const quip = WIPEOUT_QUIPS[Math.floor(Math.random() * WIPEOUT_QUIPS.length)];
      if (a.isLocal) {
        audio.playSplash(true);
        this.camShake = 0.45;
        this.showBanner("WIPEOUT!!", c.meta.isSurvival ? "ELIMINATED!" : "RESPAWNING AT CHECKPOINT...", 1.15);
      }
      this._pushFeed(`💦 ${a.name}: ${quip}`, false);
      if (this.netMode === "mp" && (a.isLocal || (a.isBot && this.myId === this.hostId))) {
        this._wsSend({ type: "round_event", event: "wipeout_splash", playerId: a.id, reason: quip });
      }
    }

    // Choose expressive pose
    const horizSpeed = Math.hypot(a.vx, a.vz);
    if (a.ragdollTimer > 0) a.pose = "ragdoll";
    else if (a.diveTimer > 0) a.pose = "dive";
    else if (!a.grounded) a.pose = "jump";
    else if (horizSpeed > 0.7) a.pose = "run";
    else a.pose = "idle";
  }

  _finishActor(a) {
    if (a.finished) return;
    a.finished = true;
    a.finishTime = +this.courseTime.toFixed(2);
    a.progress = 1.0;
    a.pose = "win";
    this.arena.spawnConfetti(a.x, a.y + 1, a.z);

    if (a.isLocal) {
      audio.playBuzzerWin();
      this.slowMoTimer = 0.65;
      this.showBanner("BUZZER SLAMMED!!", `FINISHED IN ${a.finishTime}s!`, 2.0);
      document.getElementById("spectate-hint").classList.remove("hidden");
    }
    this._pushFeed(`🏁 ${a.name} FINISHED IN ${a.finishTime}s!`, true);

    if (this.netMode === "mp" && (a.isLocal || (a.isBot && this.myId === this.hostId))) {
      this._wsSend({ type: "round_event", event: "finished", playerId: a.id, time: a.finishTime });
    }
  }

  _eliminateActor(a) {
    if (a.eliminated) return;
    a.eliminated = true;
    a.survivalTime = +this.courseTime.toFixed(2);
    a.visual.root.visible = false;
    if (a.isLocal) {
      document.getElementById("spectate-hint").classList.remove("hidden");
      this._cycleSpectate();
    }
    if (this.netMode === "mp" && (a.isLocal || (a.isBot && this.myId === this.hostId))) {
      this._wsSend({ type: "round_event", event: "eliminated", playerId: a.id });
    }
  }

  _emitWorldEvent(event, data) {
    if (this.netMode === "mp") {
      this._wsSend({ type: "round_event", event, data });
    }
  }

  // =========================================================================
  // SMART, FUNNY AI BOT CONTROLLER (TAILORED FOR ALL 8 ROUNDS!)
  // =========================================================================
  _stepBot(bot, dt) {
    const c = this.course;
    if (!c || bot.finished || bot.eliminated || bot.splashTimer > 0) {
      this._simulateActor(bot, dt, 0, 0, false, false);
      return;
    }

    let ix = 0;
    let iz = -1;
    let wantJump = false;
    let wantDive = false;

    if (c.id === "sweeper") {
      // Orbit around arena ring & jump low red bar / dive yellow high bar!
      const dx = bot.x - 0;
      const dz = bot.z - -18;
      const dist = Math.hypot(dx, dz) || 1;
      // Stay near radius ~8.0
      const targetR = 7.8 + bot.botStrafeBias;
      const radPull = (targetR - dist) * 0.4;
      ix = (dx / dist) * radPull - (dz / dist) * 0.65;
      iz = (dz / dist) * radPull + (dx / dist) * 0.65;

      for (const s of c.sweepers) {
        const cosA = Math.cos(-s.angle);
        const sinA = Math.sin(-s.angle);
        const lz = dx * sinA + dz * cosA;
        if (Math.abs(lz) < 2.2) {
          if (!s.highBar && bot.grounded && Math.random() < 0.25 * bot.botSkill) wantJump = true;
          if (s.highBar && bot.diveCooldown <= 0 && Math.random() < 0.2 * bot.botSkill) wantDive = true;
        }
      }
    } else if (c.id === "hexdrop") {
      // Seek nearest solid hex tile on current layer!
      let bestTile = null;
      let bestScore = -999;
      for (const h of c.hexTiles) {
        if (h.state !== "solid") continue;
        if (Math.abs(h.y - bot.y) > 2.2) continue;
        const d = Math.hypot(h.x - bot.x, h.z - bot.z);
        if (d < 0.6) continue;
        const sc = -d + (Math.hypot(h.x, h.z + 18) < 9 ? 1.5 : 0);
        if (sc > bestScore) {
          bestScore = sc;
          bestTile = h;
        }
      }
      if (bestTile) {
        ix = bestTile.x - bot.x;
        iz = bestTile.z - bot.z;
        const d = Math.hypot(ix, iz);
        if (d > 2.8 && d < 6.5 && bot.grounded) wantJump = true;
      }
    } else {
      // Race Courses: steer toward smart target X along -Z!
      let targetX = bot.botStrafeBias;

      // Aim for next Big Red Ball when approaching them
      for (const b of c.redBalls) {
        if (b.z < bot.z + 1.5 && b.z > bot.z - 9.5) {
          targetX = b.x;
          if (bot.grounded && bot.z - b.z < 5.6 && bot.z - b.z > 2.5) wantJump = true;
          break;
        }
      }

      // Door Dash: head for already broken door, else pick a door!
      if (c.doorWalls.length) {
        for (let wi = 0; wi < c.doorWalls.length; wi++) {
          const w = c.doorWalls[wi];
          if (w.z < bot.z + 0.5 && w.z > bot.z - 15) {
            const brokenDoor = w.doors.find((d) => d.broken);
            if (brokenDoor) {
              targetX = brokenDoor.x;
            } else {
              if (bot.botDoorChoice[wi] === undefined) {
                bot.botDoorChoice[wi] = Math.floor(Math.random() * w.doors.length);
              }
              const chosen = w.doors[bot.botDoorChoice[wi]];
              targetX = chosen.x;
              // If bot got bonked, switch door!
              if (bot.ragdollTimer > 0.1) {
                bot.botDoorChoice[wi] = (bot.botDoorChoice[wi] + 1) % w.doors.length;
              }
            }
            break;
          }
        }
      }

      // Glass Bridge: follow green revealed safe tile, else guess!
      if (c.glassTiles.length) {
        for (let row = 0; row < 9; row++) {
          const left = c.glassTiles[row * 2];
          const right = c.glassTiles[row * 2 + 1];
          if (!left || !right) continue;
          if (left.z < bot.z + 1.0 && left.z > bot.z - 6.8) {
            if (left.revealed && left.safe) targetX = left.x;
            else if (right.revealed && right.safe) targetX = right.x;
            else if (left.broken) targetX = right.x;
            else if (right.broken) targetX = left.x;
            else {
              if (bot.botGlassChoice[row] === undefined) {
                bot.botGlassChoice[row] = Math.random() < 0.5 ? left.x : right.x;
              }
              targetX = bot.botGlassChoice[row];
            }
            if (bot.grounded && bot.z - left.z > 2.4 && bot.z - left.z < 5.0) wantJump = true;
            break;
          }
        }
      }

      // Punch Wall: hug outer edge of ledge
      if (c.id === "punchwall") {
        targetX = bot.z > -50 ? 1.55 : -1.55;
      }

      // Spinning Logs: stay centered on log & jump gaps!
      if (c.id === "rollinglogs" && bot.z > -45) {
        targetX = 0;
        for (const l of c.logs) {
          if (Math.abs(bot.z - (l.z + l.length * 0.5 + 1.2)) < 1.2 && bot.grounded) wantJump = true;
        }
      }

      // Avalanche Boulders: sidestep incoming boulder in lane
      for (const b of c.boulders) {
        if (Math.abs(b.curX - bot.x) < 2.2 && b.curZ < bot.z && bot.z - b.curZ < 11) {
          targetX = b.curX > 0 ? -3.8 : 3.8;
        }
      }

      // Wipeout Zone Sweeper jump
      for (const s of c.sweepers) {
        if (Math.hypot(bot.x - s.cx, bot.z - s.cz) < s.halfLen + 1 && bot.grounded) {
          if (Math.random() < 0.08) wantJump = true;
        }
      }

      // Head straight for finish buzzer at the end
      if (c.finishBuzzer && bot.z < c.finishBuzzer.z + 12) {
        targetX = c.finishBuzzer.x;
      }

      const dx = targetX - bot.x;
      ix = Math.max(-1, Math.min(1, dx * 0.55));
      iz = -1;

      // Jump across general platform gaps!
      if (bot.grounded && !this._hasFloorAhead(bot.x, bot.y, bot.z - 2.2) && c.id !== "glassbridge") {
        wantJump = true;
      }
    }

    this._simulateActor(bot, dt, ix, iz, wantJump, wantDive);
  }

  _hasFloorAhead(x, y, z) {
    const c = this.course;
    if (!c) return true;
    for (const b of c.boxes) {
      if (Math.abs(x - b.x) <= b.w * 0.5 && Math.abs(z - b.z) <= b.d * 0.5) return true;
    }
    for (const cy of c.cylinders) {
      if (Math.hypot(x - cy.x, z - cy.z) <= cy.radius) return true;
    }
    for (const l of c.logs) {
      if (Math.abs(z - l.z) <= l.length * 0.5 && Math.abs(x - l.x) <= l.radius) return true;
    }
    return false;
  }

  // =========================================================================
  // MAIN GAME LOOP
  // =========================================================================
  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    let rawDt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.elapsedGlobal += rawDt;

    // Dramatic brief slow-mo finish crossing!
    let dt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      dt = rawDt * 0.32;
    }

    // Banner auto-hide
    if (this.bannerTimer > 0) {
      this.bannerTimer -= rawDt;
      if (this.bannerTimer <= 0) {
        document.getElementById("center-banner").classList.add("hidden");
      }
    }

    this.arena.update(dt, this.elapsedGlobal);

    // MENU / LOBBY PREVIEW CAMERA
    if (this.phase === "menu" || this.phase === "lobby") {
      if (this.course) this.course.update(this.elapsedGlobal, dt);
      const a = this.elapsedGlobal * 0.22;
      this.camera.position.set(Math.sin(a) * 26, 17, -42 + Math.cos(a) * 38);
      this.camera.lookAt(0, 3.5, -45);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // PODIUM CELEBRATION CAMERA
    if (this.phase === "podium") {
      this.podiumConfettiAccum += rawDt;
      if (this.podiumConfettiAccum > 1.7) {
        this.podiumConfettiAccum = 0;
        this.arena.spawnConfetti((Math.random() - 0.5) * 8, 5.5, (Math.random() - 0.5) * 4);
      }
      for (const act of this.actors.values()) {
        act.visual.updateAnimation(rawDt, act.pose, 0, 0);
      }
      const a = Math.sin(this.elapsedGlobal * 0.45) * 0.55;
      this.camera.position.set(Math.sin(a) * 14, 7.6, Math.cos(a) * 14);
      this.camera.lookAt(0, 4.8, 0);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // COUNTDOWN PHASE
    if (this.phase === "countdown") {
      this.countdownLeft -= rawDt;
      const ceil = Math.ceil(this.countdownLeft);
      if (ceil < this.lastCountdownInt && ceil > 0) {
        this.lastCountdownInt = ceil;
        audio.playCountdown(ceil);
        this.showBanner(String(ceil), this.course.meta.title, 0.95);
      }
      if (this.countdownLeft <= 0 && this.netMode === "solo") {
        this.phase = "playing";
        this.courseTime = 0;
        audio.playCountdown(0);
        this.showBanner("GO!!", "WIPEOUT ROYALE!", 1.2);
      }
      if (this.course) this.course.update(0, dt);
    }

    // PLAYING PHASE
    if (this.phase === "playing" && this.course) {
      this.courseTime += dt;
      this.course.update(this.courseTime, dt);

      // Sweeper Reverse Alert!
      if (this.course.sweeperReverseAlert && !this.lastSweeperWarn) {
        this.lastSweeperWarn = true;
        audio.playWarningBeep();
        this.showBanner("⚠ REVERSE!!", "SWEEPER CHANGING DIRECTION!", 1.3);
      } else if (!this.course.sweeperReverseAlert) {
        this.lastSweeperWarn = false;
      }

      // 1. Local Player Input
      const me = this.actors.get(this.myId);
      if (me) {
        let ix = 0;
        let iz = 0;
        if (this.keys["KeyA"] || this.keys["ArrowLeft"]) ix -= 1;
        if (this.keys["KeyD"] || this.keys["ArrowRight"]) ix += 1;
        if (this.keys["KeyW"] || this.keys["ArrowUp"]) iz -= 1;
        if (this.keys["KeyS"] || this.keys["ArrowDown"]) iz += 1;
        this._simulateActor(me, dt, ix, iz, false, false);
      }

      // 2. Bots (simulated locally in solo, or by Host in multiplayer!)
      const simBots = this.netMode === "solo" || this.myId === this.hostId;
      for (const a of this.actors.values()) {
        if (a.isLocal) continue;
        if (a.isBot && simBots) {
          this._stepBot(a, dt);
        } else {
          // Smooth remote interpolation
          const k = Math.min(1, dt * 14);
          a.x += (a.tx - a.x) * k;
          a.y += (a.ty - a.y) * k;
          a.z += (a.tz - a.z) * k;
          let diff = a.try - a.ry;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          a.ry += diff * k;
        }
      }

      // 2b. Soft physical shoulder-to-shoulder separation so athletes never clip inside each other!
      const actorArr = [...this.actors.values()];
      for (let i = 0; i < actorArr.length; i++) {
        const a1 = actorArr[i];
        if (a1.eliminated || a1.splashTimer > 0) continue;
        for (let j = i + 1; j < actorArr.length; j++) {
          const a2 = actorArr[j];
          if (a2.eliminated || a2.splashTimer > 0) continue;
          if (Math.abs(a1.y - a2.y) > 1.5) continue;
          const dx = a2.x - a1.x;
          const dz = a2.z - a1.z;
          const d = Math.hypot(dx, dz);
          const minDist = 0.82;
          if (d > 0.001 && d < minDist) {
            const push = (minDist - d) * 0.5;
            const nx = dx / d;
            const nz = dz / d;
            a1.x -= nx * push;
            a1.z -= nz * push;
            a2.x += nx * push;
            a2.z += nz * push;
          }
        }
      }

      // 3. Multiplayer network sync (20Hz)
      if (this.netMode === "mp") {
        this.netSendAccum += rawDt;
        if (this.netSendAccum >= 0.05 && me) {
          this.netSendAccum = 0;
          this._wsSend({
            type: "state",
            x: +me.x.toFixed(2),
            y: +me.y.toFixed(2),
            z: +me.z.toFixed(2),
            vx: +me.vx.toFixed(1),
            vy: +me.vy.toFixed(1),
            vz: +me.vz.toFixed(1),
            ry: +me.ry.toFixed(2),
            pose: me.pose,
            p: +me.progress.toFixed(3),
          });
        }
        if (this.myId === this.hostId) {
          this.botSendAccum += rawDt;
          if (this.botSendAccum >= 0.075) {
            this.botSendAccum = 0;
            const bots = [];
            for (const a of this.actors.values()) {
              if (!a.isBot) continue;
              bots.push({
                id: a.id,
                x: +a.x.toFixed(2),
                y: +a.y.toFixed(2),
                z: +a.z.toFixed(2),
                ry: +a.ry.toFixed(2),
                pose: a.pose,
                p: +a.progress.toFixed(3),
              });
            }
            if (bots.length) this._wsSend({ type: "bot_states", bots });
          }
        }
      }

      // 4. Solo Round Completion Check
      if (this.netMode === "solo") {
        const list = [...this.actors.values()];
        if (this.course.meta.isSurvival) {
          const alive = list.filter((x) => !x.eliminated);
          if ((list.length > 1 && alive.length <= 1) || (list.length === 1 && alive.length === 0) || this.courseTime >= this.roundTimeLimit) {
            this._finishSoloRound();
          }
        } else {
          const meDone = me && me.finished;
          const allDone = list.every((x) => x.finished);
          if (allDone || this.courseTime >= this.roundTimeLimit) {
            this._finishSoloRound();
          } else if (meDone) {
            this.roundEndHold += rawDt;
            if (this.roundEndHold >= 2.6) {
              this.roundEndHold = 0;
              this._finishSoloRound();
            }
          } else {
            this.roundEndHold = 0;
          }
        }
      }
    }

    // Update all 3D contestant meshes & animations
    for (const a of this.actors.values()) {
      a.visual.root.position.set(a.x, a.y, a.z);
      a.visual.root.rotation.y = a.ry;
      a.visual.updateAnimation(dt, a.pose, Math.hypot(a.vx, a.vz), a.groundGap);
    }

    this._updateCamera(rawDt);
    this._updateHUD();
    this.renderer.render(this.scene, this.camera);
  }

  _updateCamera(dt) {
    let target = this.actors.get(this.myId);
    if (!target || target.eliminated || (target.finished && this.spectateId && this.spectateId !== this.myId)) {
      target = this.actors.get(this.spectateId) || [...this.actors.values()].find((a) => !a.eliminated) || target;
    }
    if (!target) return;

    const isArenaRound = this.course && this.course.meta.isSurvival;
    let desX, desY, desZ, lookX, lookY, lookZ;

    if (isArenaRound) {
      // Elevated angled TV game-show view of circular Sweeper / Hex-Drop arena!
      const zoom = this.camMode === 1 ? 1.25 : this.camMode === 2 ? 0.78 : 1.0;
      desX = target.x * 0.45;
      desY = (target.y + 15.5) * zoom;
      desZ = target.z * 0.45 + 14.5 * zoom - 4;
      lookX = target.x * 0.65;
      lookY = target.y + 0.5;
      lookZ = target.z * 0.65 - 6;
    } else if (this.camMode === 1) {
      // TV WIDE broadcast angle
      desX = target.x * 0.5 + 11;
      desY = target.y + 12.5;
      desZ = target.z + 16;
      lookX = target.x;
      lookY = target.y + 1.5;
      lookZ = target.z - 8;
    } else if (this.camMode === 2) {
      // CLOSE action angle
      desX = target.x;
      desY = target.y + 4.4;
      desZ = target.z + 7.2;
      lookX = target.x;
      lookY = target.y + 1.6;
      lookZ = target.z - 6;
    } else {
      // DEFAULT CRISP CHASE CAMERA
      desX = target.x * 0.78;
      desY = target.y + 6.8;
      desZ = target.z + 11.4;
      lookX = target.x * 0.85;
      lookY = target.y + 1.6;
      lookZ = target.z - 7.5;
    }

    const lerp = Math.min(1, dt * 7.5);
    this.camera.position.x += (desX - this.camera.position.x) * lerp;
    this.camera.position.y += (desY - this.camera.position.y) * lerp;
    this.camera.position.z += (desZ - this.camera.position.z) * lerp;

    if (this.camShake > 0) {
      this.camShake = Math.max(0, this.camShake - dt * 1.8);
      this.camera.position.x += (Math.random() - 0.5) * this.camShake * 1.1;
      this.camera.position.y += (Math.random() - 0.5) * this.camShake * 1.1;
    }
    this.camera.lookAt(lookX, lookY, lookZ);
  }

  _updateHUD() {
    if (this.phase !== "playing" && this.phase !== "countdown") return;
    const me = this.actors.get(this.myId);
    const rem = Math.max(0, this.roundTimeLimit - this.courseTime);
    document.getElementById("hud-timer").textContent = `${rem.toFixed(1)}s`;
    if (me) {
      document.getElementById("hud-wipeouts").textContent = String(me.roundWipeouts);
      document.getElementById("hud-points").textContent = String(me.totalPoints);
    }

    // Live ranking list
    const list = [...this.actors.values()];
    const isSurv = this.course && this.course.meta.isSurvival;
    const sorted = isSurv
      ? list.sort((a, b) => (a.eliminated ? 1 : 0) - (b.eliminated ? 1 : 0) || b.survivalTime - a.survivalTime)
      : list.sort((a, b) => {
          if (a.finished !== b.finished) return a.finished ? -1 : 1;
          if (a.finished) return (a.finishTime || 999) - (b.finishTime || 999);
          return b.progress - a.progress;
        });

    const rankBox = document.getElementById("hud-rank-list");
    rankBox.innerHTML = "";
    sorted.slice(0, 6).forEach((a, i) => {
      const row = document.createElement("div");
      row.className = `rank-row${a.id === this.myId ? " me" : ""}`;
      const status = isSurv
        ? a.eliminated
          ? "💦 OUT"
          : "🟢 DRY"
        : a.finished
        ? `🏁 ${a.finishTime}s`
        : `${Math.round(a.progress * 100)}%`;
      row.innerHTML = `<span>${i + 1}. ${a.name.slice(0, 10)}</span><span>${status}</span>`;
      rankBox.appendChild(row);
    });

    // Progress dots bar
    if (!isSurv) {
      const dotsEl = document.getElementById("hud-track-dots");
      dotsEl.innerHTML = "";
      for (const a of list) {
        const d = document.createElement("div");
        d.className = `track-dot${a.id === this.myId ? " me" : ""}`;
        d.style.left = `${Math.max(2, Math.min(98, a.progress * 100))}%`;
        d.style.background = a.color;
        dotsEl.appendChild(d);
      }
    }
  }
}

window.wipeoutGame = new WipeoutRoyaleGame();
