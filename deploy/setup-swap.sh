#!/usr/bin/env bash
# Gives a small server some swap, so that a build fits next to the running site.
#
#   deploy/setup-swap.sh        # 2 GB
#   deploy/setup-swap.sh 3      # 3 GB
#
# The site runs on a 1 GB machine: PostgreSQL and the backend already hold most of it, and building the backend image
# starts Gradle as well, which wants half a gigabyte more. Without swap the kernel then kills a process and the build
# fails. A swap file lets the build borrow disk for the few minutes it needs; the running site is barely touched
# (swappiness 10: memory is moved to disk only when there is really no room).
# Run it as root (az vm run-command does). Running it again is safe: an existing swap is left as it is.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Run as root (az vm run-command does)." >&2
  exit 1
fi
SIZE_GB="${1:-2}"
if ! [[ "$SIZE_GB" =~ ^[1-8]$ ]]; then
  echo "Kullanım: $0 [1-8]  (GB cinsinden takas alanı)" >&2
  exit 2
fi

if [ "$(swapon --show --noheadings | wc -l)" -gt 0 ]; then
  echo "Takas alanı zaten var:"
  swapon --show
  free -m
  exit 0
fi

free_mb="$(df -Pm / | awk 'NR==2 {print $4}')"
need_mb=$((SIZE_GB * 1024 + 2048))
if [ "$free_mb" -lt "$need_mb" ]; then
  echo "Diskte yer yok: ${free_mb} MB boş, ${SIZE_GB} GB takas ve 2 GB pay için ${need_mb} MB gerekiyor." >&2
  echo "Önce kullanılmayan Docker verisini temizleyin: docker builder prune -af && docker image prune -af" >&2
  exit 1
fi

echo "== ${SIZE_GB} GB takas dosyası oluşturuluyor (/swapfile)"
fallocate -l "${SIZE_GB}G" /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=$((SIZE_GB * 1024)) status=none
chmod 600 /swapfile
mkswap /swapfile > /dev/null
swapon /swapfile
grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab

# Use it only when memory is really short, so the site stays as fast as it was.
echo 'vm.swappiness=10' > /etc/sysctl.d/99-s2000-swap.conf
sysctl -q -p /etc/sysctl.d/99-s2000-swap.conf

echo "Tamam:"
swapon --show
free -m
