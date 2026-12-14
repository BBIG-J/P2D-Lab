"""Double click launcher for the local edition."""

import os, sys, threading, webbrowser

os.environ["PYBAMM_DISABLE_TELEMETRY"] = "true"
from server import Handler, ThreadingHTTPServer
from engine import simulate, DEFAULT

if __name__ == "__main__":
    simulate(DEFAULT)
    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print(url, flush=True)
        if "--no-browser" not in sys.argv:
            threading.Timer(0.6, webbrowser.open, args=(url,)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
