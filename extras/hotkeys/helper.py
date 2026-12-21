#!/usr/bin/env python3
"""Remote control for the Hitman guide: lets a desktop hotkey press Next, Back or Tick in the open guide tab.

Run it:                 python3 helper.py [port]      (default port 47047)
Bind desktop hotkeys:   curl -s http://127.0.0.1:47047/next     (also /back, /tick and /skip)
Switch it on in the guide: More, Settings, Remote control (and enter the port if you changed it).

The guide page keeps a connection to /events open; each /next, /back, /tick or /skip is passed on to every open guide tab.
Listens on this computer only (127.0.0.1). Standard library only.
"""
import queue
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 47047
ACTIONS = {"next", "back", "tick", "skip"}
listeners = set()
lock = threading.Lock()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def head(self, code, ctype, length=None):
        self.send_response(code)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-store")
        if length is not None:
            self.send_header("Content-Length", str(length))
        self.end_headers()

    def do_OPTIONS(self):
        self.head(204, "text/plain", 0)

    def do_GET(self):
        name = self.path.strip("/").split("?")[0]
        if name == "events":
            self.head(200, "text/event-stream")
            q = queue.Queue()
            with lock:
                listeners.add(q)
            try:
                self.wfile.write(b": connected\n\n")
                self.wfile.flush()
                while True:
                    try:
                        msg = q.get(timeout=3)  # short keep-alive: a tab that left is noticed within seconds
                        self.wfile.write(f"data: {msg}\n\n".encode())
                    except queue.Empty:
                        self.wfile.write(b"event: ping\ndata: 1\n\n")  # the page watches for it and reconnects if it stops
                    self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass
            finally:
                with lock:
                    listeners.discard(q)
            return
        if name in ACTIONS:
            with lock:
                n = len(listeners)
                for q in listeners:
                    q.put(name)
            body = f"{name}: sent to {n} guide tab(s)\n".encode()
            self.head(200, "text/plain", len(body))
            self.wfile.write(body)
            return
        if name == "ping":
            self.head(200, "text/plain", 3)
            self.wfile.write(b"ok\n")
            return
        body = b"use /next, /back, /tick or /skip\n"
        self.head(404, "text/plain", len(body))
        self.wfile.write(body)


if __name__ == "__main__":
    print(f"Hitman guide remote on http://127.0.0.1:{PORT} (Ctrl+C stops it)")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
