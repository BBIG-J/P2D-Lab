"""Start the local teaching lab with python server.py."""

import argparse
import gzip
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
import mimetypes
from pathlib import Path
import traceback
from urllib.parse import urlsplit
import zipfile
from experiments import experiment, metadata
from engine import DEFAULT, ExperimentError, simulate

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "src"


def project():
    out = BytesIO()
    with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as z:
        files = [
            ROOT / f
            for f in (
                "README.md",
                "requirements.txt",
                "engine.py",
                "server.py",
                "independent.py",
                "age.py",
                "thermal.py",
                "experiments.py",
                "sheet.py",
                "VALIDATION.txt",
                "local_start.py",
            )
        ]
        files += list(STATIC.rglob("*")) + list((ROOT / "tests").glob("*.py"))
        for f in files:
            if f.is_file() and not f.is_symlink() and not f.name.startswith("."):
                z.write(f, "P2D-Lab/" + f.relative_to(ROOT).as_posix())
    return out.getvalue()


class Handler(BaseHTTPRequestHandler):
    def reply(self, body, mime, status=200, filename=None):
        compress = (
            "gzip" in self.headers.get("Accept-Encoding", "")
            and len(body) > 2048
            and mime.startswith(("text/", "application/json", "application/javascript"))
        )
        if compress:
            body = gzip.compress(body, compresslevel=3)
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "private, no-cache")
        self.send_header("Vary", "Accept-Encoding")
        if compress:
            self.send_header("Content-Encoding", "gzip")
        if filename:
            self.send_header(
                "Content-Disposition", f'attachment; filename="{filename}"'
            )
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_GET(self):
        url = urlsplit(self.path).path
        if url == "/lab":
            url = "/index.html"
        if url == "/api/metadata":
            return self.reply(metadata(), "application/json")
        if url == "/api/distribution":
            return self.reply(
                json.dumps(
                    {
                        "windows": (
                            ROOT.parent / "work" / "P2D-Lab-Windows-x64.zip"
                        ).is_file()
                    }
                ).encode(),
                "application/json",
            )
        if url == "/windows.zip":
            win = ROOT.parent / "work" / "P2D-Lab-Windows-x64.zip"
            if not win.is_file():
                return self.send_error(404)
            self.send_response(200)
            self.send_header("Content-Length", str(win.stat().st_size))
            self.send_header("Content-Type", "application/zip")
            self.send_header(
                "Content-Disposition", 'attachment; filename="P2D-Lab-Windows-x64.zip"'
            )
            self.end_headers()
            if self.command != "HEAD":
                from shutil import copyfileobj

                with win.open("rb") as fp:
                    copyfileobj(fp, self.wfile, 1024 * 512)
            return
        if url == "/project.zip":
            return self.reply(project(), "application/zip", filename="P2D-Lab.zip")
        if url == "/api/default":
            return self.reply(simulate(DEFAULT), "application/json")
        file = (STATIC / (url.lstrip("/") or "index.html")).resolve()
        if not file.is_relative_to(STATIC) or not file.is_file():
            return self.send_error(404)
        types = {
            ".js": "application/javascript; charset=utf-8",
            ".html": "text/html; charset=utf-8",
            ".css": "text/css; charset=utf-8",
            ".webp": "image/webp",
            ".svg": "image/svg+xml",
        }
        self.reply(
            file.read_bytes(),
            types.get(file.suffix)
            or mimetypes.guess_type(file)[0]
            or "application/octet-stream",
        )

    do_HEAD = do_GET

    def do_POST(self):
        endpoint = urlsplit(self.path).path
        if endpoint not in ("/api/simulate", "/api/experiment"):
            return self.send_error(404)
        if self.headers.get_content_type() != "application/json":
            return self.send_error(415)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 4096:
                return self.send_error(400)
            compute = simulate if endpoint == "/api/simulate" else experiment
            body = compute(json.loads(self.rfile.read(length)))
        except ExperimentError as exc:
            return self.reply(
                json.dumps({"error": str(exc)}).encode(), "application/json", 422
            )
        except (ValueError, UnicodeDecodeError, RecursionError):
            return self.send_error(400)
        except Exception:
            traceback.print_exc()
            return self.reply(
                json.dumps({"error": "求解失败，请换一组参数后重试。"}).encode(),
                "application/json",
                500,
            )
        self.reply(body, "application/json")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=3000)
    args = parser.parse_args()
    simulate(DEFAULT)
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"P2D Lab running on {args.host}:{args.port}", flush=True)
    server.serve_forever()
