#!/usr/bin/env python3
"""
YouTube TR Çeviri Native Messaging Host

Chrome Extension -> Native Host -> Backend process kontrolü
"""

from __future__ import annotations

import json
import os
import signal
import struct
import subprocess
import sys
import time
from pathlib import Path
from typing import Any
from urllib.request import Request, urlopen
from urllib.error import URLError


ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT / "backend"
STATE_FILE = ROOT / "native_host" / "state.json"
LOG_FILE = ROOT / "native_host" / "backend.log"
HEALTH_URL = "http://127.0.0.1:8000/health"


def _write_message(message: dict[str, Any]) -> None:
    encoded = json.dumps(message, ensure_ascii=False).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("<I", len(encoded)))
    sys.stdout.buffer.write(encoded)
    sys.stdout.buffer.flush()


def _read_message() -> dict[str, Any] | None:
    raw_length = sys.stdin.buffer.read(4)
    if len(raw_length) == 0:
        return None
    if len(raw_length) < 4:
        return None

    message_length = struct.unpack("<I", raw_length)[0]
    data = sys.stdin.buffer.read(message_length)
    if len(data) < message_length:
        return None

    try:
        return json.loads(data.decode("utf-8"))
    except json.JSONDecodeError:
        return {"action": "invalid_json"}


def _pid_alive(pid: int) -> bool:
    if pid <= 0:
        return False
    try:
        os.kill(pid, 0)
    except OSError:
        return False
    return True


def _health_ok(timeout: float = 1.2) -> bool:
    req = Request(HEALTH_URL, method="GET")
    try:
        with urlopen(req, timeout=timeout) as resp:
            return resp.status == 200
    except URLError:
        return False
    except Exception:
        return False


def _load_state() -> dict[str, Any]:
    if not STATE_FILE.exists():
        return {}
    try:
        return json.loads(STATE_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _save_state(state: dict[str, Any]) -> None:
    STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
    STATE_FILE.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")


def _resolve_python_bin() -> str:
    candidates = [
        BACKEND_DIR / ".venv" / "bin" / "python3",
        BACKEND_DIR / ".venv" / "bin" / "python",
    ]
    for c in candidates:
        if c.exists() and os.access(c, os.X_OK):
            return str(c)
    return sys.executable or "python3"


def _start_backend() -> dict[str, Any]:
    state = _load_state()
    existing_pid = int(state.get("pid", 0) or 0)

    if existing_pid and _pid_alive(existing_pid):
        return {
            "ok": True,
            "already_running": True,
            "pid": existing_pid,
            "health": _health_ok(),
        }

    LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
    python_bin = _resolve_python_bin()

    with LOG_FILE.open("ab") as logf:
        proc = subprocess.Popen(
            [python_bin, "main.py"],
            cwd=str(BACKEND_DIR),
            stdout=logf,
            stderr=logf,
            start_new_session=True,
        )

    state = {
        "pid": proc.pid,
        "started_at": int(time.time()),
        "python": python_bin,
    }
    _save_state(state)

    for _ in range(30):
        if _health_ok(1.0):
            return {
                "ok": True,
                "already_running": False,
                "pid": proc.pid,
                "health": True,
            }
        time.sleep(0.5)

    return {
        "ok": False,
        "error": "Backend başlatıldı ama health endpoint yanıt vermedi.",
        "pid": proc.pid,
        "health": False,
    }


def _stop_backend() -> dict[str, Any]:
    state = _load_state()
    pid = int(state.get("pid", 0) or 0)

    if not pid:
        return {"ok": True, "already_stopped": True}

    if not _pid_alive(pid):
        _save_state({})
        return {"ok": True, "already_stopped": True}

    try:
        os.killpg(pid, signal.SIGTERM)
    except Exception:
        try:
            os.kill(pid, signal.SIGTERM)
        except Exception as exc:
            return {"ok": False, "error": f"Durdurma hatası: {exc}"}

    for _ in range(20):
        if not _pid_alive(pid):
            _save_state({})
            return {"ok": True, "stopped": True}
        time.sleep(0.2)

    try:
        os.killpg(pid, signal.SIGKILL)
    except Exception:
        try:
            os.kill(pid, signal.SIGKILL)
        except Exception:
            pass

    _save_state({})
    return {"ok": True, "stopped": True, "forced": True}


def _status_backend() -> dict[str, Any]:
    state = _load_state()
    pid = int(state.get("pid", 0) or 0)
    running = _pid_alive(pid)
    health = _health_ok()

    if not running and pid:
        _save_state({})

    return {
        "ok": True,
        "running": running,
        "pid": pid if running else None,
        "health": health,
        "log_file": str(LOG_FILE),
    }


def _handle_message(msg: dict[str, Any]) -> dict[str, Any]:
    action = msg.get("action")

    if action == "ping":
        return {"ok": True, "pong": True, "host": "youtube_tr_ceviri_native"}
    if action == "status":
        return _status_backend()
    if action == "start":
        return _start_backend()
    if action == "stop":
        return _stop_backend()

    return {"ok": False, "error": f"Bilinmeyen action: {action}"}


def main() -> None:
    while True:
        msg = _read_message()
        if msg is None:
            break
        response = _handle_message(msg)
        _write_message(response)


if __name__ == "__main__":
    main()
