"""Local desktop interface and SQLite storage."""
import json
import sqlite3
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from functools import partial
from contextlib import closing

ROOT = Path(__file__).resolve().parent
DATABASE = ROOT / 'calculator.sqlite3'


def read_database(path=DATABASE):
    with closing(sqlite3.connect(path)) as connection, connection:
        connection.execute('CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, data TEXT NOT NULL)')
        row = connection.execute('SELECT data FROM state WHERE id = 1').fetchone()
        return row[0] if row else '[]'


def write_database(data, path=DATABASE):
    value = json.loads(data)
    if not isinstance(value, list):
        raise ValueError('Expected a list')
    with closing(sqlite3.connect(path)) as connection, connection:
        connection.execute('CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, data TEXT NOT NULL)')
        connection.execute('INSERT OR REPLACE INTO state VALUES (1, ?)', (json.dumps(value, ensure_ascii=False),))


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/api/database':
            self.reply(read_database())
        else:
            super().do_GET()

    def reply(self, body, status=200):
        data = body.encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_PUT(self):
        if self.path != '/api/database' or self.headers.get('Origin') != f'http://{self.headers.get("Host")}':
            self.reply('{}', 403)
            return
        try:
            size = int(self.headers.get('Content-Length', 0))
            if not 0 < size <= 5_000_000:
                raise ValueError('Invalid size')
            write_database(self.rfile.read(size).decode('utf-8'))
            self.reply('{}')
        except (ValueError, UnicodeError, sqlite3.Error):
            self.reply('{}', 400)


def main():
    handler = partial(Handler, directory=str(ROOT / 'web'))
    with ThreadingHTTPServer(('127.0.0.1', 8765), handler) as server:
        url = f'http://127.0.0.1:{server.server_port}/'
        print(f'Калькулятор: {url}  (Ctrl+C для выхода)')
        threading.Timer(0.3, lambda: webbrowser.open(url)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
