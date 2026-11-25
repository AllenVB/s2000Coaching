#!/usr/bin/env bash
# Gives the visitor statistics their country and city: downloads a free IP-to-city database to deploy/geoip/, points
# the backend at it, and keeps it fresh every month.
#
#   deploy/setup-geoip.sh            # DB-IP "IP to City Lite" (free, no account; CC BY 4.0, attribution shown on the page)
#   deploy/setup-geoip.sh --refresh  # what the monthly job runs: only downloads a newer file and restarts if it changed
#
# What it does:
#   1. downloads this month's dbip-city-lite-YYYY-MM.mmdb.gz (last month's if this month's is not out yet), checks it
#      unpacks to a real MaxMind-format file, and moves it into place in one step (the backend never reads half a file);
#   2. writes GEOIP_DATABASE into deploy/.env;
#   3. restarts only the backend, so it opens the file (the site stays up; visits are not lost, they wait in the browser);
#   4. puts a monthly refresh into root's crontab (the 5th at 02:15 UTC), replacing any earlier line for this script.
# Run it as root (az vm run-command does). Running it again is safe: nothing is added twice.
#
# Privacy: the file is only looked up on this server. No IP address is sent anywhere or stored; only country and city
# are kept with the anonymous daily visit (see docs/yayin-rehberi.md, "Ziyaretçi istatistikleri").
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Run as root (az vm run-command does)." >&2
  exit 1
fi
MODE="${1:-setup}"
case "$MODE" in
  setup | --refresh) ;;
  *)
    echo "Kullanım: $0 [--refresh]" >&2
    exit 2
    ;;
esac

cd "$(dirname "$0")"
DEPLOY="$PWD"
if [ ! -f .env ]; then
  echo "deploy/.env bulunamadı: önce sitenin kendisi kurulmuş olmalı." >&2
  exit 1
fi
mkdir -p geoip
FILE_NAME="dbip-city-lite.mmdb"
TARGET="geoip/$FILE_NAME"

echo "== 1/4 Konum dosyası (DB-IP City Lite)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
downloaded=""
# This month's file appears early in the month; until it does, last month's is the newest.
for month in "$(date -u +%Y-%m)" "$(date -u -d "$(date -u +%Y-%m-15) -1 month" +%Y-%m)"; do
  url="https://download.db-ip.com/free/dbip-city-lite-$month.mmdb.gz"
  if curl -fsSL --retry 3 --max-time 600 "$url" -o "$tmp/city.mmdb.gz"; then
    downloaded="$month"
    break
  fi
  echo "  $month henüz yok, bir önceki ay deneniyor…"
done
if [ -z "$downloaded" ]; then
  echo "DB-IP dosyası indirilemedi (ağ ya da adres değişmiş olabilir). İstatistikler konumsuz çalışmaya devam eder." >&2
  exit 1
fi
gunzip -c "$tmp/city.mmdb.gz" > "$tmp/city.mmdb"
# A MaxMind-format file ends with its metadata, which starts with this marker; anything else is not a usable database.
if ! grep -q -a $'\xab\xcd\xefMaxMind.com' "$tmp/city.mmdb"; then
  echo "İndirilen dosya geçerli bir konum veritabanı değil; eskisi yerinde bırakıldı." >&2
  exit 1
fi
size="$(du -h "$tmp/city.mmdb" | cut -f1)"
changed=1
if [ -f "$TARGET" ] && cmp -s "$tmp/city.mmdb" "$TARGET"; then
  changed=0
  echo "  $downloaded dosyası zaten yerinde ($size)."
else
  install -m 0644 "$tmp/city.mmdb" "$TARGET.new"
  mv -f "$TARGET.new" "$TARGET"
  echo "  $downloaded dosyası kuruldu: deploy/$TARGET ($size)."
fi

echo "== 2/4 deploy/.env"
value="/data/geoip/$FILE_NAME"
before="$(grep -E '^GEOIP_DATABASE=' .env || true)"
if [ -n "$before" ]; then
  sed -i "s#^GEOIP_DATABASE=.*#GEOIP_DATABASE=$value#" .env
else
  printf 'GEOIP_DATABASE=%s\n' "$value" >> .env
fi
echo "  GEOIP_DATABASE=$value"
[ "$before" = "GEOIP_DATABASE=$value" ] || changed=1

echo "== 3/4 Backend"
if [ "$changed" -eq 1 ]; then
  # up -d picks up the new setting; restart makes an unchanged container reopen the replaced file.
  docker compose -f "$DEPLOY/docker-compose.yml" up -d backend
  docker compose -f "$DEPLOY/docker-compose.yml" restart backend
  echo "  Backend yeniden başlatıldı."
else
  echo "  Değişiklik yok, yeniden başlatılmadı."
fi

if [ "$MODE" = "setup" ]; then
  echo "== 4/4 Aylık yenileme (root crontab)"
  line="15 2 5 * * $DEPLOY/setup-geoip.sh --refresh >> /var/log/s2000-geoip.log 2>&1"
  current="$(crontab -l 2> /dev/null || true)"
  {
    printf '%s\n' "$current" | grep -v -e 'deploy/setup-geoip.sh' -e '^$' || true
    echo "$line"
  } | crontab -
  crontab -l | grep 'setup-geoip.sh' | sed 's/^/  /'
  echo
  echo "Tamam: ziyaretçi istatistiklerinde artık ülke ve şehir görünür (yeni ziyaretlerden itibaren)."
  echo "Dosya her ayın 5'inde kendiliğinden yenilenir. Kayıt: /var/log/s2000-geoip.log"
fi
