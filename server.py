#!/usr/bin/env python3
"""
Wipeout Royale 3D — Authoritative Pure-Stdlib Asyncio HTTP + RFC 6455 WebSocket Server
Zero external dependencies. Supports Render ($PORT) and local play (default 8098).
"""

import asyncio
import base64
import hashlib
import json
import mimetypes
import os
import random
import struct
import time
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

PORT = int(os.environ.get("PORT", "8098"))
HOST = "0.0.0.0"
BASE_DIR = Path(__file__).resolve().parent
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

ALL_ROUNDS = [
    "qualifier",
    "sweeper",
    "punchwall",
    "doordash",
    "rollinglogs",
    "glassbridge",
    "hexdrop",
    "wipeoutzone",
]

QUICK4_ROUNDS = [
    "qualifier",
    "sweeper",
    "punchwall",
    "wipeoutzone",
]

SURVIVAL_ROUNDS = {"sweeper", "hexdrop"}
VALID_MODES = {"grand8", "quick4", *ALL_ROUNDS}
ROUND_POINTS = [100, 80, 65, 55, 45, 35, 25, 15, 10, 5]

ROUND_DURATIONS = {
    "qualifier": 75.0,
    "sweeper": 60.0,
    "punchwall": 70.0,
    "doordash": 65.0,
    "rollinglogs": 75.0,
    "glassbridge": 80.0,
    "hexdrop": 65.0,
    "wipeoutzone": 95.0,
}

MAX_HUMANS = 6
MAX_BOTS = 6

BOT_PROFILES = [
    {"name": "MARCUS-PRO", "color": "#ff2b5e", "country": "USA", "skinTone": "#704226", "hairStyle": 0},
    {"name": "KENJI-RUN", "color": "#00d4ff", "country": "JPN", "skinTone": "#f1c7a5", "hairStyle": 1},
    {"name": "CLAIRE-GBR", "color": "#ffe600", "country": "GBR", "skinTone": "#dfaa82", "hairStyle": 2},
    {"name": "SOFIA-BRA", "color": "#a855f7", "country": "BRA", "skinTone": "#c6895b", "hairStyle": 2},
    {"name": "ARJUN-IND", "color": "#00e676", "country": "IND", "skinTone": "#a3673d", "hairStyle": 1},
    {"name": "LIAM-AUS", "color": "#ff6d00", "country": "AUS", "skinTone": "#f1c7a5", "hairStyle": 0},
]

MIME_OVERRIDES = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".fbx": "application/octet-stream",
    ".glb": "model/gltf-binary",
    ".hdr": "application/octet-stream",
}


def now_ms() -> int:
    return int(time.time() * 1000)


def sanitize_name(raw: str, fallback: str = "PLAYER") -> str:
    cleaned = "".join(ch for ch in str(raw or "").upper().strip() if ch.isalnum() or ch in "-_ ")
    cleaned = cleaned.strip()[:16]
    return cleaned or fallback


def sanitize_color(raw: str, fallback: str = "#ff3b5c") -> str:
    s = str(raw or "").strip()
    if len(s) == 7 and s.startswith("#") and all(c in "0123456789abcdefABCDEF" for c in s[1:]):
        return s.lower()
    return fallback


def sanitize_country(raw: str, fallback: str = "IND") -> str:
    cleaned = "".join(ch for ch in str(raw or "").upper().strip() if ch.isalpha())[:3]
    return cleaned if len(cleaned) >= 2 else fallback


class WSClient:
    def __init__(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter, client_id: str):
        self.reader = reader
        self.writer = writer
        self.id = client_id
        self.room_code: Optional[str] = None
        self.closed = False
        self._write_lock = asyncio.Lock()

    async def send_json(self, payload: dict) -> None:
        if self.closed:
            return
        data = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        await self.send_frame(0x1, data)

    async def send_frame(self, opcode: int, payload: bytes) -> None:
        if self.closed:
            return
        header = bytearray()
        header.append(0x80 | (opcode & 0x0F))
        length = len(payload)
        if length < 126:
            header.append(length)
        elif length < 65536:
            header.append(126)
            header.extend(struct.pack("!H", length))
        else:
            header.append(127)
            header.extend(struct.pack("!Q", length))
        try:
            async with self._write_lock:
                self.writer.write(bytes(header) + payload)
                await self.writer.drain()
        except Exception:
            self.closed = True

    async def close(self) -> None:
        if self.closed:
            return
        self.closed = True
        try:
            self.writer.close()
            await self.writer.wait_closed()
        except Exception:
            pass


