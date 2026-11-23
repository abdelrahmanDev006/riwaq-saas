#!/bin/bash
set -eo pipefail

# ============================================================================
# Riwaq Production Deploy Script for Single VPS
# ============================================================================
# Usage:
#   1. Copy the project to the server, e.g.:
#      scp -r /path/to/riwaq root@<SERVER_IP>:/opt/
#   2. On the server run:
#      bash /opt/riwaq/deploy.sh
#
# IMPORTANT:
#   - This script must run as root or a user with passwordless sudo.
#   - If you own a domain, set DOMAIN below or in .env BEFORE running.
#   - Without a domain the script will use a self-signed certificate and
#     tenants will use <tenant>.<SERVER_IP>.nip.io addresses.
# ============================================================================

# ---------------------------- CONFIGURATION ---------------------------------
if [ -f .env ]; then
  set -a
  source <(grep -E '^[A-Za-z_][A-Za-z0-9_]*=' .env | sed 's/\r$//') 2>/dev/null || true
  set +a
fi

SERVER_IP="${SERVER_IP:-$(curl -s --max-time 3 https://ifconfig.me 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}' || echo "127.0.0.1")}"
DOMAIN="${DOMAIN:-riwaq-academy.org}"       # Production domain
LETSENCRYPT_EMAIL="${LETSENCRYPT_EMAIL:-admin@riwaq-academy.org}"
APP_DIR="${APP_DIR:-/opt/riwaq}"
# ----------------------------------------------------------------------------

if [ "$EUID" -ne 0 ]; then
  echo "Please run as root or with sudo."
  exit 1
fi

if [ ! -d "$APP_DIR" ]; then
  echo "Project directory not found: $APP_DIR"
  echo "Copy the project to $APP_DIR first, for example:"
  echo "  scp -r ./riwaq root@$SERVER_IP:$APP_DIR"
  exit 1
fi

cd "$APP_DIR"

# Determine the public domain / root domain
if [ -n "$DOMAIN" ]; then
  ROOT_DOMAIN="$DOMAIN"
  API_DOMAIN="api.$DOMAIN"
  USE_LETSENCRYPT=true
else
  ROOT_DOMAIN="$SERVER_IP.nip.io"
  API_DOMAIN="api.$SERVER_IP.nip.io"
  USE_LETSENCRYPT=false
fi

echo "=============================================="
echo " Riwaq Production Deploy"
echo " SERVER_IP:   $SERVER_IP"
echo " ROOT_DOMAIN: $ROOT_DOMAIN"
echo " API_DOMAIN:  $API_DOMAIN"
echo " APP_DIR:     $APP_DIR"
echo "=============================================="

# ---------------------------- SECRET GENERATION -----------------------------
if [ -f "$APP_DIR/.deployment-credentials" ]; then
  echo "Loading existing credentials from .deployment-credentials..."
  POSTGRES_USER="${POSTGRES_USER:-$(grep 'PostgreSQL User:' "$APP_DIR/.deployment-credentials" | awk '{print $3}')}"
  POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-$(grep 'PostgreSQL Password:' "$APP_DIR/.deployment-credentials" | awk '{print $3}')}"
  MINIO_ROOT_USER="${MINIO_ROOT_USER:-$(grep 'MinIO Root User:' "$APP_DIR/.deployment-credentials" | awk '{print $4}')}"
  MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD:-$(grep 'MinIO Root Password:' "$APP_DIR/.deployment-credentials" | awk '{print $4}')}"
  JWT_SECRET="${JWT_SECRET:-$(grep 'JWT Secret:' "$APP_DIR/.deployment-credentials" | awk '{print $3}')}"
  REDIS_PASSWORD="${REDIS_PASSWORD:-$(grep 'Redis Password:' "$APP_DIR/.deployment-credentials" | awk '{print $3}')}"
fi

if [ -f "$APP_DIR/.env" ]; then
  echo "Loading existing secrets from .env..."
  set -a
  source <(grep -E '^[A-Za-z_][A-Za-z0-9_]*=' "$APP_DIR/.env" | sed 's/\r$//') 2>/dev/null || true
  set +a
