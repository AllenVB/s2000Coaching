#!/usr/bin/env bash
# Sets up backups once and for all: every night a backup, copied off this server to Azure Blob Storage, and every week
# a test that the newest backup really restores.
#
#   deploy/setup-backups.sh https://<hesap>.blob.core.windows.net/<kapsayıcı>
#
# Create the storage account, the container and the permission first (docs/azure-yayin.md, step 6). Then this:
#   1. installs azcopy (the tool that copies to Azure), if it is not there yet;
#   2. writes BACKUP_AZURE_URL and BACKUP_COPY_CMD into deploy/.env;
#   3. puts the nightly backup (00:30 UTC = 03:30 Türkiye) and the weekly restore test (Mondays 01:30 UTC) into
#      root's crontab, replacing any earlier lines for these two scripts;
#   4. takes one backup right away, so you see it reach Azure (or why it did not).
# Run it as root (az vm run-command does). Running it again is safe: nothing is added twice.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Run as root (az vm run-command does)." >&2
  exit 1
fi
URL="${1:-}"
URL="${URL%/}"
if ! [[ "$URL" =~ ^https://[a-z0-9]{3,24}\.blob\.core\.windows\.net/[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])?$ ]]; then
  echo "Kullanım: $0 https://<hesap>.blob.core.windows.net/<kapsayıcı>" >&2
  exit 2
fi

cd "$(dirname "$0")"
DEPLOY="$PWD"
if [ ! -f .env ]; then
  echo "deploy/.env bulunamadı: önce sitenin kendisi kurulmuş olmalı." >&2
  exit 1
fi

echo "== 1/4 azcopy"
export PATH="/usr/local/sbin:/usr/local/bin:$PATH"
if ! command -v azcopy > /dev/null; then
  tmp="$(mktemp -d)"
  # Microsoft's own download address for the newest azcopy 10 for Linux.
  curl -fsSL https://aka.ms/downloadazcopy-v10-linux -o "$tmp/azcopy.tar.gz"
  tar -xzf "$tmp/azcopy.tar.gz" -C "$tmp" --strip-components=1 --wildcards '*/azcopy'
  install -m 0755 "$tmp/azcopy" /usr/local/bin/azcopy
  rm -rf "$tmp"
fi
azcopy --version

echo "== 2/4 deploy/.env"
set_env() {
  if grep -qE "^$1=" .env; then
    sed -i "s#^$1=.*#$1=$2#" .env
  else
    printf '%s=%s\n' "$1" "$2" >> .env
  fi
  echo "  $1=$2"
}
set_env BACKUP_AZURE_URL "$URL"
set_env BACKUP_COPY_CMD "$DEPLOY/offsite-azure.sh"

echo "== 3/4 Zamanlanmış görevler (root crontab)"
# flock: if last night's backup is somehow still running, tonight's is skipped instead of running alongside it.
backup_line="30 0 * * * flock -n /run/s2000-backup.lock $DEPLOY/backup.sh >> /var/log/s2000-backup.log 2>&1"
verify_line="30 1 * * 1 $DEPLOY/verify-backup.sh >> /var/log/s2000-backup.log 2>&1"
# Read the whole list first, then write it back: other jobs in it stay as they are.
current="$(crontab -l 2> /dev/null || true)"
{
  printf '%s\n' "$current" | grep -v -e 'deploy/backup.sh' -e 'deploy/verify-backup.sh' -e '^$' || true
  echo "$backup_line"
  echo "$verify_line"
} | crontab -
crontab -l | grep -e 'backup.sh' -e 'verify-backup.sh' | sed 's/^/  /'

echo "== 4/4 İlk yedek ve Azure'a kopya"
"$DEPLOY/backup.sh"

echo
echo "Tamam: her gece 03:30'da (Türkiye) yedek alınıp $URL adresine kopyalanacak; pazartesi geceleri geri yükleme testi."
echo "Kayıt: /var/log/s2000-backup.log"
