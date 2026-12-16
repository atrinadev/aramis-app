#!/bin/sh
# usage: snap.sh out.png path width height
timeout 60 chromium --headless=new --no-sandbox --disable-gpu --user-data-dir=/tmp/seedprof --window-size=$3,$4 --virtual-time-budget=6000 --screenshot=$1 "http://localhost:3100$2" >/dev/null 2>&1