fi

JWT_SECRET="${JWT_SECRET:-$(openssl rand -hex 48)}"
POSTGRES_USER="${POSTGRES_USER:-riwaq_admin}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-$(openssl rand -hex 32)}"
MINIO_ROOT_USER="${MINIO_ROOT_USER:-riwaqminio}"
MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD:-$(openssl rand -hex 32)}"
REDIS_PASSWORD="${REDIS_PASSWORD:-$(openssl rand -hex 32)}"
SUPER_ADMIN_EMAIL="${SUPER_ADMIN_EMAIL:-admin@$ROOT_DOMAIN}"
SUPER_ADMIN_PASSWORD="${SUPER_ADMIN_PASSWORD:-$(openssl rand -base64 24)}"
AWS_S3_BUCKET="riwaq-storage-bucket"
AWS_REGION="us-east-1"
AWS_FORCE_PATH_STYLE="true"

# Database URL used inside Docker network
DATABASE_URL="postgres://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres-db:5432/riwaq?schema=public"
REDIS_URL="redis://:${REDIS_PASSWORD}@riwaq-redis:6379"

# Public S3 endpoint — points to API domain so AWS SigV4 canonical URI matches Nginx route
AWS_ENDPOINT="https://${API_DOMAIN}"
NEXT_PUBLIC_STORAGE_BASE_URL="https://${API_DOMAIN}/${AWS_S3_BUCKET}"

# Backend/frontend public URLs
NEXT_PUBLIC_API_URL="https://${API_DOMAIN}/api/v1"
NEXT_PUBLIC_ROOT_DOMAIN="$ROOT_DOMAIN"

# ---------------------------- INSTALL DEPENDENCIES ----------------------------
echo "[1/8] Installing dependencies..."
apt-get update
apt-get install -y \
  curl \
  git \
  openssl \
  nginx \
  certbot \
  python3-certbot-nginx \
  python3-certbot-dns-cloudflare \
  ufw

# Docker
if ! command -v docker &> /dev/null; then
  echo "Installing Docker..."
  curl -fsSL https://get.docker.com | sh
  systemctl enable docker
  systemctl start docker
fi

if ! docker compose version &> /dev/null; then
  echo "Installing Docker Compose plugin..."
  apt-get install -y docker-compose-plugin
fi

# ---------------------------- WRITE .env --------------------------------------
echo "[2/8] Writing production .env..."

# Bootstrap creates the platform super admin on first deploy. Leave it off by
# default; enable explicitly with ALLOW_SUPER_ADMIN_BOOTSTRAP=true for the
# initial provisioning run, then redeploy with it off.
if [ "${ALLOW_SUPER_ADMIN_BOOTSTRAP:-false}" = "true" ]; then
  echo "WARNING: ALLOW_SUPER_ADMIN_BOOTSTRAP=true — super admin bootstrap is OPEN. Disable it after first login."
fi
ALLOW_SUPER_ADMIN_BOOTSTRAP=${ALLOW_SUPER_ADMIN_BOOTSTRAP:-false}

cat > "$APP_DIR/.env" <<EOF
NODE_ENV=production
PORT=4000

POSTGRES_USER=$POSTGRES_USER
POSTGRES_PASSWORD=$POSTGRES_PASSWORD
DATABASE_URL=$DATABASE_URL

JWT_SECRET=$JWT_SECRET
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
REFRESH_TOKEN_COOKIE_MAX_AGE_MS=604800000

REDIS_PASSWORD=$REDIS_PASSWORD
REDIS_URL=$REDIS_URL

ROOT_DOMAIN=$ROOT_DOMAIN
COOKIE_SECURE=true
COOKIE_SAME_SITE=lax
# NOTE: COOKIE_DOMAIN intentionally left unset. Host-only cookies keep each
# tenant's sessions isolated (secure default). The API host receives cookies
# from every tenant subdomain automatically.

