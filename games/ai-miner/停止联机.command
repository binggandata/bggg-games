#!/bin/zsh
set -eu
cd -- "${0:A:h}"
port="${PORT:-8426}"
if [[ "$port" != <1-65535> ]]; then print '端口无效。'; exit 1; fi
if ! /usr/bin/curl -fsS --noproxy '*' --max-time 2 "http://127.0.0.1:$port/info" 2>/dev/null | /usr/bin/grep -q '"protocol":"gold-miner-v1"'; then
  print '本机联机服务没有运行。'
  exit 0
fi
pid=$(/usr/sbin/lsof -nP -iTCP:"$port" -sTCP:LISTEN -t || true)
if [[ "$pid" == <1-> && "$(/usr/sbin/lsof -a -d cwd -p "$pid" -Fn | /usr/bin/tail -1)" == "n$PWD" && "$(/bin/ps -p "$pid" -o command=)" == *"node server.mjs" ]]; then
  if [[ "${1:-}" == --check ]]; then print '已定位本目录的联机服务。'; exit 0; fi
  kill -TERM "$pid"
  print '已关闭本目录的联机服务。'
else
  print '无法确认是否为本目录的联机服务。请回到原启动窗口按 Ctrl+C。'
  exit 1
fi
