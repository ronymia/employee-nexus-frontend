#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# OVH Web Hosting Pro Deployment Script (Static Export -> ~/employee-nexus)
# ==============================================================================
OVH_USER="${OVH_USER:-bipuejs}"
OVH_HOST="${OVH_HOST:-ssh.cluster151.hosting.ovh.net}"
OVH_TARGET_DIR="${OVH_TARGET_DIR:-employee-nexus}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if [[ "${1:-}" != "--upload-only" ]]; then
  if [[ ! -f ".env.production" && ! -f ".env" ]]; then
    echo "⚠️  Warning: Neither .env.production nor .env was found."
    echo "   Copy .env.production.example to .env.production and set your production API URLs before deploying."
  fi

  echo "▶ [1/3] Building static Next.js bundle (out/)..."
  if command -v bun >/dev/null 2>&1; then
    bun run build
  else
    npm run build
  fi
fi

if [[ ! -f "out/index.html" || ! -f "out/.htaccess" ]]; then
  echo "✖ Build error: out/index.html or out/.htaccess is missing."
  exit 1
fi

# Enforce OVH Shared Hosting permissions locally before upload (755 dirs, 644 files; group-write causes OVH 500 errors)
echo "▶ [2/3] Normalizing file permissions for OVH Apache (755 dirs / 644 files)..."
find out -type d -exec chmod 755 {} +
find out -type f -exec chmod 644 {} +

if [[ "${1:-}" == "--build-only" ]]; then
  echo "✓ Static export ready in ./out (upload contents of ./out/ to ~/${OVH_TARGET_DIR}/ on OVH)."
  exit 0
fi

echo "▶ [3/3] Deploying ./out/ to ${OVH_USER}@${OVH_HOST}:~/${OVH_TARGET_DIR}/ ..."
if command -v rsync >/dev/null 2>&1; then
  rsync -avz --delete \
    --chmod=Du=rwx,Dgo=rx,Fu=rw,Fgo=r \
    out/ "${OVH_USER}@${OVH_HOST}:${OVH_TARGET_DIR}/"
else
  ssh "${OVH_USER}@${OVH_HOST}" "mkdir -p '${OVH_TARGET_DIR}' && chmod 755 '${OVH_TARGET_DIR}'"
  tar -C out -czf - . | ssh "${OVH_USER}@${OVH_HOST}" \
    "cd '${OVH_TARGET_DIR}' && tar -xzf - && find . -type d -exec chmod 755 {} + && find . -type f -exec chmod 644 {} +"
fi

echo "✓ Deployment complete! Point your OVH Multisite domain root folder to '${OVH_TARGET_DIR}'."