class PlayerSlot:
    def __init__(self, pid: str, name: str, color: str, country: str, is_bot: bool = False, bib: int = 1, skin_tone: str = "#c6895b", hair_style: int = 0):
        self.id = pid
        self.name = name
        self.color = color
        self.country = country
        self.is_bot = is_bot
        self.bib = bib
        self.skin_tone = skin_tone
        self.hair_style = hair_style
        self.total_points = 0
        self.total_wipeouts = 0
        self.round_wins = 0
        # Per-round tracking
        self.finished = False
        self.eliminated = False
        self.finish_time: Optional[float] = None
        self.survival_time: float = 0.0
        self.progress: float = 0.0
        self.round_wipeouts: int = 0
        self.last_round_points: int = 0

    def reset_for_round(self) -> None:
        self.finished = False
        self.eliminated = False
        self.finish_time = None
        self.survival_time = 0.0
        self.progress = 0.0
        self.round_wipeouts = 0
        self.last_round_points = 0

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "color": self.color,
            "country": self.country,
            "isBot": self.is_bot,
            "bib": self.bib,
            "skinTone": self.skin_tone,
            "hairStyle": self.hair_style,
            "totalPoints": self.total_points,
            "totalWipeouts": self.total_wipeouts,
            "roundWins": self.round_wins,
            "finished": self.finished,
            "eliminated": self.eliminated,
            "finishTime": self.finish_time,
            "survivalTime": self.survival_time,
            "progress": round(self.progress, 3),
            "roundWipeouts": self.round_wipeouts,
            "lastRoundPoints": self.last_round_points,
        }


