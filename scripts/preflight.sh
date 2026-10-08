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
. "$(dirname "${BASH_SOURCE[0]}")/compose-container.sh"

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
  if node -e 'const [major,minor]=process.versions.node.split(".").map(Number); process.exit((major===20&&minor>=19)||(major===22&&minor>=12)||(major===23&&minor>=2)||major>23 ? 0 : 1)' 2>/dev/null; then
    ok "Node.js $(node -v)"
  else
    bad "Node.js supported by Sentry v11 required (20.19+, 22.12+, or 23.2+; found $(node -v 2>/dev/null))"
  fi
else
  bad "Node.js is not installed"
fi

require_env() {
  local name="$1"
  if [ -n "${!name:-}" ]; then ok "$name is set"; else bad "$name is missing"; fi
}

if [ -z "${CORS_ORIGIN:-}" ] && [ -n "${ROOT_DOMAIN:-}" ]; then
  export CORS_ORIGIN="https://${ROOT_DOMAIN},https://api.${ROOT_DOMAIN}"
fi

if [ "${NODE_ENV:-}" = "production" ]; then ok "NODE_ENV=production"; else bad "NODE_ENV must be 'production' (found '${NODE_ENV:-unset}')"; fi
require_env DATABASE_URL
require_env JWT_SECRET
require_env REDIS_URL
require_env CORS_ORIGIN
require_env ROOT_DOMAIN

if [ -n "${JWT_SECRET:-}" ]; then
  if [ "${#JWT_SECRET}" -ge 32 ]; then ok "JWT_SECRET length (${#JWT_SECRET} chars)"; else bad "JWT_SECRET must be at least 32 characters"; fi
fi

if [ -n "${SSR_PROXY_SECRET:-}" ]; then
  if [ "$(LC_ALL=C printf '%s' "$SSR_PROXY_SECRET" | wc -c)" -ge 32 ]; then ok "SSR_PROXY_SECRET meets minimum length"; else bad "SSR_PROXY_SECRET must be at least 32 bytes"; fi
  if [ "$SSR_PROXY_SECRET" = "${JWT_SECRET:-}" ]; then bad "SSR_PROXY_SECRET must be dedicated, not JWT_SECRET"; fi
else
  warn "SSR_PROXY_SECRET is absent; public SSR uses the normal IP budget"
fi

if [ "${COOKIE_SECURE:-}" = "true" ]; then ok "COOKIE_SECURE=true"; else bad "COOKIE_SECURE must be true"; fi

if [ "${ALLOW_SUPER_ADMIN_BOOTSTRAP:-false}" = "true" ]; then
  warn "ALLOW_SUPER_ADMIN_BOOTSTRAP=true — acceptable only for the very first boot; set it back to false afterwards"
else
  ok "ALLOW_SUPER_ADMIN_BOOTSTRAP is disabled"
fi

if [ "${REQUIRE_2FA_FOR_SUPER_ADMIN:-false}" = "true" ]; then
  ok "REQUIRE_2FA_FOR_SUPER_ADMIN=true (email login code enforced for Super Admin)"
elif [ -n "${ADMIN_SECURITY_PIN:-}" ] && [ "${#ADMIN_SECURITY_PIN}" -ge 6 ]; then
  ok "ADMIN_SECURITY_PIN configured (${#ADMIN_SECURITY_PIN} digits fallback second factor)"
else
  bad "Super Admin secondary security NOT configured: REQUIRE_2FA_FOR_SUPER_ADMIN is false and ADMIN_SECURITY_PIN is missing or shorter than 6 characters. Production readiness requires either 2FA or a configured PIN."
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
POSTGRES_CONTAINER_ID=$(compose_container postgres-db)
POSTGRES_LOOKUP_STATUS=$?
BACKEND_CONTAINER_ID=$(compose_container riwaq-backend)
BACKEND_LOOKUP_STATUS=$?
if [ "${PREFLIGHT_CHECK_RUNTIME_SSR:-false}" = "true" ] && [ -n "${SSR_PROXY_SECRET:-}" ]; then
  FRONTEND_CONTAINER_ID=$(compose_container riwaq-frontend)
  if [ -n "$BACKEND_CONTAINER_ID" ] && [ -n "$FRONTEND_CONTAINER_ID" ]; then
    # Compare fingerprints so runtime secrets never appear in command output.
    EXPECTED_SSR_HASH=$(printf '%s' "$SSR_PROXY_SECRET" | sha256sum | cut -d' ' -f1)
    SSR_RUNTIME_OK=true
    for SSR_CONTAINER_ID in "$BACKEND_CONTAINER_ID" "$FRONTEND_CONTAINER_ID"; do
      ACTUAL_SSR_HASH=$(docker exec "$SSR_CONTAINER_ID" node -e 'process.stdout.write(require("node:crypto").createHash("sha256").update(process.env.SSR_PROXY_SECRET || "").digest("hex"))' 2>/dev/null) || SSR_RUNTIME_OK=false
      if [ "$ACTUAL_SSR_HASH" != "$EXPECTED_SSR_HASH" ]; then SSR_RUNTIME_OK=false; fi
    done
    if [ "$SSR_RUNTIME_OK" = true ]; then ok "Frontend/backend runtime SSR secret matches deployment configuration"; else bad "Frontend/backend SSR secret mismatch"; fi
  else
    bad "Frontend/backend containers required to verify runtime SSR identity"
  fi
