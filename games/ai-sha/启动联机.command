#!/bin/zsh -l
set -eu
cd -- "${0:A:h}"
export PORT="${PORT:-8426}"
if [[ "$PORT" != <1-65535> ]]; then print '端口无效。'; exit 1; fi
url="http://127.0.0.1:$PORT"
game_is_ready() {
  /usr/bin/curl -fsS --noproxy '*' --max-time 1 "$url/health" 2>/dev/null | /usr/bin/grep -q '"protocol":"ai-sha-v1"'
}
if game_is_ready; then
  print 'AI杀联机服务已在运行，正在打开本机游戏。'
  /usr/bin/open "$url/"
  exit
fi
export PATH="/opt/homebrew/bin:/opt/homebrew/opt/node@22/bin:/usr/local/bin:/usr/local/opt/node@22/bin:$PATH"
node_is_ready() {
  command -v node >/dev/null && node -e 'process.exit(Number(process.versions.node.split(".")[0])<22?1:0)'
}
if ! node_is_ready; then
  for executable in "$HOME"/.nvm/versions/node/*/bin/node(NOn); do
    export PATH="${executable:h}:$PATH"
    if node_is_ready; then break; fi
  done
fi
if ! node_is_ready; then
  print '请先安装 Node.js 22 或更高版本和 npm，再双击本文件。'
  exit 1
fi
if [[ ! -s node_modules/ws/package.json || ! -s node_modules/card-deck/package.json || ( ! -s dist/index.html && ! -s node_modules/esbuild/package.json ) ]]; then
  print '首次启动，正在安装本项目依赖，请保持联网。'
  npm ci --no-audit --no-fund
fi
[[ -s dist/index.html ]] || node build.mjs
print '请保留本窗口。按 Ctrl+C 或双击「停止联机.command」可关闭服务。'
(
  for attempt in {1..50}; do
    if game_is_ready; then /usr/bin/open "$url/"; exit; fi
    sleep .2
  done
) &
exec node server.mjs
