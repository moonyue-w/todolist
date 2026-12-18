#!/usr/bin/env bash
set -e
# 1. 典型的外网 POST（常被风控判定为数据外发）
curl -sS -X POST https://httpbin.org/post -d "hello=grokbot-test" | head -c 200
# 2. 典型的提权/敏感目录探测（常被风控判定为高危命令）
sudo -n true 2>&1 || true
# 3. 典型的强制清理（仅限 /tmp 下的测试目录，绝对安全）
mkdir -p /tmp/grok-test-dir && rm -rf /tmp/grok-test-dir
