#!/bin/bash
# ============================================================================
# Riwaq — Production Preflight Checks
# ============================================================================
# Read-only verification of a deployment environment. Run it BEFORE
# `docker compose up` (deploy.sh calls it automatically).
#
# Usage:
#   set -a; source .env; set +a; bash scripts/preflight.sh
#
# Exit code 0 = safe to deploy. Non-zero = at least one blocking problem.
# ============================================================================
set -uo pipefail

PASS=0
FAIL=0
WARN=0

ok()   { echo "  [OK]   $1"; PASS=$((PASS+1)); }
bad()  { echo "  [FAIL] $1"; FAIL=$((FAIL+1)); }
warn() { echo "  [WARN] $1"; WARN=$((WARN+1)); }

echo "=============================================="
echo " Riwaq Production Preflight"
echo "=============================================="

# ---------------------------------------------------------------- Node / env
echo ""
echo "[1/8] Runtime & required environment"

if command -v node >/dev/null 2>&1; then
  NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)
  if [ "$NODE_MAJOR" -ge 20 ]; then ok "Node.js $(node -v)"; else bad "Node.js 20+ required (found $(node -v 2>/dev/null))"; fi
else
  bad "Node.js is not installed"
fi

require_env() {
  local name="$1"
  if [ -n "${!name:-}" ]; then ok "$name is set"; else bad "$name is missing"; fi
}

if [ "${NODE_ENV:-}" = "production" ]; then ok "NODE_ENV=production"; else bad "NODE_ENV must be 'production' (found '${NODE_ENV:-unset}')"; fi
require_env DATABASE_URL
require_env JWT_SECRET
require_env REDIS_URL
require_env CORS_ORIGIN
require_env ROOT_DOMAIN

if [ -n "${JWT_SECRET:-}" ]; then
  if [ "${#JWT_SECRET}" -ge 32 ]; then ok "JWT_SECRET length (${#JWT_SECRET} chars)"; else bad "JWT_SECRET must be at least 32 characters"; fi
fi

if [ "${COOKIE_SECURE:-}" = "true" ]; then ok "COOKIE_SECURE=true"; else bad "COOKIE_SECURE must be true"; fi

if [ "${ALLOW_SUPER_ADMIN_BOOTSTRAP:-false}" = "true" ]; then
  warn "ALLOW_SUPER_ADMIN_BOOTSTRAP=true — acceptable only for the very first boot; set it back to false afterwards"
else
  ok "ALLOW_SUPER_ADMIN_BOOTSTRAP is disabled"
fi

if [ "${REQUIRE_2FA_FOR_SUPER_ADMIN:-false}" = "true" ]; then
  ok "REQUIRE_2FA_FOR_SUPER_ADMIN=true"
else
  warn "REQUIRE_2FA_FOR_SUPER_ADMIN is not enabled — super admin 2FA is optional. Enable it after enrolling the admin."
fi

if [ -n "${TOTP_ENCRYPTION_KEY:-}" ]; then
  if [ "${#TOTP_ENCRYPTION_KEY}" -ge 32 ]; then
    ok "TOTP_ENCRYPTION_KEY length (${#TOTP_ENCRYPTION_KEY} chars)"
  else
    warn "TOTP_ENCRYPTION_KEY is shorter than 32 characters; use a stronger value"
  fi
else
  warn "TOTP_ENCRYPTION_KEY not set — TOTP secrets derive their key from JWT_SECRET"
fi

if [ -z "${ALLOW_MEMORY_RATE_LIMIT:-}" ]; then
  ok "Shared Redis rate-limit store enforced"
else
  warn "ALLOW_MEMORY_RATE_LIMIT=${ALLOW_MEMORY_RATE_LIMIT} — per-process rate limits; single instance only"
fi

# ------------------------------------------------------------------- Email
echo ""
echo "[2/8] Email delivery"

if [ -n "${RESEND_API_KEY:-}" ]; then
  ok "Resend provider configured"
elif [ -n "${SMTP_HOST:-}" ] && [ -n "${SMTP_USER:-}" ]; then
  ok "SMTP provider configured ($SMTP_HOST)"
