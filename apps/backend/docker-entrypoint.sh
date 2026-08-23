#!/bin/sh
set -e

# Apply database schema updates from the repository root before starting.
cd /app
npx prisma db push --schema packages/database/prisma/schema.prisma --skip-generate || npx prisma migrate deploy --schema packages/database/prisma/schema.prisma

cd /app/apps/backend
exec tsx src/index.ts