# Email delivery
RESEND_API_KEY="${RESEND_API_KEY:-}"
RESEND_FROM_EMAIL="${RESEND_FROM_EMAIL:-}"
# ...or SMTP:
SMTP_HOST="${SMTP_HOST:-}"
SMTP_PORT="${SMTP_PORT:-587}"
SMTP_SECURE="${SMTP_SECURE:-false}"
SMTP_USER="${SMTP_USER:-}"
SMTP_PASS="${SMTP_PASS:-}"
SMTP_FROM="${SMTP_FROM:-}"

GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID:-}"
GOOGLE_CLIENT_SECRET="${GOOGLE_CLIENT_SECRET:-}"
NEXT_PUBLIC_GOOGLE_CLIENT_ID="${NEXT_PUBLIC_GOOGLE_CLIENT_ID:-${GOOGLE_CLIENT_ID:-}}"
GOOGLE_REDIRECT_URI="https://${API_DOMAIN}/api/v1/auth/google/callback"
ALLOW_EXTERNAL_VIDEO_URLS="${ALLOW_EXTERNAL_VIDEO_URLS:-true}"
REQUIRE_EMAIL_VERIFICATION="${REQUIRE_EMAIL_VERIFICATION:-false}"
REQUIRE_2FA_FOR_SUPER_ADMIN="${REQUIRE_2FA_FOR_SUPER_ADMIN:-false}"
ADMIN_SECURITY_PIN="${ADMIN_SECURITY_PIN:-}"

ALLOW_SUPER_ADMIN_BOOTSTRAP=${ALLOW_SUPER_ADMIN_BOOTSTRAP}
SUPER_ADMIN_EMAIL=$SUPER_ADMIN_EMAIL
SUPER_ADMIN_PASSWORD=$SUPER_ADMIN_PASSWORD
SUPER_ADMIN_FIRST_NAME=Platform
SUPER_ADMIN_LAST_NAME=Admin

AWS_REGION=$AWS_REGION
AWS_ACCESS_KEY_ID=$MINIO_ROOT_USER
AWS_SECRET_ACCESS_KEY=$MINIO_ROOT_PASSWORD
AWS_ENDPOINT=$AWS_ENDPOINT
AWS_S3_BUCKET=$AWS_S3_BUCKET
AWS_FORCE_PATH_STYLE=$AWS_FORCE_PATH_STYLE

MINIO_ROOT_USER=$MINIO_ROOT_USER
MINIO_ROOT_PASSWORD=$MINIO_ROOT_PASSWORD

NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
NEXT_PUBLIC_ROOT_DOMAIN=$NEXT_PUBLIC_ROOT_DOMAIN
NEXT_PUBLIC_STORAGE_BASE_URL=$NEXT_PUBLIC_STORAGE_BASE_URL
NEXT_PUBLIC_GOOGLE_CLIENT_ID="${NEXT_PUBLIC_GOOGLE_CLIENT_ID:-${GOOGLE_CLIENT_ID:-}}"
EOF

chmod 600 "$APP_DIR/.env"

# Source the newly written .env so all variables are immediately exported in this shell
set -a
# shellcheck disable=SC1090
source <(grep -E '^[A-Za-z_][A-Za-z0-9_]*=' "$APP_DIR/.env" | sed 's/\r$//')
set +a

# ---------------------------- SSL CERTIFICATE ---------------------------------
echo "[3/8] Setting up SSL certificate..."
mkdir -p "$APP_DIR/certs"

