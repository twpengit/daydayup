#!/bin/bash
set -euo pipefail
[[ $EUID == 0 && $(uname -m) == x86_64 ]] || { echo '需使用 sudo，适用于 Ubuntu x86_64'; exit 1; }
cd "$(dirname "$0")"
ip=124.220.190.67
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y nginx curl python3-venv sqlite3 fonts-noto-cjk
bash configure-minimax.sh --keep
install -d -m 755 /opt/shiti /var/www/shiti-acme
cp -R server.js minimax.js configure-minimax.sh public node_modules runtime package.json /opt/shiti/
chown -R root:root /opt/shiti
chmod -R a+rX,go-w /opt/shiti
/opt/shiti/runtime/bin/node -e 'require("node:sqlite")'
id shiti >/dev/null 2>&1 || useradd --system --home-dir /var/lib/shiti --shell /usr/sbin/nologin shiti
cat >/etc/systemd/system/shiti.service <<'UNIT'
[Unit]
Description=Shiti web app
After=network.target
[Service]
User=shiti
EnvironmentFile=/etc/shiti/minimax.env
WorkingDirectory=/opt/shiti
StateDirectory=shiti
StateDirectoryMode=0700
Environment=DATA_DIR=/var/lib/shiti HOST_BIND=127.0.0.1 PORT=3000 SECURE_COOKIE=auto TRUST_LOOPBACK=1 NODE_ENV=production
ExecStart=/opt/shiti/runtime/bin/node /opt/shiti/server.js
Restart=on-failure
RestartSec=5
UMask=0077
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable shiti nginx
systemctl restart shiti
curl -fsS --retry 6 --retry-connrefused http://127.0.0.1:3000/api/me | grep -qx null
install -d -m 700 /var/backups/shiti
cat >/etc/cron.daily/shiti <<'BACKUP'
#!/bin/sh
set -eu
umask 077
cd /var/backups/shiti
sqlite3 /var/lib/shiti/store.sqlite ".backup 'store-$(date +%F).sqlite'"
find . -maxdepth 1 -name 'store-????-??-??.sqlite' -type f -mtime +6 -delete
BACKUP
chmod 755 /etc/cron.daily/shiti
/etc/cron.daily/shiti
conf=/etc/nginx/conf.d/shiti.conf
cp http.conf "$conf"
python3 -m venv /opt/shiti-certbot
cb=/opt/shiti-certbot/bin/certbot
/opt/shiti-certbot/bin/pip install 'certbot>=5.4'
certdir=/etc/letsencrypt/live/shiti-ip
tls(){
cat >>"$conf" <<'HTTPS'
server {
    listen 443 ssl;
    server_name 124.220.190.67;
    ssl_certificate /etc/letsencrypt/live/shiti-ip/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/shiti-ip/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    client_max_body_size 150m;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto https;
    }
}
HTTPS
}
if [[ -s $certdir/fullchain.pem ]]; then tls; fi
nginx -t
systemctl enable --now nginx
systemctl reload nginx
"$cb" certonly --webroot -w /var/www/shiti-acme --ip-address "$ip" --cert-name shiti-ip --preferred-profile shortlived --agree-tos --non-interactive --register-unsafely-without-email --keep-until-expiring
if ! grep -q 'listen 443' "$conf"; then tls; fi
nginx -t
systemctl reload nginx
cat >/etc/systemd/system/shiti-renew.service <<'UNIT'
[Unit]
Description=Renew Shiti IP certificate
[Service]
Type=oneshot
ExecStart=/opt/shiti-certbot/bin/certbot renew --cert-name shiti-ip --deploy-hook "/usr/bin/systemctl reload nginx" --quiet
UNIT
cat >/etc/systemd/system/shiti-renew.timer <<'UNIT'
[Unit]
Description=Check Shiti certificate every six hours
[Timer]
OnCalendar=*-*-* 00,06,12,18:00:00
RandomizedDelaySec=10m
Persistent=true
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now shiti-renew.timer
curl -fsS --connect-to "$ip:443:127.0.0.1:443" "https://$ip/api/me" | grep -qx null
echo "安装成功 http://$ip/ 和 https://$ip/ 账号 admin"
echo '使用 sudo cat /var/lib/shiti/ADMIN_PASSWORD 查看密码'
