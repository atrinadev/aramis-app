#!/bin/sh
cd /workspaces/default/code
NODE_ENV=production ./node_modules/.bin/next build 2>&1 | grep -E 'rror|✓ Compiled|Failed' | head -5
PID=$(ss -ltnp | grep ':3100' | grep -o 'pid=[0-9]*' | cut -d= -f2)
[ -n "$PID" ] && kill $PID
sleep 1
(nohup ./node_modules/.bin/next start -p 3100 >/tmp/start.log 2>&1 &)
sleep 5
