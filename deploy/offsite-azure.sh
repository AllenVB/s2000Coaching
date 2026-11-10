#!/usr/bin/env bash
# Copies the backup that backup.sh has just written to Azure Blob Storage, so it survives this server.
#
# Not run by hand: backup.sh calls it through BACKUP_COPY_CMD (deploy/setup-backups.sh sets that up) and passes
# BACKUP_DIR and STAMP. The target is BACKUP_AZURE_URL in deploy/.env, a private container such as
# https://s2000yedek123.blob.core.windows.net/yedekler. There is no key or password on this server: azcopy signs in as
# the virtual machine's own managed identity, which may write to that one container and nothing else.
# If the copy fails the script fails, and so does backup.sh: the nightly log says so, and check.sh's backup age
# warning stays the safety net.
set -euo pipefail

cd "$(dirname "$0")"
# cron starts with a bare PATH that does not reach /usr/local/bin, where azcopy is installed.
export PATH="/usr/local/sbin:/usr/local/bin:$PATH"

env_value() {
  [ -f .env ] || return 0
  grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'\$//" || true
}

: "${BACKUP_DIR:?backup.sh sets BACKUP_DIR; run deploy/backup.sh instead}"
: "${STAMP:?backup.sh sets STAMP; run deploy/backup.sh instead}"
URL="${BACKUP_AZURE_URL:-$(env_value BACKUP_AZURE_URL)}"
URL="${URL%/}"
if [ -z "$URL" ]; then
  echo "BACKUP_AZURE_URL is empty in deploy/.env (deploy/setup-backups.sh writes it)" >&2
  exit 1
fi
if ! command -v azcopy > /dev/null; then
  echo "azcopy is not installed (deploy/setup-backups.sh installs it)" >&2
  exit 1
fi

export AZCOPY_AUTO_LOGIN_TYPE=MSI
export AZCOPY_LOG_LOCATION=/var/log/azcopy
export AZCOPY_JOB_PLAN_LOCATION=/var/tmp/azcopy-plans
mkdir -p "$AZCOPY_LOG_LOCATION" "$AZCOPY_JOB_PLAN_LOCATION"

for file in "$BACKUP_DIR/db-$STAMP.dump" "$BACKUP_DIR/photos-$STAMP.tar.gz"; do
  if ! azcopy copy "$file" "$URL/$(basename "$file")" --overwrite=false --output-level=quiet --log-level=ERROR; then
    echo "Copying $(basename "$file") to $URL failed. Right after setup the permission can take 5-10 minutes to" >&2
    echo "arrive; otherwise check that the VM's identity has 'Storage Blob Data Contributor' on the container" >&2
    echo "(docs/azure-yayin.md, step 6). Details: $AZCOPY_LOG_LOCATION" >&2
    exit 1
  fi
done
# azcopy keeps a plan file per job; nightly jobs would pile them up.
azcopy jobs clean > /dev/null 2>&1 || true

echo "Off-site copy written: $URL/db-$STAMP.dump and photos-$STAMP.tar.gz"