class GameRoom:
    def __init__(self, code: str, host_client: WSClient, host_name: str, color: str, country: str, mode: str, bots: int, skin_tone: str = "#c6895b", hair_style: int = 0):
        self.code = code
        self.host_id = host_client.id
        self.clients: Dict[str, WSClient] = {host_client.id: host_client}
        self.players: Dict[str, PlayerSlot] = {}
        self.mode = mode if mode in VALID_MODES else "grand8"
        self.bots_count = max(0, min(MAX_BOTS, int(bots)))
        self.phase = "lobby"  # lobby | countdown | playing | results | podium
        self.round_list: List[str] = self._build_round_list()
        self.round_index = 0
        self.round_seed = random.randint(10000, 9999999)
        self.round_start_ms = 0
        self.countdown_end_ms = 0
        self.round_deadline_ms = 0
        self.round_task: Optional[asyncio.Task] = None
        self.world_events: List[dict] = []
        self.created_at = time.time()

        self.players[host_client.id] = PlayerSlot(
            host_client.id, host_name, color, country, is_bot=False, bib=1, skin_tone=skin_tone, hair_style=hair_style
        )
        host_client.room_code = code

    def _build_round_list(self) -> List[str]:
        if self.mode == "grand8":
            return list(ALL_ROUNDS)
        if self.mode == "quick4":
            return list(QUICK4_ROUNDS)
        if self.mode in ALL_ROUNDS:
            return [self.mode]
        return list(ALL_ROUNDS)

    def current_round_id(self) -> str:
        if 0 <= self.round_index < len(self.round_list):
            return self.round_list[self.round_index]
        return "qualifier"

    def _sync_bots(self) -> None:
        # Remove existing bots
        for pid in [k for k, p in self.players.items() if p.is_bot]:
            del self.players[pid]
        # Add requested bots
        human_count = len(self.players)
        allowed = min(self.bots_count, max(0, 10 - human_count))
        for i in range(allowed):
            prof = BOT_PROFILES[i % len(BOT_PROFILES)]
            bid = f"bot_{i+1}"
            self.players[bid] = PlayerSlot(
                bid,
                prof["name"],
                prof["color"],
                prof["country"],
                is_bot=True,
                bib=human_count + i + 1,
                skin_tone=prof.get("skinTone", "#c6895b"),
                hair_style=prof.get("hairStyle", i % 3),
            )
        # Re-number bibs cleanly
        for idx, slot in enumerate(self.players.values(), start=1):
            slot.bib = idx

    def snapshot(self) -> dict:
        return {
            "type": "room_state",
            "code": self.code,
            "hostId": self.host_id,
            "mode": self.mode,
            "botsCount": self.bots_count,
            "phase": self.phase,
            "roundList": self.round_list,
            "roundIndex": self.round_index,
            "roundId": self.current_round_id(),
            "roundSeed": self.round_seed,
            "roundStartMs": self.round_start_ms,
            "countdownEndMs": self.countdown_end_ms,
            "roundDeadlineMs": self.round_deadline_ms,
            "serverNowMs": now_ms(),
            "players": [p.to_dict() for p in self.players.values()],
        }

    async def broadcast(self, payload: dict, exclude_id: Optional[str] = None) -> None:
        dead = []
        for cid, client in list(self.clients.items()):
            if cid == exclude_id:
                continue
            if client.closed:
                dead.append(cid)
                continue
            await client.send_json(payload)
        for cid in dead:
            await self.remove_client(cid)

    async def add_client(self, client: WSClient, name: str, color: str, country: str, skin_tone: str = "#c6895b", hair_style: int = 0) -> Tuple[bool, str]:
        human_count = sum(1 for p in self.players.values() if not p.is_bot)
        if human_count >= MAX_HUMANS:
            return False, "Room is full (max 6 players)."
        if self.phase != "lobby":
            return False, "Show already in progress! Wait for next lobby."
        self.clients[client.id] = client
        client.room_code = self.code
        self.players[client.id] = PlayerSlot(
            client.id, name, color, country, is_bot=False, bib=len(self.players) + 1, skin_tone=skin_tone, hair_style=hair_style
        )
        await self.broadcast(self.snapshot())
        return True, "Joined"

    async def remove_client(self, client_id: str) -> None:
        self.clients.pop(client_id, None)
        if self.phase == "lobby":
            self.players.pop(client_id, None)
        else:
            slot = self.players.get(client_id)
            if slot and not slot.finished and not slot.eliminated:
                slot.eliminated = True
                slot.survival_time = max(0.0, (now_ms() - self.round_start_ms) / 1000.0)

        if not self.clients:
            if self.round_task and not self.round_task.done():
                self.round_task.cancel()
            ROOMS.pop(self.code, None)
            return

        if self.host_id == client_id:
            self.host_id = next(iter(self.clients.keys()))
        await self.broadcast(self.snapshot())
        if self.phase == "playing":
            await self.check_round_complete()

    async def start_show(self) -> None:
        if self.round_task and not self.round_task.done():
            self.round_task.cancel()
        self.round_list = self._build_round_list()
        self.round_index = 0
        self._sync_bots()
        for p in self.players.values():
            p.total_points = 0
            p.total_wipeouts = 0
            p.round_wins = 0
            p.reset_for_round()
        await self._start_current_round()

    async def _start_current_round(self) -> None:
        if self.round_task and not self.round_task.done():
            self.round_task.cancel()
        for p in self.players.values():
            p.reset_for_round()
        self.world_events.clear()
        self.round_seed = random.randint(10000, 9999999)
        rid = self.current_round_id()
        t_now = now_ms()
        self.phase = "countdown"
        self.countdown_end_ms = t_now + 3600
        self.round_start_ms = self.countdown_end_ms
        dur = ROUND_DURATIONS.get(rid, 75.0)
        self.round_deadline_ms = self.round_start_ms + int(dur * 1000)
        await self.broadcast(self.snapshot())
        self.round_task = asyncio.create_task(self._round_lifecycle_task(rid, dur))

    async def _round_lifecycle_task(self, rid: str, dur: float) -> None:
        try:
            wait_cd = max(0.1, (self.countdown_end_ms - now_ms()) / 1000.0)
            await asyncio.sleep(wait_cd)
            if self.phase != "countdown":
                return
            self.phase = "playing"
            await self.broadcast({"type": "round_go", "roundId": rid, "serverNowMs": now_ms()})
            await asyncio.sleep(dur)
            if self.phase == "playing":
                await self.finish_round()
        except asyncio.CancelledError:
            return

    async def handle_round_event(self, sender_id: str, msg: dict) -> None:
        if self.phase not in ("playing", "countdown"):
            return
        ev_type = msg.get("event")
        target_id = msg.get("playerId") or sender_id
        # Only host may submit events for bots
        slot = self.players.get(target_id)
        if slot and slot.is_bot and sender_id != self.host_id:
            return

        if ev_type in ("door_broken", "glass_reveal", "hex_step"):
            relay = {
                "type": "world_event",
                "event": ev_type,
                "data": msg.get("data", {}),
                "by": target_id,
            }
            self.world_events.append(relay)
            await self.broadcast(relay, exclude_id=sender_id)
            return

        if ev_type == "wipeout_splash":
            if slot:
                slot.round_wipeouts += 1
                slot.total_wipeouts += 1
            await self.broadcast({
                "type": "wipeout_feed",
                "playerId": target_id,
                "playerName": slot.name if slot else "PLAYER",
                "reason": str(msg.get("reason", "SPLASH!"))[:48],
            })
            return

        if ev_type == "finished" and slot and not slot.finished:
            slot.finished = True
            elapsed = max(0.5, (now_ms() - self.round_start_ms) / 1000.0)
            client_t = msg.get("time")
            if isinstance(client_t, (int, float)) and 0.5 <= client_t <= elapsed + 2.0:
                slot.finish_time = round(float(client_t), 2)
            else:
                slot.finish_time = round(elapsed, 2)
            slot.progress = 1.0
            await self.broadcast({
                "type": "player_finished",
                "playerId": slot.id,
                "playerName": slot.name,
                "finishTime": slot.finish_time,
                "wipeouts": slot.round_wipeouts,
            })
            await self.check_round_complete()
            return

        if ev_type == "eliminated" and slot and not slot.eliminated:
            slot.eliminated = True
            elapsed = max(0.2, (now_ms() - self.round_start_ms) / 1000.0)
            slot.survival_time = round(elapsed, 2)
            await self.broadcast({
                "type": "player_eliminated",
                "playerId": slot.id,
                "playerName": slot.name,
                "survivalTime": slot.survival_time,
            })
            await self.check_round_complete()

    async def check_round_complete(self) -> None:
        if self.phase != "playing":
            return
        rid = self.current_round_id()
        slots = list(self.players.values())
        if not slots:
            return
        if rid in SURVIVAL_ROUNDS:
            alive = [p for p in slots if not p.eliminated]
            if len(alive) <= 1 and len(slots) > 1:
                # Winner is last standing
                if alive:
                    alive[0].survival_time = round(max(0.5, (now_ms() - self.round_start_ms) / 1000.0) + 1.0, 2)
                    alive[0].finished = True
                await self.finish_round()
            elif len(slots) == 1 and slots[0].eliminated:
                await self.finish_round()
        else:
            all_done = all(p.finished or p.eliminated for p in slots)
            if all_done:
                await self.finish_round()
            else:
                # If all humans finished, give 5 seconds max for bots then finish
                humans = [p for p in slots if not p.is_bot]
                if humans and all(p.finished for p in humans):
                    remaining_ms = self.round_deadline_ms - now_ms()
                    if remaining_ms > 4500:
                        self.round_deadline_ms = now_ms() + 4000
                        asyncio.create_task(self._early_finish_after(4.0))

    async def _early_finish_after(self, sec: float) -> None:
        rid_idx = self.round_index
        await asyncio.sleep(sec)
        if self.phase == "playing" and self.round_index == rid_idx:
            await self.finish_round()

    async def finish_round(self) -> None:
        if self.phase != "playing":
            return
        if self.round_task and not self.round_task.done():
            self.round_task.cancel()

        rid = self.current_round_id()
        slots = list(self.players.values())
        elapsed = round(max(1.0, (now_ms() - self.round_start_ms) / 1000.0), 2)

        if rid in SURVIVAL_ROUNDS:
            for p in slots:
                if not p.eliminated:
                    p.survival_time = max(p.survival_time, elapsed + 0.5)
            ranked = sorted(slots, key=lambda p: (-p.survival_time, p.round_wipeouts, p.bib))
        else:
            ranked = sorted(
                slots,
                key=lambda p: (
                    0 if p.finished else 1,
                    p.finish_time if p.finish_time is not None else 9999.0,
                    -p.progress,
                    p.round_wipeouts,
                ),
            )

        for rank, p in enumerate(ranked):
            pts = ROUND_POINTS[rank] if rank < len(ROUND_POINTS) else 5
            if p.finished and p.round_wipeouts == 0 and rid not in SURVIVAL_ROUNDS:
                pts += 15  # Clean Run Bonus!
            p.last_round_points = pts
            p.total_points += pts
            if rank == 0:
                p.round_wins += 1

        is_final = self.round_index >= len(self.round_list) - 1
        self.phase = "podium" if is_final else "results"

        await self.broadcast({
            "type": "round_results",
            "roundId": rid,
            "roundIndex": self.round_index,
            "totalRounds": len(self.round_list),
            "isFinal": is_final,
            "rankings": [p.to_dict() for p in ranked],
            "standings": [
                p.to_dict()
                for p in sorted(slots, key=lambda x: (-x.total_points, -x.round_wins, x.total_wipeouts))
            ],
        })

        if not is_final:
            self.round_task = asyncio.create_task(self._auto_advance_round(self.round_index))

    async def _auto_advance_round(self, finished_idx: int) -> None:
        try:
            await asyncio.sleep(7.5)
            if self.phase == "results" and self.round_index == finished_idx:
                self.round_index += 1
                await self._start_current_round()
        except asyncio.CancelledError:
            return

    async def advance_now(self) -> None:
        if self.phase != "results":
            return
        if self.round_index < len(self.round_list) - 1:
            self.round_index += 1
            await self._start_current_round()
        else:
            self.phase = "podium"
            await self.broadcast(self.snapshot())

    async def return_to_lobby(self) -> None:
        if self.round_task and not self.round_task.done():
            self.round_task.cancel()
        self.phase = "lobby"
        self.round_index = 0
        for pid in [k for k, p in self.players.items() if p.is_bot]:
            del self.players[pid]
        await self.broadcast(self.snapshot())


