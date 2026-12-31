#!/bin/zsh -l
set -eu
cd -- "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  localNodes=("$HOME"/.nvm/versions/node/*/bin/node(NOn))
  if (( ${#localNodes} )); then export PATH="${localNodes[1]:h}:$PATH"; fi
fi
if ! command -v node >/dev/null; then
  print '请先安装 Node.js 22 或更高版本，再双击本文件。'
  exit 1
fi
export PORT="${PORT:-8416}"
url="http://127.0.0.1:$PORT"
ready() {
  /usr/bin/curl -fsS --noproxy '*' --max-time 1 "$url/health" 2>/dev/null | /usr/bin/grep -q '"protocol":"gpu-heist-v1"'
}
if ready; then
  print '本机联机服务已在运行。'
  /usr/bin/open "$url/"
  exit
fi
if [[ ! -f node_modules/ws/package.json || ! -s index.html ]]; then
  print '首次启动，安装游戏依赖…'
  npm ci --no-audit --no-fund
fi
[[ -s index.html ]] || node build.mjs
print '开房期间请保留此窗口，按 Ctrl+C 可停止服务。'
(
  for attempt in {1..45}; do
    if ready; then /usr/bin/open "$url/"; exit; fi
    sleep .2
  done
) &
exec node server.mjs