fi
if [ "$POSTGRES_LOOKUP_STATUS" -eq 2 ] || [ "$BACKEND_LOOKUP_STATUS" -eq 2 ]; then
  bad "Compose container lookup failed; fix the deployment project before checking migrations"
fi
if [ -n "$POSTGRES_CONTAINER_ID" ]; then
  if docker exec "$POSTGRES_CONTAINER_ID" pg_isready -U "${POSTGRES_USER:-riwaq_admin}" -d "${POSTGRES_DB:-riwaq}" >/dev/null 2>&1; then
    ok "PostgreSQL container is accepting connections"
    DB_OK=1
  else
    bad "PostgreSQL container is not accepting connections"
  fi
elif [ -n "$BACKEND_CONTAINER_ID" ]; then
  # External/private databases may be reachable only from the backend network.
  if docker exec "$BACKEND_CONTAINER_ID" node -e 'const {PrismaClient}=require("@prisma/client"); const client=new PrismaClient(); client.$queryRaw`SELECT 1`.then(()=>client.$disconnect()).catch(error=>{console.error(error.message);process.exit(1)})' >/dev/null 2>&1; then
    ok "Database is reachable from the backend container"
    DB_OK=1
  else
    bad "Database is not reachable from the backend container"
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
  else
    if [ -n "$BACKEND_CONTAINER_ID" ]; then
      MIGRATE_OUTPUT=$(docker exec "$BACKEND_CONTAINER_ID" node /app/scripts/prisma-status.cjs 2>&1)
    else
      MIGRATE_OUTPUT=$(node "$(dirname "${BASH_SOURCE[0]}")/prisma-status.cjs" 2>&1)
    fi
    MIGRATE_STATUS=$?
    if [ "$MIGRATE_STATUS" -eq 0 ]; then
      ok "All Prisma migrations are applied (exact release CLI)"
    else
      bad "Migration status failed (exit $MIGRATE_STATUS) — inspect diagnostic; apply pending migrations with npm run migrate:deploy -w @riwaq/database"
      printf '%s\n' "$MIGRATE_OUTPUT" | sed 's/^/         /'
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
    bad "Redis did not respond to PING (configured REDIS_URL)"
  fi
elif REDIS_CONTAINER_ID=$(compose_container riwaq-redis); then
  REDIS_AUTH_FLAG=()
  if [ -n "${REDIS_PASSWORD:-}" ]; then
    REDIS_AUTH_FLAG=(-a "$REDIS_PASSWORD")
  fi
  if docker exec "$REDIS_CONTAINER_ID" redis-cli "${REDIS_AUTH_FLAG[@]}" ping 2>/dev/null | grep -q PONG; then
    ok "Redis container responded to PING"
  else
    bad "Redis container did not respond"
  fi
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

if [ -z "${ROOT_DOMAIN:-}" ]; then
  warn "ROOT_DOMAIN is not set — skipping TLS certificate lookup."