ROOMS: Dict[str, GameRoom] = {}
CLIENT_COUNTER = 0


def generate_room_code() -> str:
    chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    for _ in range(100):
        code = "".join(random.choice(chars) for _ in range(4))
        if code not in ROOMS:
            return code
    return f"{random.randint(1000, 9999)}"


async def handle_ws_message(client: WSClient, raw_text: str) -> None:
    try:
        msg = json.loads(raw_text)
    except Exception:
        return
    mtype = msg.get("type")

    if mtype == "ping":
        await client.send_json({"type": "pong", "t": msg.get("t", 0), "serverNowMs": now_ms()})
        return

    if mtype == "create_room":
        if client.room_code and client.room_code in ROOMS:
            await ROOMS[client.room_code].remove_client(client.id)
        code = generate_room_code()
        room = GameRoom(
            code=code,
            host_client=client,
            host_name=sanitize_name(msg.get("name"), "HOST"),
            color=sanitize_color(msg.get("color"), "#ff2b5e"),
            country=sanitize_country(msg.get("country"), "IND"),
            mode=str(msg.get("mode", "grand8")),
            bots=int(msg.get("botsCount", 4)),
            skin_tone=sanitize_color(msg.get("skinTone"), "#c6895b"),
            hair_style=max(0, min(2, int(msg.get("hairStyle", 0)))),
        )
        ROOMS[code] = room
        await client.send_json({"type": "joined", "playerId": client.id, "code": code})
        await room.broadcast(room.snapshot())
        return

    if mtype == "join_room":
        code = str(msg.get("code", "")).upper().strip()
        room = ROOMS.get(code)
        if not room:
            await client.send_json({"type": "error", "message": f"Room '{code}' not found."})
            return
        if client.room_code and client.room_code in ROOMS and client.room_code != code:
            await ROOMS[client.room_code].remove_client(client.id)
        ok, info = await room.add_client(
            client,
            sanitize_name(msg.get("name"), "PLAYER"),
            sanitize_color(msg.get("color"), "#00d4ff"),
            sanitize_country(msg.get("country"), "USA"),
            sanitize_color(msg.get("skinTone"), "#c6895b"),
            max(0, min(2, int(msg.get("hairStyle", 0)))),
        )
        if not ok:
            await client.send_json({"type": "error", "message": info})
            return
        await client.send_json({"type": "joined", "playerId": client.id, "code": code})
        return

    room = ROOMS.get(client.room_code or "")
    if not room:
        return

    if mtype == "update_settings" and client.id == room.host_id and room.phase == "lobby":
        if "mode" in msg and msg["mode"] in VALID_MODES:
            room.mode = msg["mode"]
            room.round_list = room._build_round_list()
        if "botsCount" in msg:
            room.bots_count = max(0, min(MAX_BOTS, int(msg["botsCount"])))
        await room.broadcast(room.snapshot())
        return

    if mtype == "start_show" and client.id == room.host_id:
        await room.start_show()
        return

    if mtype == "next_round" and client.id == room.host_id:
        await room.advance_now()
        return

    if mtype == "return_lobby" and client.id == room.host_id:
        await room.return_to_lobby()
        return

    if mtype == "state":
        slot = room.players.get(client.id)
        if slot and isinstance(msg.get("p"), (int, float)):
            slot.progress = max(slot.progress, min(1.0, float(msg["p"])))
        relay = {
            "type": "peer_state",
            "id": client.id,
            "x": msg.get("x", 0),
            "y": msg.get("y", 0),
            "z": msg.get("z", 0),
            "vx": msg.get("vx", 0),
            "vy": msg.get("vy", 0),
            "vz": msg.get("vz", 0),
            "ry": msg.get("ry", 0),
            "pose": msg.get("pose", "run"),
            "p": msg.get("p", 0),
        }
        await room.broadcast(relay, exclude_id=client.id)
        return

    if mtype == "bot_states" and client.id == room.host_id:
        bots_payload = msg.get("bots", [])
        if isinstance(bots_payload, list):
            for b in bots_payload:
                bid = b.get("id")
                slot = room.players.get(bid)
                if slot and slot.is_bot and isinstance(b.get("p"), (int, float)):
                    slot.progress = max(slot.progress, min(1.0, float(b["p"])))
            await room.broadcast({"type": "bot_states", "bots": bots_payload}, exclude_id=client.id)
        return

    if mtype == "round_event":
        await room.handle_round_event(client.id, msg)
        return


