#!/bin/sh
# Copy the working tree to the Sprite (/home/sprite/keepr) and restart the Keepr service.
set -e
S="$HOME/.local/bin/sprite -o imprint-183"
tar --exclude=.git --exclude=node_modules -czf /tmp/keepr.tgz -C "$(dirname "$0")" .
$S file push -s hacksgiving /tmp/keepr.tgz /tmp/keepr.tgz </dev/null
$S exec -s hacksgiving --no-stdin -- sh -c 'mkdir -p ~/keepr && tar -xzf /tmp/keepr.tgz -C ~/keepr && (sprite-env services restart keepr >/dev/null 2>&1 || true) && echo deployed'