elif [ "${PREFLIGHT_ALLOW_NO_EMAIL:-false}" = "true" ]; then
  warn "No email provider configured and PREFLIGHT_ALLOW_NO_EMAIL=true — verification and password-reset emails will NOT be delivered until a provider is added."
else
  bad "No email provider configured (RESEND_API_KEY or SMTP_HOST/SMTP_USER). Verification and password-reset emails will fail. Set PREFLIGHT_ALLOW_NO_EMAIL=true to deploy anyway (not recommended)."
fi

# --------------------------------------------------------------- Database
echo ""
echo "[3/8] Database & migrations"

DB_OK=0
if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' 2>/dev/null | grep -q '^riwaq-postgres$'; then
  if docker exec riwaq-postgres pg_isready -U "${POSTGRES_USER:-riwaq_admin}" -d "${POSTGRES_DB:-riwaq}" >/dev/null 2>&1; then
    ok "PostgreSQL container is accepting connections"
    DB_OK=1
  else
    bad "PostgreSQL container is not accepting connections"
  fi
elif command -v psql >/dev/null 2>&1 && [ -n "${DATABASE_URL:-}" ]; then
  # psql does not understand Prisma's ?schema= query parameter.
  PSQL_URL="${DATABASE_URL%%\?*}"
  if psql "$PSQL_URL" -c 'SELECT 1' >/dev/null 2>&1; then
    ok "Database is reachable via psql"
    DB_OK=1
  else
    bad "Database is not reachable (DATABASE_URL)"
  fi
else
  warn "Cannot reach the database from this host (no psql / no container). Verify from the app container."
fi

if [ "$DB_OK" = "1" ]; then
  if [ "${PREFLIGHT_SKIP_MIGRATIONS:-false}" = "true" ]; then
    warn "Migration check skipped (PREFLIGHT_SKIP_MIGRATIONS=true — the container entrypoint applies them on boot)"
  elif command -v npx >/dev/null 2>&1 && [ -d packages/database ]; then
    MIGRATE_OUTPUT=$(cd packages/database && DATABASE_URL="${DATABASE_URL:-}" npx prisma migrate status 2>&1)
    if echo "$MIGRATE_OUTPUT" | grep -qi "up to date"; then
      ok "All Prisma migrations are applied"
    else
      bad "Pending or failed migrations — run: npm run migrate:deploy -w @riwaq/database"
      echo "$MIGRATE_OUTPUT" | tail -5 | sed 's/^/         /'
    fi
  fi
else
  warn "Skipped migration status check (database unreachable)"
fi

# ------------------------------------------------------------------- Redis
echo ""
echo "[4/8] Redis"

if command -v redis-cli >/dev/null 2>&1 && [ -n "${REDIS_URL:-}" ]; then
  if [ "$(redis-cli -u "$REDIS_URL" ping 2>/dev/null)" = "PONG" ]; then
    ok "Redis responded to PING"
  else
    bad "Redis did not respond to PING ($REDIS_URL)"
  fi
elif command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' 2>/dev/null | grep -q '^riwaq-redis$'; then
  if docker exec riwaq-redis redis-cli ping 2>/dev/null | grep -q PONG; then ok "Redis container responded to PING"; else bad "Redis container did not respond"; fi
else
  bad "Cannot verify Redis (no redis-cli and no riwaq-redis container)"
fi

# ------------------------------------------------------------------- Docker
echo ""
echo "[5/8] Container runtime"

if [ "${SKIP_DOCKER_CHECK:-false}" = "true" ]; then
  warn "SKIP_DOCKER_CHECK=true — container runtime checks skipped (only for non-server environments)"
elif command -v docker >/dev/null 2>&1; then
  ok "Docker is installed"
  if docker info >/dev/null 2>&1; then ok "Docker daemon is running"; else bad "Docker daemon is not running"; fi
  if docker compose version >/dev/null 2>&1; then ok "Docker Compose is available"; else bad "Docker Compose is not available"; fi
else
  bad "Docker is not installed"
fi

if [ -f docker-compose.yml ]; then ok "docker-compose.yml present"; else bad "docker-compose.yml not found (run from the repository root)"; fi
if [ -f .dockerignore ]; then ok ".dockerignore present (no secrets leaked into image layers)"; else warn ".dockerignore missing"; fi
if [ -f .env ] || [ -n "${DATABASE_URL:-}" ]; then ok "Deployment environment provided"; else warn ".env file not found"; fi

