#!/bin/bash
set -euo pipefail
target=ubuntu@124.220.190.67
opts=(-o ConnectTimeout=15)
if [[ -n "${1:-}" ]]; then
  [[ -f "$1" ]] || { echo "找不到 SSH 私钥"; exit 1; }
  keyfile="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
  opts+=(-i "$keyfile" -o IdentitiesOnly=yes)
fi
cd "$(dirname "$0")"
hash=9b77d11f775af1c7c894112d0cf8081004abe017df64241b674f51e9d6d49111
echo "$hash  shiti-minimax.tar.gz" | shasum -a 256 -c -
name=shiti-minimax-$RANDOM-$RANDOM
scp "${opts[@]}" shiti-minimax.tar.gz "$target:$name.tar.gz"
ssh -t "${opts[@]}" "$target" "set -e; echo '$hash  $name.tar.gz' | sha256sum -c -; mkdir -m 700 $name; tar -xzf $name.tar.gz -C $name; sudo bash $name/shiti/upgrade.sh"
