#!/bin/zsh
set -eu
cd -- "${0:A:h}"
port="${PORT:-8426}"
if [[ "$port" != <1-65535> ]]; then print '端口无效。'; exit 1; fi
if ! /usr/bin/curl -fsS --noproxy '*' --max-time 2 "http://127.0.0.1:$port/health" 2>/dev/null | /usr/bin/grep -q '"protocol":"ai-sha-v1"'; then
  print '未找到本机正在运行的 AI杀 联机服务。'
  exit
fi
# Only signal the process launched for this copy of the game.
pid=$(/usr/sbin/lsof -nP -iTCP:$port -sTCP:LISTEN -t || true)
if [[ "$pid" == <1-> && "$(/usr/sbin/lsof -a -d cwd -p "$pid" -Fn | /usr/bin/tail -1)" == "n$PWD" && "$(/bin/ps -p "$pid" -o command=)" == *"node server.mjs" ]]; then
  if [[ "${1:-}" == --check ]]; then print '已定位本目录的 AI杀 联机服务。'; exit; fi
  kill -TERM "$pid"
  print '已向本目录的 AI杀 联机服务发送停止指令。'
else
  print '未能核对服务所在目录和进程，已保持原状。'
  exit 1
fi
