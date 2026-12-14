#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
[[ $EUID == 0 ]] || { echo '请使用 sudo 运行'; exit 1; }
if [[ -f /var/lib/shiti/store.sqlite && -x /opt/shiti/runtime/bin/node && -f /etc/nginx/conf.d/shiti.conf ]]; then
 echo '检测到现有拾题，执行备份与升级'
 exec bash upgrade.sh
elif [[ -e /var/lib/shiti || -e /opt/shiti || -e /etc/nginx/conf.d/shiti.conf || -e /etc/systemd/system/shiti.service ]]; then
 echo '检测到不完整的拾题安装，请先检查已有服务和数据。未覆盖任何文件。'
 exit 1
else
 echo '开始全新安装拾题'
 exec bash install.sh
fi
