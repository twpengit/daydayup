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
hash=a2fb0645a7b57bfa78f047eeaa4ba6bfadcfd96b2fa57f9aa436e9f772a45c17
echo "$hash  shiti-gptsapi.tar.gz" | shasum -a 256 -c -
name=shiti-gptsapi-$RANDOM-$RANDOM
scp "${opts[@]}" shiti-gptsapi.tar.gz "$target:$name.tar.gz"
ssh -t "${opts[@]}" "$target" "set -e; echo '$hash  $name.tar.gz' | sha256sum -c -; mkdir -m 700 $name; tar -xzf $name.tar.gz -C $name; sudo bash $name/shiti/upgrade.sh"
