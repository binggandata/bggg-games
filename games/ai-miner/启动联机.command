#!/bin/zsh -l
set -eu
cd -- "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  installations=("$HOME"/.nvm/versions/node/*/bin/node(NOn))
  if (( ${#installations} )); then export PATH="${installations[1]:h}:$PATH"; fi
fi
if ! command -v node >/dev/null || ! node -e 'process.exit(parseInt(process.versions.node,10)>=22 ? 0 : 1)'; then
  print '请先安装 Node.js 22 或更高版本，再双击本文件。'
  exit 1
fi
if [[ ! -s index.html && ! -s ../黄金矿工/index.html ]]; then
  print '找不到游戏成品，请保留解压后的游戏目录结构。'
  exit 1
fi
if [[ ! -s server.mjs || ! -s vendor/ws/wrapper.mjs ]]; then
  print '联机文件不完整，请将压缩包完整解压。'
  exit 1
fi
export PORT="${PORT:-8426}"
if [[ "$PORT" != <1-65535> ]]; then print '端口无效。'; exit 1; fi
export HOST="${GOLD_BIND:-0.0.0.0}"
url="http://127.0.0.1:$PORT"
gold_ready() {
  /usr/bin/curl -fsS --noproxy '*' --max-time 1 "$url/info" 2>/dev/null | /usr/bin/grep -q '"protocol":"gold-miner-v1"'
}
if gold_ready; then
  print "本机联机服务已在运行。$url/"
  if [[ "${1:-}" != --no-open ]]; then /usr/bin/open "$url/"; fi
  exit 0
fi
print '游玩时请保留这个终端窗口。'
if [[ "${1:-}" != --no-open ]]; then
  (
    for attempt in {1..30}; do
      if gold_ready; then /usr/bin/open "$url/"; exit; fi
      sleep 0.2
    done
  ) &
fi
exec node server.mjs
