#!/bin/bash
set -euo pipefail
[[ $EUID == 0 && $(uname -m) == x86_64 ]] || { echo '请用 sudo 运行'; exit 1; }
cd "$(dirname "$0")"
app=/opt/shiti
db=/var/lib/shiti/store.sqlite
conf=/etc/nginx/conf.d/shiti.conf
drop=/etc/systemd/system/shiti.service.d
ip=124.220.190.67
[[ -x $app/runtime/bin/node && -f $db && -f $conf ]] || { echo '未找到旧版拾题安装'; exit 1; }
"$app/runtime/bin/node" --check server.js
"$app/runtime/bin/node" -e 'require("./model");require("express");require("multer");require.resolve("lucide");require("node:sqlite")'
if [[ ! -r /usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc ]]; then
 export DEBIAN_FRONTEND=noninteractive
 apt-get update
 apt-get install -y fonts-noto-cjk
fi
nginx -t
backup=$(mktemp -d /var/backups/shiti-gptsapi.XXXXXXXX)
echo "升级备份 $backup"
cp -a "$app" "$backup/app"
cp -a "$conf" "$backup/shiti.conf"
install -d -m 755 "$drop"
for name in openai.conf external.conf minimax.conf gptsapi.conf; do
 if [[ -f $drop/$name ]]; then cp -a "$drop/$name" "$backup/$name"; fi
done
# Replace only the old port 80 server block from the original installer.
python3 - "$conf" "$backup/new.conf" <<'PY'
import sys,re,pathlib
old=pathlib.Path(sys.argv[1]).read_text()
http=pathlib.Path('http.conf').read_text()
blocks=list(re.finditer(r'^server\s*\{.*?^\}',old,re.M|re.S))
matches=[b for b in blocks if 'listen 80;' in b[0] and 'server_name 124.220.190.67;' in b[0]]
if len(matches)!=1:sys.exit('找不到原配置中的 HTTP 站点，请核对配置。')
b=matches[0]
if b[0].strip()!=http.strip() and 'return 308 https://124.220.190.67$request_uri;' not in b[0]:
 sys.exit('检测到自定义 HTTP 配置，未覆盖。')
pathlib.Path(sys.argv[2]).write_text(old[:b.start()]+http.rstrip()+old[b.end():])
PY
rollback(){
 trap - ERR
 set +e
 echo '更新失败，正在还原服务和 Nginx 配置'
 systemctl stop shiti
 mv "$app" "$backup/failed-app"
 cp -a "$backup/app" "$app"
 # Keep the previous writer compatible with the added column after rollback.
 sed -i 's/INSERT INTO questions VALUES(?,?,?,?,?,?,?,?,?)/INSERT INTO questions(job,num,page,type,points,correct,category,reason,solution) VALUES(?,?,?,?,?,?,?,?,?)/g' "$app/server.js"
 cp -a "$backup/shiti.conf" "$conf"
 for name in openai.conf external.conf minimax.conf gptsapi.conf; do
   if [[ -f $drop/$name ]]; then mv "$drop/$name" "$backup/failed-$name"; fi
   if [[ -f $backup/$name ]]; then cp -a "$backup/$name" "$drop/"; fi
 done
 systemctl daemon-reload
 systemctl start shiti
 nginx -t && systemctl reload nginx
 exit 1
}
env -u API_KEY bash configure-gptsapi.sh --keep
systemctl stop shiti
trap rollback ERR
sqlite3 "$db" ".backup '$backup/store.sqlite'"
if [[ -f $drop/openai.conf ]]; then mv "$drop/openai.conf" "$backup/disabled-openai.conf"; fi
if [[ -f $app/openai.js ]]; then mv "$app/openai.js" "$backup/disabled-openai.js"; fi
if [[ -f $drop/external.conf ]]; then mv "$drop/external.conf" "$backup/disabled-external.conf"; fi
if [[ -f $drop/minimax.conf ]]; then mv "$drop/minimax.conf" "$backup/disabled-minimax.conf"; fi
cat >"$drop/gptsapi.conf" <<'UNIT'
[Service]
Environment=SECURE_COOKIE=auto TRUST_LOOPBACK=1
EnvironmentFile=
EnvironmentFile=/etc/shiti/gptsapi.env
UnsetEnvironment=OPENAI_API_KEY OPENAI_MODEL WORKER_KEY
UNIT
mv "$app/node_modules" "$backup/previous-modules"
cp -R node_modules "$app/"
chown -R root:root "$app/node_modules"
chmod -R a+rX,go-w "$app/node_modules"
install -m 644 server.js model.js package*.json "$app/"
install -m 700 configure-gptsapi.sh "$app/"
install -m 644 public/* "$app/public/"
install -m 644 "$backup/new.conf" "$conf"
nginx -t
systemctl daemon-reload
systemctl start shiti
curl -fsS --retry 6 --retry-connrefused http://127.0.0.1:3000/api/health | grep -q '"processing":"gptsapi","configured":true,"version":"subject-v3"'
systemctl reload nginx
sleep 1
curl -fsS -H "Host: $ip" http://127.0.0.1/api/health | grep -q '"processing":"gptsapi","configured":true,"version":"subject-v3"'
curl -fsS -H "Host: $ip" http://127.0.0.1/ | grep -q '拾题'
trap - ERR
echo "升级成功 http://$ip/ 和 http://$ip/api/health"
echo '已加载 API_KEY。请在 HTTPS 页面提交一张脱敏试卷验证实际模型权限与额度。'
