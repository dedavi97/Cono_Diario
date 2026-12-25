"""Anteprima locale. Non uso "python -m http.server" perché su alcuni Windows
serve i file .js con il tipo sbagliato e il browser si rifiuta di eseguirli."""
import functools
import http.server
import pathlib
import sys

RADICE = pathlib.Path(__file__).resolve().parent.parent


class Gestore(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".json": "application/json",
        ".woff2": "font/woff2",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")  # sempre i file appena modificati
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    porta = int(sys.argv[1]) if len(sys.argv) > 1 else 8430
    gestore = functools.partial(Gestore, directory=str(RADICE))
    with http.server.ThreadingHTTPServer(("127.0.0.1", porta), gestore) as server:
        print(f"Cono Diario: http://localhost:{porta}", flush=True)
        server.serve_forever()
