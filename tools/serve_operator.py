#!/usr/bin/env python3
"""Persistent lightweight local static server for ОПЕРАТОР (serves on 127.0.0.1:8765 and 127.0.0.1:8766)."""
import functools
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = "/home/y/.gemini/antigravity/scratch/operator-vn"
PORTS = (8765, 8766)


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass


def serve_port(port):
    ThreadingHTTPServer.allow_reuse_address = True
    handler = functools.partial(NoCacheHandler, directory=ROOT)
    httpd = ThreadingHTTPServer(("127.0.0.1", port), handler)
    httpd.serve_forever()


if __name__ == "__main__":
    os.chdir(ROOT)
    threads = []
    for p in PORTS[1:]:
        t = threading.Thread(target=serve_port, args=(p,), daemon=True)
        t.start()
        threads.append(t)
    serve_port(PORTS[0])