if [ "$USE_LETSENCRYPT" = true ]; then
  # Tenant subdomains (*.ROOT_DOMAIN) require a WILDCARD certificate, which can
  # only be issued via the DNS-01 challenge. When CLOUDFLARE_API_TOKEN is set we
  # request the wildcard automatically; otherwise we fall back to HTTP-01 for
  # the root/www/api hosts only and warn that tenants will not have TLS.
  if [ -n "${CLOUDFLARE_API_TOKEN:-}" ]; then
    CF_INI="$APP_DIR/certs/cloudflare.ini"
    printf 'dns_cloudflare_api_token = %s\n' "$CLOUDFLARE_API_TOKEN" > "$CF_INI"
    chmod 600 "$CF_INI"
    echo "Requesting wildcard certificate via DNS-01 (Cloudflare)..."
    certbot certonly --dns-cloudflare --dns-cloudflare-credentials "$CF_INI" \
      --cert-name "$ROOT_DOMAIN" \
      -d "$ROOT_DOMAIN" -d "*.$ROOT_DOMAIN" \
      --agree-tos -m "$LETSENCRYPT_EMAIL" -n || {
      case "$ROOT_DOMAIN" in
        localhost*|*.nip.io|127.0.0.1)
          echo "Wildcard certificate request failed. Falling back to self-signed for local/nip.io domain."
          USE_LETSENCRYPT=false
          ;;
        *)
          echo "ERROR: Wildcard TLS certificate acquisition failed for production domain '$ROOT_DOMAIN'." >&2
          echo "       Self-signed fallback is strictly prohibited for production deployments." >&2
          exit 1
          ;;
      esac
    }
  else
    echo "CLOUDFLARE_API_TOKEN not set — requesting HTTP-01 certificate for $ROOT_DOMAIN, www, and $API_DOMAIN."
    echo "WARNING: tenant subdomains (*.$ROOT_DOMAIN) will NOT have a valid certificate without a wildcard cert."
    certbot certonly --nginx --cert-name "$ROOT_DOMAIN" \
      -d "$ROOT_DOMAIN" -d "www.$ROOT_DOMAIN" -d "$API_DOMAIN" \
      --agree-tos -m "$LETSENCRYPT_EMAIL" -n || {
      case "$ROOT_DOMAIN" in
        localhost*|*.nip.io|127.0.0.1)
          echo "Let's Encrypt certificate request failed. Falling back to self-signed for local/nip.io domain."
          USE_LETSENCRYPT=false
          ;;
        *)
          echo "ERROR: Let's Encrypt certificate acquisition failed for production domain '$ROOT_DOMAIN'." >&2
          echo "       Self-signed fallback is strictly prohibited for production deployments." >&2
          exit 1
          ;;
      esac
    }
  fi
fi

if [ "$USE_LETSENCRYPT" = false ]; then
  case "$ROOT_DOMAIN" in
    localhost*|*.nip.io|127.0.0.1)
      openssl req -x509 -nodes -days 365 -newkey rsa:4096 \
        -keyout "$APP_DIR/certs/key.pem" \
        -out "$APP_DIR/certs/cert.pem" \
        -subj "/CN=$ROOT_DOMAIN" \
        -addext "subjectAltName=DNS:$ROOT_DOMAIN,DNS:*.$ROOT_DOMAIN,DNS:$API_DOMAIN,IP:$SERVER_IP"
      ;;
    *)
      echo "ERROR: Cannot use self-signed certificate for production domain '$ROOT_DOMAIN'." >&2
      echo "       Self-signed certificates trigger browser security warnings and break multi-tenant cookie isolation." >&2
      exit 1
      ;;
  esac
fi

# ---------------------------- NGINX CONFIG ------------------------------------
echo "[4/8] Writing Nginx configuration..."

if [ "$USE_LETSENCRYPT" = true ]; then
  SSL_CERT="/etc/letsencrypt/live/$ROOT_DOMAIN/fullchain.pem"
  SSL_KEY="/etc/letsencrypt/live/$ROOT_DOMAIN/privkey.pem"
else
  SSL_CERT="$APP_DIR/certs/cert.pem"
  SSL_KEY="$APP_DIR/certs/key.pem"
fi

cat > /etc/nginx/sites-available/riwaq <<EOF
# Rate limit zones
limit_req_zone \$binary_remote_addr zone=api_limit:10m rate=10r/s;
limit_req_zone \$binary_remote_addr zone=auth_limit:10m rate=1r/s;

# --- API backend upstream (keep-alive avoids a fresh TCP connection per request) ---
upstream riwaq_backend {
    server 127.0.0.1:4000;
    keepalive 32;
}