async def read_ws_frame(reader: asyncio.StreamReader) -> Tuple[Optional[int], Optional[bytes]]:
    try:
        first2 = await reader.readexactly(2)
    except Exception:
        return None, None
    b1, b2 = first2[0], first2[1]
    opcode = b1 & 0x0F
    masked = (b2 & 0x80) != 0
    length = b2 & 0x7F
    if length == 126:
        length = struct.unpack("!H", await reader.readexactly(2))[0]
    elif length == 127:
        length = struct.unpack("!Q", await reader.readexactly(8))[0]
    if length > 2_000_000:
        return None, None
    mask_key = await reader.readexactly(4) if masked else b""
    payload = bytearray(await reader.readexactly(length))
    if masked:
        for i in range(length):
            payload[i] ^= mask_key[i & 3]
    return opcode, bytes(payload)


async def handle_websocket(reader: asyncio.StreamReader, writer: asyncio.StreamWriter, ws_key: str) -> None:
    global CLIENT_COUNTER
    CLIENT_COUNTER += 1
    client_id = f"p{CLIENT_COUNTER}"
    accept = base64.b64encode(hashlib.sha1((ws_key + WS_GUID).encode("utf-8")).digest()).decode("ascii")
    resp = (
        "HTTP/1.1 101 Switching Protocols\r\n"
        "Upgrade: websocket\r\n"
        "Connection: Upgrade\r\n"
        f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
    )
    writer.write(resp.encode("ascii"))
    await writer.drain()

    client = WSClient(reader, writer, client_id)
    await client.send_json({"type": "welcome", "playerId": client_id, "serverNowMs": now_ms()})

    try:
        while not client.closed:
            opcode, payload = await read_ws_frame(reader)
            if opcode is None:
                break
            if opcode == 0x8:  # Close
                break
            elif opcode == 0x9:  # Ping
                await client.send_frame(0xA, payload or b"")
            elif opcode == 0x1 and payload is not None:  # Text
                await handle_ws_message(client, payload.decode("utf-8", errors="ignore"))
    except Exception:
        pass
    finally:
        if client.room_code and client.room_code in ROOMS:
            await ROOMS[client.room_code].remove_client(client.id)
        await client.close()


