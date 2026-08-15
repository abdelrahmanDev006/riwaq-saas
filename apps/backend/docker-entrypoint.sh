#!/bin/sh
set -e

# Apply pending database migrations from the repository root before starting.
cd /app
npx prisma migrate deploy --schema packages/database/prisma/schema.prisma

cd /app/apps/backend
if [ -f "dist/index.js" ]; then
  exec node dist/index.js
else
  exec tsx src/index.ts
fi