# --- API backend ---
server {
    listen 80;
    server_name $API_DOMAIN;
    return 301 https://\$host\$request_uri;
}

server {
    listen 443 ssl http2;
    server_name $API_DOMAIN;

    ssl_certificate $SSL_CERT;
    ssl_certificate_key $SSL_KEY;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    client_max_body_size 2G;
    proxy_connect_timeout 600s;
    proxy_send_timeout 600s;
    proxy_read_timeout 600s;

    location / {
        proxy_pass http://riwaq_backend;
        proxy_http_version 1.1;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header X-Forwarded-Host \$host;
        proxy_set_header Host \$host;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection \$connection_upgrade;
        proxy_cache_bypass \$http_upgrade;
    }

    # S3 bucket endpoint (MinIO natively handles all CORS headers and OPTIONS preflights cleanly)
    location /${AWS_S3_BUCKET}/ {
        proxy_pass http://127.0.0.1:9000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffering off;
        proxy_request_buffering off;
        client_max_body_size 2G;
        proxy_connect_timeout 600s;
        proxy_send_timeout 600s;
        proxy_read_timeout 600s;
    }

    location /s3/ {
        proxy_pass http://127.0.0.1:9000/;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffering off;
        proxy_request_buffering off;
        client_max_body_size 2G;
    }

    location ~ ^/api/v1/auth/(login|register|forgot-password|reset-password) {
        limit_req zone=auth_limit burst=10 nodelay;
        proxy_pass http://riwaq_backend;
        proxy_http_version 1.1;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Host \$host;
    }
}

# --- Frontend + tenant subdomains ---
server {
    listen 80;
    server_name $ROOT_DOMAIN www.$ROOT_DOMAIN *.$ROOT_DOMAIN;
    return 301 https://\$host\$request_uri;
}

server {
    listen 443 ssl http2;
    server_name $ROOT_DOMAIN www.$ROOT_DOMAIN *.$ROOT_DOMAIN;

    ssl_certificate $SSL_CERT;
    ssl_certificate_key $SSL_KEY;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    client_max_body_size 100m;
    proxy_connect_timeout 60s;
    proxy_send_timeout 60s;
    proxy_read_timeout 60s;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header X-Forwarded-Host \$host;
        proxy_set_header Host \$host;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection \$connection_upgrade;
        proxy_cache_bypass \$http_upgrade;
    }
}

map \$http_upgrade \$connection_upgrade {
    default upgrade;
    ''      close;
}
EOF

rm -f /etc/nginx/sites-enabled/default
ln -sf /etc/nginx/sites-available/riwaq /etc/nginx/sites-enabled/riwaq

# Exact host takes precedence over the frontend wildcard. Keep the admin
# domain dedicated to administration across future deployments as well.
sed -e "s|__ROOT_DOMAIN__|$ROOT_DOMAIN|g" \
    -e "s|__SSL_CERT__|$SSL_CERT|g" \
    -e "s|__SSL_KEY__|$SSL_KEY|g" \
    "$APP_DIR/scripts/nginx/admin-host.conf.template" \
    > /etc/nginx/sites-available/riwaq-admin
ln -sf /etc/nginx/sites-available/riwaq-admin /etc/nginx/sites-enabled/riwaq-admin

nginx -t
systemctl enable nginx
systemctl restart nginx

# ---------------------------- FIREWALL ----------------------------------------
echo "[5/8] Configuring firewall..."
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
# MinIO API is proxied through Nginx (/s3/) and should not be exposed directly.
ufw --force enable

# ---------------------------- DOCKER COMPOSE ----------------------------------
echo "[6/8] Preflight + Building and starting services..."

# Fail fast on configuration problems before the (expensive) image build.
if ! PREFLIGHT_SKIP_MIGRATIONS=true bash scripts/preflight.sh; then
  echo "Preflight checks failed. Fix the [FAIL] items above and re-run."
  exit 1
fi

