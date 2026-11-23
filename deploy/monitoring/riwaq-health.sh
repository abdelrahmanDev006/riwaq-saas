#!/usr/bin/env bash
set -euo pipefail
failed=0
report() {
  printf 'Riwaq monitoring: %s\n' "$1" >&2
  failed=1
}

if ! curl -fsS --max-time 8 https://api.riwaq-academy.org/health |
    jq -e '.status == "healthy" and .services.database == "up" and .services.redis == "up"' >/dev/null; then
  report "API or required service is unhealthy"
fi

for url in https://riwaq-academy.org/ https://admin.riwaq-academy.org/admin; do
  if ! curl -fsS --max-time 8 -o /dev/null "$url"; then
    report "Page did not respond successfully at $url"
  fi
done

if ! timeout 8 openssl s_client -connect 127.0.0.1:443 -servername riwaq-academy.org </dev/null 2>/dev/null |
    openssl x509 -checkend 1209600 -noout >/dev/null; then
  report "Origin certificate expires within 14 days or could not be checked"
fi

if ! find /opt/riwaq/backups -maxdepth 1 -type f -name 'riwaq_*.dump.complete' -mmin -1800 -print -quit |
    grep -q .; then
  report "Scheduled database backup is missing or more than 30 hours old"
fi

if ((failed == 0)); then printf 'Riwaq monitoring: API, pages, origin certificate and backup are healthy\n'; fi
exit "$failed"
