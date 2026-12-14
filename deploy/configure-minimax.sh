#!/bin/bash
set -euo pipefail
set +x
[[ $EUID == 0 ]] || { echo '请用 sudo 运行'; exit 1; }
umask 077
install -d -m 700 /etc/shiti
file=/etc/shiti/minimax.env
if [[ -s $file && ${1:-} == --keep ]]; then exit 0; fi
if [[ -z ${API_KEY:-} ]]; then
  read -r -s -p '请输入 MiniMax 中国区 API_KEY（输入隐藏） ' API_KEY
  printf '\n'
fi
[[ $API_KEY =~ ^[A-Za-z0-9_.+/=-]+$ ]] || { echo 'API_KEY 为空或包含无效字符'; exit 1; }
tmp=$(mktemp /etc/shiti/minimax.XXXXXXXX)
printf 'API_KEY=%s\n' "$API_KEY" >"$tmp"
unset API_KEY
mv "$tmp" "$file"
