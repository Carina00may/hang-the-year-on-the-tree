#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ -f dist/index.html ] && command -v python3 >/dev/null; then
  exec python3 - "$@" <<'PY'
import sys
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

host, port = '127.0.0.1', 4186
try:
    server = ThreadingHTTPServer((host, port), partial(SimpleHTTPRequestHandler, directory='dist'))
except OSError:
    sys.exit('预览端口 4186 已被占用。请先关闭已有预览。')
url = f'http://{host}:{port}/'
print(f'回忆树已准备好 {url}，按 Ctrl+C 停止。', flush=True)
with server:
    if '--no-browser' not in sys.argv:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
PY
fi
if ! command -v npm >/dev/null 2>&1; then
  echo '请安装 Node.js 22.12 或更新版本，再打开此文件。'
  exit 1
fi
if [ ! -x node_modules/.bin/vite ]; then npm ci; fi
exec npm run dev -- --open