async def send_http_response(
    writer: asyncio.StreamWriter,
    status: str,
    body: bytes,
    content_type: str = "text/plain; charset=utf-8",
    extra_headers: str = "",
) -> None:
    header = (
        f"HTTP/1.1 {status}\r\n"
        f"Content-Type: {content_type}\r\n"
        f"Content-Length: {len(body)}\r\n"
        "Cache-Control: no-cache\r\n"
        "Connection: close\r\n"
        f"{extra_headers}\r\n"
    )
    writer.write(header.encode("ascii") + body)
    await writer.drain()


async def handle_connection(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
    try:
        raw_head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), timeout=10.0)
    except Exception:
        writer.close()
        return

    lines = raw_head.decode("utf-8", errors="ignore").split("\r\n")
    if not lines or " " not in lines[0]:
        writer.close()
        return

    parts = lines[0].split(" ")
    method = parts[0].upper()
    target = parts[1].split("?", 1)[0]

    headers: Dict[str, str] = {}
    for line in lines[1:]:
        if ":" in line:
            k, v = line.split(":", 1)
            headers[k.strip().lower()] = v.strip()

    if headers.get("upgrade", "").lower() == "websocket" and "sec-websocket-key" in headers:
        await handle_websocket(reader, writer, headers["sec-websocket-key"])
        return

    if target == "/health":
        body = json.dumps({"ok": True, "game": "wipeout-royale-3d", "rooms": len(ROOMS)}).encode("utf-8")
        await send_http_response(writer, "200 OK", body, "application/json; charset=utf-8")
        writer.close()
        return

    if method not in ("GET", "HEAD"):
        await send_http_response(writer, "405 Method Not Allowed", b"Method Not Allowed")
        writer.close()
        return

    rel_path = "index.html" if target in ("/", "") else target.lstrip("/")
    file_path = (BASE_DIR / rel_path).resolve()
    try:
        file_path.relative_to(BASE_DIR)
    except ValueError:
        await send_http_response(writer, "403 Forbidden", b"Forbidden")
        writer.close()
        return

    if not file_path.is_file():
        await send_http_response(writer, "404 Not Found", b"Not Found")
        writer.close()
        return

    ext = file_path.suffix.lower()
    ctype = MIME_OVERRIDES.get(ext) or mimetypes.guess_type(str(file_path))[0] or "application/octet-stream"
    data = file_path.read_bytes()
    if method == "HEAD":
        await send_http_response(writer, "200 OK", b"", ctype)
    else:
        await send_http_response(writer, "200 OK", data, ctype)
    writer.close()


async def main() -> None:
    server = await asyncio.start_server(handle_connection, HOST, PORT)
    print(f"[WIPEOUT ROYALE 3D] Listening on http://localhost:{PORT} (WS at /ws)")
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\n[WIPEOUT ROYALE 3D] Server stopped.")
