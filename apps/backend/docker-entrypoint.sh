#!/bin/sh
set -e
cd /app
if [ "${RIWAQ_MIGRATIONS_MANAGED_EXTERNALLY:-}" != true ]; then
  ./node_modules/.bin/prisma migrate deploy --schema packages/database/prisma/schema.prisma
  if [ "${RIWAQ_TENANT_READ_RLS:-}" = true ]; then
    ./node_modules/.bin/prisma db execute --schema packages/database/prisma/schema.prisma --file /app/apps/backend/prepare-tenant-reader.sql
  fi
fi
cd /app/apps/backend
exec tsx src/index.ts
