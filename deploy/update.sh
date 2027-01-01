#!/usr/bin/env bash
# Brings this server to the newest version in one go: back up, pull, rebuild, wait until it is healthy, check.
#
#   deploy/update.sh              # newest master
#   BRANCH=other deploy/update.sh # another branch
#
# Run it as root (it is what `az vm run-command` does) or as the folder's owner. Pulling always happens as the owner,
# because the deploy key lives in the owner's home, not root's; the rest runs as whoever started it.
# If a step fails the script stops and says which, and the running site is left as it was: Docker keeps the old
# containers until the new images are built.
#
# The whole script sits inside one function that is called on the last line, so that `git pull` replacing this very
# file halfway through cannot make bash read a mix of the old and the new text.
set -euo pipefail

main() {
  export HOME="${HOME:-/root}"
  cd "$(dirname "$0")/.."
  local root owner branch before after compose
  root="$PWD"
  owner="$(stat -c %U "$root")"
  branch="${BRANCH:-master}"
  compose=(docker compose -f deploy/docker-compose.yml)
  # Root running git in the owner's folder is refused ("dubious ownership") unless told this one folder is fine.
  git_here() { git -c safe.directory="$root" "$@"; }
  as_owner() {
    if [ "$(id -un)" = "$owner" ]; then "$@"; else sudo -u "$owner" -H "$@"; fi
  }

  before="$(git_here rev-parse --short HEAD)"
  echo "== 1/5 Şu an: $before ($branch'e güncellenecek)"

  echo "== 2/5 Yedek"
  deploy/backup.sh

  echo "== 3/5 Yeni kod ($owner olarak)"
  as_owner git -c safe.directory="$root" pull --ff-only origin "$branch"
  after="$(git_here rev-parse --short HEAD)"
  if [ "$before" = "$after" ]; then
    echo "Sunucu zaten $after sürümünde; yine de derleme ve kontrol yapılacak."
  fi

  echo "== 4/5 Derleme ve başlatma (birkaç dakika sürebilir)"
  # What the machine has to build with, in the log: when a build fails for room or memory, this says so at once.
  local free_mb
  free_mb="$(df -Pm / | awk 'NR==2 {print $4}')"
  echo "  Boş disk: ${free_mb} MB · Bellek: $(free -m | awk '/^Mem:/ {print $7 " MB kullanılabilir / " $2 " MB"}') · Takas: $(free -m | awk '/^Swap:/ {print $2 " MB"}')"
  # Every build leaves the previous images and build cache behind; on a small disk they add up until a build has no
  # room. Below 3 GB free, what no running container uses goes (the running site is not touched).
  if [ "${free_mb:-0}" -lt 3072 ]; then
    echo "  Disk azalmış: kullanılmayan Docker imajları ve derleme önbelleği temizleniyor"
    docker builder prune -af > /dev/null || true
    docker image prune -af > /dev/null || true
    echo "  Temizlikten sonra boş disk: $(df -Pm / | awk 'NR==2 {print $4}') MB"
  fi
  local build_log
  build_log="$(mktemp)"
  # One image after the other: built together, Gradle and the site's build fight over a small server's memory, and both
  # crawl or are killed. Nothing running changes until both images are there.
  if ! { "${compose[@]}" build web && "${compose[@]}" build backend && "${compose[@]}" up -d; } 2>&1 | tee "$build_log"; then
    echo >&2
    echo "HATA: derleme başarısız. Asıl hata satırları:" >&2
    grep -n -i -E 'error|exception|killed|no space|out of memory|could not|timed out|refused|denied' "$build_log" | tail -25 >&2 || true
    echo "Çalışan site eski sürümde kalmaya devam ediyor. Tüm kayıt: /var/log/s2000-update.log" >&2
    rm -f "$build_log"
    exit 1
  fi
  rm -f "$build_log"

  echo "== Sunucunun sağlıklı olması bekleniyor"
  local waited=0
  until "${compose[@]}" ps --format '{{.Service}} {{.Status}}' | grep -E '^backend .*\(healthy\)' > /dev/null; do
    if [ "$waited" -ge 180 ]; then
      echo "HATA: backend 3 dakikada sağlıklı olmadı. Kayıtlar:" >&2
      "${compose[@]}" logs --tail 40 backend >&2
      echo "Önceki sürüme dönmek için: git checkout $before, sonra docker compose -f deploy/docker-compose.yml up -d --build." >&2
      exit 1
    fi
    sleep 5
    waited=$((waited + 5))
  done

  echo "== 5/5 Canlı kontrol"
  deploy/check.sh post

  # The old images this build replaced are of no further use; dropping them keeps the disk from filling deploy by deploy.
  docker image prune -f > /dev/null || true

  echo
  echo "Tamam: $before -> $after"
  "${compose[@]}" ps --format '{{.Service}} {{.Status}}'
}

main "$@"
exit
