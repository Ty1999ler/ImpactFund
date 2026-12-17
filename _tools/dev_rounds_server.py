"""Local preview server for the submission rounds (no PHP needed).

Serves the site's files like `python -m http.server`, and answers
/api/schedule.php the way the real endpoint does — from a JSON file you can
edit while it runs — so /js/main.js's second pass (the server's list of
rounds) can be watched on localhost:

    python _tools/dev_rounds_server.py [--port 8794] [--rounds FILE]

FILE holds what api/schedule.php would answer, e.g.

    {"ok": true, "rounds": [
      {"name": "Winter 2027", "name_fr": "Hiver 2027",
       "opens_at": "2027-01-04T00:00:00-05:00", "closes_at": "2027-03-01T23:59:59-05:00",
       "opens_on": "2027-01-04", "closes_on": "2027-03-01"}]}

It is read again on every request. No FILE, or one that is missing, answers
404 — which is what a static copy of the site does, and leaves the pages on
their own dates (pass 1). Combine with ?preview-at=<ISO date with offset> to
see any moment (localhost is a preview host).

Never deployed (_tools is excluded in .cpanel.yml). It only reads files.
"""
import argparse
import functools
import http.server
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    rounds_file = None

    def do_GET(self):
        if self.path.split("?", 1)[0] == "/api/schedule.php":
            path = self.rounds_file
            if not path or not os.path.isfile(path):
                self.send_error(404, "no rounds file")
                return
            with open(path, "rb") as f:
                body = f.read()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def end_headers(self):
        # Edits should show on reload.
        if "Cache-Control" not in "".join(str(h) for h in getattr(self, "_headers_buffer", [])):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--port", type=int, default=8794)
    ap.add_argument("--rounds", default=None, help="JSON file answered at /api/schedule.php")
    args = ap.parse_args()
    Handler.rounds_file = os.path.abspath(args.rounds) if args.rounds else None
    handler = functools.partial(Handler, directory=ROOT)
    with http.server.ThreadingHTTPServer(("127.0.0.1", args.port), handler) as httpd:
        print("Serving %s on http://localhost:%d (rounds: %s)" % (ROOT, args.port, Handler.rounds_file or "none, 404"))
        httpd.serve_forever()


if __name__ == "__main__":
    main()