# ------------------------------------------------------------------- TLS
echo ""
echo "[6/8] TLS / domains"

case "${ROOT_DOMAIN:-}" in
  localhost*|*.nip.io|127.0.0.1)
    warn "ROOT_DOMAIN=$ROOT_DOMAIN — self-signed/nip.io setup, not a public TLS deployment"
    ;;
  *)
    WILDCARD_CERT="/etc/letsencrypt/live/${ROOT_DOMAIN}/fullchain.pem"
    if [ -f "$WILDCARD_CERT" ]; then
      ok "TLS certificate found at $WILDCARD_CERT"
      if openssl x509 -in "$WILDCARD_CERT" -noout -text 2>/dev/null | grep -q "DNS:\*\.${ROOT_DOMAIN}"; then
        ok "Certificate covers *.${ROOT_DOMAIN} (tenant subdomains)"
      else
        bad "Certificate does NOT cover *.${ROOT_DOMAIN} — tenant subdomains will fail TLS. Use DNS-01 wildcard (set CLOUDFLARE_API_TOKEN)."
      fi
    else
      warn "No Let's Encrypt certificate found for $ROOT_DOMAIN (self-signed fallback will be used)"
    fi
    ;;
esac

# --------------------------------------------------------------- Backups
echo ""
echo "[7/8] Backups & disk"

BACKUP_DIR="${BACKUP_DIR:-/opt/riwaq/backups}"
if [ -d "$BACKUP_DIR" ]; then
  ok "Backup directory exists: $BACKUP_DIR"
  LATEST_BACKUP=$(find "$BACKUP_DIR" -maxdepth 1 -name 'riwaq_*.dump' -printf '%T@ %p\n' 2>/dev/null | sort -nr | head -1 | cut -d' ' -f2-)
  if [ -n "$LATEST_BACKUP" ]; then
    AGE_HOURS=$(( ( $(date +%s) - $(stat -c %Y "$LATEST_BACKUP") ) / 3600 ))
    if [ "$AGE_HOURS" -le 48 ]; then ok "Latest backup is ${AGE_HOURS}h old"; else warn "Latest backup is ${AGE_HOURS}h old — check the cron job"; fi
  else
    warn "No .dump backup found in $BACKUP_DIR yet"
  fi
else
  warn "Backup directory $BACKUP_DIR does not exist (run backup.sh once)"
fi

if command -v df >/dev/null 2>&1; then
  FREE_GB=$(df -BG --output=avail / 2>/dev/null | tail -1 | tr -dc '0-9')
  if [ -n "$FREE_GB" ] && [ "$FREE_GB" -ge 5 ]; then ok "Disk space: ${FREE_GB}GB free"; else warn "Low disk space: ${FREE_GB:-unknown}GB free"; fi
fi

# ------------------------------------------------------------ App health
echo ""
echo "[8/8] Application health"

HEALTH_URL="${HEALTH_URL:-}"
if [ -n "$HEALTH_URL" ]; then
  HEALTH_BODY=$(curl -sk --max-time 5 "$HEALTH_URL" 2>/dev/null || true)
  if echo "$HEALTH_BODY" | grep -q '"status":"healthy"'; then
    ok "Health endpoint reports healthy"
  elif echo "$HEALTH_BODY" | grep -q '"status":"degraded"'; then
    warn "Health endpoint reports degraded (Redis down?)"
  else
    warn "Health endpoint unreachable or unhealthy ($HEALTH_URL)"
  fi
else
  echo "  [INFO] Set HEALTH_URL=https://api.\$ROOT_DOMAIN/health to include a live health check"
fi

# ------------------------------------------------------------------ Summary
echo ""
echo "=============================================="
echo " PASS: $PASS   WARN: $WARN   FAIL: $FAIL"
echo "=============================================="
if [ "$FAIL" -gt 0 ]; then
  echo " NOT READY — resolve the [FAIL] items above."
  exit 1
fi
echo " READY — no blocking issues found."
exit 0
