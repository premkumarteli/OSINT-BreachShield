#!/usr/bin/env python3
"""
OSINT BreachShield - Unified Server Runner
Starts:
  1. Python FastAPI service on port 8001
  2. Node.js Express backend on port 5000
  3. React Frontend on port 3000

Handles process lifecycle, log streaming with prefixes, health checks, and graceful shutdown.
"""

import os
import sys
import time
import signal
import http.client
import socket
import urllib.parse
import webbrowser
import subprocess
import threading

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PYTHON_DIR = os.path.join(BASE_DIR, 'scraper')
BACKEND_DIR = os.path.join(BASE_DIR, 'backend')
BLOCKCHAIN_DIR = os.path.join(BASE_DIR, 'contracts')
FRONTEND_DIR = os.path.join(BASE_DIR, 'frontend')

# Load unified root .env into os.environ
env_file = os.path.join(BASE_DIR, '.env')
if os.path.exists(env_file):
    with open(env_file, 'r', encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith('#') and '=' in line:
                k, v = line.split('=', 1)
                k = k.strip()
                v = v.strip().strip("'").strip('"')
                if k not in os.environ:
                    os.environ[k] = v

# Colors for terminal output
CYAN = '\033[96m'
GREEN = '\033[92m'
YELLOW = '\033[93m'
RED = '\033[91m'
MAGENTA = '\033[95m'
RESET = '\033[0m'
BOLD = '\033[1m'

try:
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass

processes = []

def print_banner():
    banner = f"""{CYAN}{BOLD}
 ================================================================
       OSINT BREACHSHIELD - UNIFIED SERVER LAUNCHER
 ================================================================
  - Local Hardhat Blockchain: http://127.0.0.1:8545
  - Python FastAPI Service  : http://localhost:8001
  - Node.js Express Backend : http://localhost:5000
  - React Frontend App      : http://localhost:3000
  - Premkumar Teli
 ================================================================{RESET}
"""
    print(banner)

def find_python():
    candidates = [
        os.path.join(PYTHON_DIR, '.venv', 'Scripts', 'python.exe'),
        os.path.join(BACKEND_DIR, '.venv', 'Scripts', 'python.exe'),
        os.path.join(PYTHON_DIR, 'venv', 'Scripts', 'python.exe'),
    ]
    for c in candidates:
        if os.path.exists(c):
            return c
    return sys.executable

def find_npm():
    if sys.platform == 'win32':
        return 'npm.cmd'
    return 'npm'

def find_node():
    return 'node'

def kill_port(port):
    if not is_port_open('127.0.0.1', port, timeout=0.25):
        return
    if sys.platform == 'win32':
        try:
            cmd = f'powershell -NoProfile -Command "Get-Process -Id (Get-NetTCPConnection -LocalPort {port} -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue"'
            subprocess.call(cmd, shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except Exception:
            pass

def is_port_open(host, port, timeout=1.0):
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False

def stream_log(process, prefix, color):
    try:
        for line in iter(process.stdout.readline, ''):
            if not line:
                break
            clean_line = line.rstrip()
            if clean_line:
                print(f"{color}[{prefix}]{RESET} {clean_line}")
    except Exception:
        pass

def wait_for_service(url, name, timeout_sec=45.0, delay=0.25):
    print(f"{YELLOW}[LAUNCHER] Waiting for {name} ({url})...{RESET}")
    parsed = urllib.parse.urlparse(url)
    host = parsed.hostname or '127.0.0.1'
    port = parsed.port or (443 if parsed.scheme == 'https' else 80)
    path = parsed.path or '/'
    deadline = time.monotonic() + timeout_sec
    while time.monotonic() < deadline:
        conn = None
        try:
            conn = http.client.HTTPConnection(host, port, timeout=1.0)
            conn.request('GET', path, headers={'User-Agent': 'HealthCheck/1.0'})
            resp = conn.getresponse()
            if resp.status in (200, 204):
                print(f"{GREEN}[LAUNCHER] [OK] {name} is READY!{RESET}")
                return True
        except Exception:
            time.sleep(delay)
        finally:
            if conn:
                try:
                    conn.close()
                except Exception:
                    pass
    print(f"{YELLOW}[LAUNCHER] [WARN] {name} did not respond within {int(timeout_sec)}s, continuing...{RESET}")
    return False

def shutdown(signum=None, frame=None):
    print(f"\n{RED}[LAUNCHER] Stopping all services...{RESET}")
    for p, name in reversed(processes):
        try:
            if p.poll() is None:
                print(f"{YELLOW}[LAUNCHER] Terminating {name}...{RESET}")
                if sys.platform == 'win32':
                    subprocess.call(['taskkill', '/F', '/T', '/PID', str(p.pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                else:
                    p.terminate()
        except Exception as e:
            pass
    print(f"{GREEN}[LAUNCHER] All services stopped cleanly.{RESET}")
    sys.exit(0)

def main():
    launch_t0 = time.monotonic()
    print_banner()

    # Register exit handlers
    signal.signal(signal.SIGINT, shutdown)
    if hasattr(signal, 'SIGBREAK'):
        signal.signal(signal.SIGBREAK, shutdown)

    python_bin = find_python()
    npm_bin = find_npm()
    node_bin = find_node()

    print(f"{CYAN}[LAUNCHER] Python Binary:{RESET} {python_bin}")
    print(f"{CYAN}[LAUNCHER] Node Binary  :{RESET} {node_bin}")
    print(f"{CYAN}[LAUNCHER] NPM Binary   :{RESET} {npm_bin}\n")

    start_blockchain = "--no-blockchain" not in sys.argv and os.environ.get("ENABLE_LOCAL_BLOCKCHAIN", "true") != "false"
    start_telegram = "--no-telegram" not in sys.argv and os.environ.get("ENABLE_TELEGRAM_SCRAPER") != "false"

    # 0. Start Local Hardhat Blockchain (Port 8545)
    if start_blockchain:
        if is_port_open('127.0.0.1', 8545):
            print(f"{GREEN}[INFO] Local Hardhat Blockchain is already active on http://127.0.0.1:8545{RESET}")
        else:
            bc_cmd = [node_bin, "start-node.js"]
            print(f"{YELLOW}[0/3] Starting Local Hardhat Blockchain on port 8545...{RESET}")
            p_bc = subprocess.Popen(
                bc_cmd,
                cwd=BLOCKCHAIN_DIR,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1
            )
            processes.append((p_bc, "Hardhat (8545)"))
            threading.Thread(target=stream_log, args=(p_bc, "Hardhat", YELLOW), daemon=True).start()
            for _ in range(40):
                if is_port_open('127.0.0.1', 8545, timeout=0.25):
                    print(f"{GREEN}[LAUNCHER] [OK] Local Hardhat Blockchain is READY on http://127.0.0.1:8545!{RESET}")
                    break
                time.sleep(0.25)
    else:
        print(f"{CYAN}[INFO] Local Blockchain is OFF (using in-memory SHA-256 audit ledger).{RESET}")

    # Clean only occupied app ports before parallel launch
    if start_telegram:
        kill_port(8001)
    kill_port(5000)
    kill_port(3000)

    readiness_threads = []

    # 1. Start Python FastAPI Live Threat Feed Service (Port 8001)
    if start_telegram:
        fastapi_cmd = [python_bin, "-m", "uvicorn", "osint_service:app", "--host", "127.0.0.1", "--port", "8001"]
        print(f"{MAGENTA}[1/3] Starting Python Live Threat Feed Scraper on port 8001...{RESET}")
        p_fastapi = subprocess.Popen(
            fastapi_cmd,
            cwd=PYTHON_DIR,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1
        )
        processes.append((p_fastapi, "FastAPI (8001)"))
        threading.Thread(target=stream_log, args=(p_fastapi, "FastAPI", MAGENTA), daemon=True).start()
        t_fa = threading.Thread(target=wait_for_service, args=("http://127.0.0.1:8001/health", "FastAPI (8001)", 45.0, 0.3), daemon=True)
        t_fa.start()
        readiness_threads.append(t_fa)
    else:
        print(f"{CYAN}[INFO] Live Scraper is OFF (using Local k-Anonymity & 1,027-Breach Store).{RESET}")

    # 2. Start Node.js Express Backend (Port 5000) in parallel
    node_cmd = [node_bin, "index.js"]
    print(f"{CYAN}[2/3] Starting Node.js Express Backend on port 5000...{RESET}")
    p_node = subprocess.Popen(
        node_cmd,
        cwd=BACKEND_DIR,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1
    )
    processes.append((p_node, "Node.js (5000)"))
    threading.Thread(target=stream_log, args=(p_node, "NodeJS ", CYAN), daemon=True).start()
    t_node = threading.Thread(target=wait_for_service, args=("http://127.0.0.1:5000/health", "Node.js (5000)", 45.0, 0.3), daemon=True)
    t_node.start()
    readiness_threads.append(t_node)

    # 3. Start React Frontend (Port 3000) in parallel
    frontend_env = os.environ.copy()
    frontend_env["PORT"] = "3000"
    frontend_env["BROWSER"] = "none"  # Prevent double browser tab
    print(f"{GREEN}[3/3] Starting React Frontend on port 3000...{RESET}")
    p_react = subprocess.Popen(
        f"{npm_bin} start" if sys.platform == 'win32' else [npm_bin, "start"],
        cwd=FRONTEND_DIR,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
        env=frontend_env,
        shell=(sys.platform == 'win32')
    )
    processes.append((p_react, "React (3000)"))
    threading.Thread(target=stream_log, args=(p_react, "React  ", GREEN), daemon=True).start()
    t_react = threading.Thread(target=wait_for_service, args=("http://127.0.0.1:3000", "React Frontend (3000)", 60.0, 0.3), daemon=True)
    t_react.start()
    readiness_threads.append(t_react)

    for t in readiness_threads:
        t.join()

    # Open Browser once everything is verified running
    elapsed_boot = time.monotonic() - launch_t0
    print(f"\n{GREEN}{BOLD}>>> All systems operational in {elapsed_boot:.1f}s! Opening http://localhost:3000 in browser...{RESET}\n")
    try:
        webbrowser.open("http://localhost:3000")
    except Exception:
        pass

    print(f"{YELLOW}[PRESS CTRL+C TO STOP ALL SERVERS]{RESET}\n")

    # Keep main thread alive
    while True:
        time.sleep(1)

if __name__ == '__main__':
    main()