# Build the new images while the old stack keeps serving traffic, then swap
# containers. Avoids the multi-minute full-site outage of `down` + build.
RIWAQ_RELEASE_COMMIT="${RIWAQ_RELEASE_COMMIT:-$(git rev-parse HEAD 2>/dev/null || true)}"
if [[ ! "$RIWAQ_RELEASE_COMMIT" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Set RIWAQ_RELEASE_COMMIT to the source revision before building an exported release." >&2
  exit 1
fi
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  if [ "$(git rev-parse HEAD)" != "$RIWAQ_RELEASE_COMMIT" ] || [ -n "$(git status --porcelain --untracked-files=normal -- apps packages package.json package-lock.json docker-compose.yml)" ]; then
    echo "Release revision must match a clean checkout of the application sources." >&2
    exit 1
  fi
fi
RIWAQ_RELEASE_BUILD="${RIWAQ_RELEASE_BUILD:-prod-$(date -u +%Y%m%dT%H%M%SZ)-${RIWAQ_RELEASE_COMMIT:0:7}}"
export RIWAQ_RELEASE_COMMIT RIWAQ_RELEASE_BUILD

docker compose build --no-cache
docker compose up -d --remove-orphans

# Wait for backend container to finish migrations / startup
echo "[7/8] Waiting for backend to start..."
sleep 15

BACKEND_LOGS=$(docker compose logs riwaq-backend 2>&1 || true)
if ! echo "$BACKEND_LOGS" | grep -q "Enterprise Backend securely running"; then
  echo "ERROR: Backend failed to start correctly. Check logs:" >&2
  echo "  docker compose logs riwaq-backend" >&2
  exit 1
fi

echo "Backend started successfully."

# Post-start verification: migrations must now be applied and the live health
# endpoint must report healthy. Any failure halts deployment with a clear error.
echo ""
if ! HEALTH_URL="https://$API_DOMAIN/health" bash scripts/preflight.sh; then
  echo "ERROR: Post-launch health verification failed. Deployment is NOT complete." >&2
  exit 1
fi

BOOTSTRAP_ENABLED="${ALLOW_SUPER_ADMIN_BOOTSTRAP:-false}"
echo "[8/8] Deployment finished. Super-admin bootstrap enabled: $BOOTSTRAP_ENABLED"
if [ "$BOOTSTRAP_ENABLED" != "true" ]; then
  echo "      Bootstrap is disabled (recommended). The super-admin account was created on first boot."
fi

# ---------------------------- PRINT CREDENTIALS -------------------------------
echo ""
echo "=============================================="
echo " DEPLOYMENT COMPLETE"
echo "=============================================="
echo ""
echo "Root domain:       https://$ROOT_DOMAIN"
echo "API domain:        https://$API_DOMAIN"
echo "Super admin email: $SUPER_ADMIN_EMAIL"
echo "Super admin pass:  $SUPER_ADMIN_PASSWORD"
echo "PostgreSQL User:   $POSTGRES_USER"
echo "Redis:             Configured with authentication"
echo ""
echo "IMPORTANT:"
echo "1. Save these credentials immediately. They will not be shown again."
echo "2. If you are using a self-signed certificate, browsers will warn you."
echo "3. For a real production deployment, buy a domain and re-run with DOMAIN set."
echo ""
echo "Useful commands:"
echo "  docker compose ps"
echo "  docker compose logs riwaq-backend"
echo "  docker compose logs riwaq-frontend"
echo "  docker compose logs postgres-db"
echo ""

# Save credentials to a file with restricted permissions
cat > "$APP_DIR/.deployment-credentials" <<EOF
Super Admin Email: $SUPER_ADMIN_EMAIL
Super Admin Password: $SUPER_ADMIN_PASSWORD
PostgreSQL User: $POSTGRES_USER
PostgreSQL Password: $POSTGRES_PASSWORD
MinIO Root User: $MINIO_ROOT_USER
MinIO Root Password: $MINIO_ROOT_PASSWORD
Redis Password: $REDIS_PASSWORD
JWT Secret: $JWT_SECRET
EOF

chmod 600 "$APP_DIR/.deployment-credentials"
