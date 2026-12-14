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
hash=0dd3854541646b32121411a6c4501a8298ef845f6ef6b7606b968b0007646125
echo "$hash  shiti-full.tar.gz" | shasum -a 256 -c -
name=shiti-full-$RANDOM-$RANDOM
scp "${opts[@]}" shiti-full.tar.gz "$target:$name.tar.gz"
ssh -t "${opts[@]}" "$target" "set -e; echo '$hash  $name.tar.gz' | sha256sum -c -; mkdir -m 700 $name; tar -xzf $name.tar.gz -C $name; sudo bash $name/shiti/apply.sh"
