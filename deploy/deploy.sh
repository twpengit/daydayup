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
hash=5c613789836fc137e357e9d4f49f63aa5355253ec09299941ad4ef7836515481
echo "$hash  shiti-full.tar.gz" | shasum -a 256 -c -
name=shiti-full-$RANDOM-$RANDOM
scp "${opts[@]}" shiti-full.tar.gz "$target:$name.tar.gz"
ssh -t "${opts[@]}" "$target" "set -e; echo '$hash  $name.tar.gz' | sha256sum -c -; mkdir -m 700 $name; tar -xzf $name.tar.gz -C $name; sudo bash $name/shiti/apply.sh"