else
  case "$ROOT_DOMAIN" in
    localhost*|*.nip.io|127.0.0.1)
      warn "ROOT_DOMAIN=$ROOT_DOMAIN — self-signed/nip.io setup, not a public TLS deployment"
      ;;
    *)
      WILDCARD_CERT="${WILDCARD_CERT:-/etc/letsencrypt/live/${ROOT_DOMAIN}/fullchain.pem}"
      if [ -f "$WILDCARD_CERT" ]; then
        # 1. Check certificate expiration
        END_DATE=$(openssl x509 -in "$WILDCARD_CERT" -noout -enddate 2>/dev/null | cut -d= -f2 || true)
        if ! openssl x509 -in "$WILDCARD_CERT" -noout -checkend 0 >/dev/null 2>&1; then
          bad "TLS certificate at $WILDCARD_CERT has EXPIRED on $END_DATE."
        elif ! openssl x509 -in "$WILDCARD_CERT" -noout -checkend 1209600 >/dev/null 2>&1; then
          warn "TLS certificate at $WILDCARD_CERT expires soon (within 14 days, on $END_DATE). Needs renewal via certbot renew."
        else
          ok "TLS certificate is valid until $END_DATE"
        fi

        # 2. Check if the certificate is self-signed (Issuer Hash == Subject Hash)
        ISSUER_HASH=$(openssl x509 -in "$WILDCARD_CERT" -noout -issuer_hash 2>/dev/null || true)
        SUBJECT_HASH=$(openssl x509 -in "$WILDCARD_CERT" -noout -subject_hash 2>/dev/null || true)
        if [ -n "$ISSUER_HASH" ] && [ "$ISSUER_HASH" = "$SUBJECT_HASH" ]; then
          bad "TLS certificate at $WILDCARD_CERT is self-signed. Self-signed certificates are prohibited for production domain '$ROOT_DOMAIN'."
        else
          ok "TLS certificate found at $WILDCARD_CERT"

          CA_OPTS=()
          if [ -n "${CA_FILE:-}" ] && [ -f "$CA_FILE" ]; then
            CA_OPTS+=(-CAfile "$CA_FILE")
          elif [ -n "${CUSTOM_CA_FILE:-}" ] && [ -f "$CUSTOM_CA_FILE" ]; then
            CA_OPTS+=(-CAfile "$CUSTOM_CA_FILE")
          elif [ -n "${SSL_CERT_FILE:-}" ] && [ -f "$SSL_CERT_FILE" ]; then
            CA_OPTS+=(-CAfile "$SSL_CERT_FILE")
          fi

          # 3. Verify trust chain against root CAs
          VERIFY_OUTPUT=$(openssl verify "${CA_OPTS[@]}" -untrusted "$WILDCARD_CERT" "$WILDCARD_CERT" 2>&1 || true)
          if echo "$VERIFY_OUTPUT" | grep -q ': OK$'; then
            ok "TLS certificate trust chain verified against trusted CAs"
          else
            bad "TLS certificate trust chain verification failed for '$ROOT_DOMAIN': $VERIFY_OUTPUT"
          fi

          # 4. Check wildcard hostname coverage via OpenSSL (RFC 6125 hostname verification)
          HOST_VERIFY_OUTPUT=$(openssl verify "${CA_OPTS[@]}" -untrusted "$WILDCARD_CERT" -verify_hostname "*.${ROOT_DOMAIN}" "$WILDCARD_CERT" 2>&1 || true)
          if echo "$HOST_VERIFY_OUTPUT" | grep -q ': OK$'; then
            ok "Certificate covers *.${ROOT_DOMAIN} (verified hostname via OpenSSL)"
          else
            bad "Certificate does NOT cover *.${ROOT_DOMAIN} — OpenSSL hostname verification failed: $HOST_VERIFY_OUTPUT"
          fi
        fi
      else
        bad "No valid production TLS certificate found for $ROOT_DOMAIN at $WILDCARD_CERT. Self-signed fallback is prohibited for production domains."
      fi
      ;;
  esac
fi

# --------------------------------------------------------------- Backups
echo ""
echo "[7/8] Backups & disk"

BACKUP_DIR="${BACKUP_DIR:-/opt/riwaq/backups}"

# Canonical restore state file resolution (unified with restore.sh)
resolve_restore_state_file() {
  if [ -n "${RESTORE_STATE_FILE:-}" ]; then
    echo "$RESTORE_STATE_FILE"
    return
  fi
  local base_dir="${BACKUP_DIR:-/opt/riwaq/backups}"
  if [ -d "$base_dir" ] && [ -w "$base_dir" ]; then
    echo "${base_dir}/.restore_state"
    return
  fi
  if mkdir -p "$base_dir" 2>/dev/null && [ -w "$base_dir" ]; then
    echo "${base_dir}/.restore_state"
    return
  fi
  local fallback_dir="/tmp/riwaq_state"
  mkdir -p "$fallback_dir" 2>/dev/null || fallback_dir="/tmp"
  echo "${fallback_dir}/.restore_state"
}
RESTORE_STATE_FILE="$(resolve_restore_state_file)"

# Check for incomplete or dirty disaster recovery restore state
if [ -f "$RESTORE_STATE_FILE" ]; then
  RESTORE_STATUS=$(grep -E '^STATUS=' "$RESTORE_STATE_FILE" 2>/dev/null | cut -d= -f2 || true)
  if [ "$RESTORE_STATUS" = "FAILED_PARTIAL_RESTORE" ] || [ "$RESTORE_STATUS" = "IN_PROGRESS" ] || grep -q 'STORAGE_DIRTY=true' "$RESTORE_STATE_FILE" 2>/dev/null; then
    bad "Incomplete / dirty disaster recovery restore detected in $RESTORE_STATE_FILE (status: $RESTORE_STATUS). Recovery required before deploying."
  fi
fi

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
    bad "Health endpoint reports degraded (Redis down?)"
  else
    bad "Health endpoint unreachable or unhealthy ($HEALTH_URL)"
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
