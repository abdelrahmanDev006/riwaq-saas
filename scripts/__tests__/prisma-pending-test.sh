#!/usr/bin/env bash
# Read-only real PostgreSQL migration-status check against the disposable test DB.
set -euo pipefail
TEST_DIR=$(mktemp -d)
trap 'rm -rf "$TEST_DIR"' EXIT
export DATABASE_URL="${TEST_DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/riwaq_test?schema=public}"
node -e 'if(new URL(process.env.DATABASE_URL).pathname!=="/riwaq_test") throw Error("Only disposable riwaq_test allowed")'
mkdir -p "$TEST_DIR/scripts" "$TEST_DIR/node_modules/prisma" "$TEST_DIR/packages/database/prisma"
cp scripts/prisma-status.cjs "$TEST_DIR/scripts/"
cp -a packages/database/prisma/. "$TEST_DIR/packages/database/prisma/"
mkdir "$TEST_DIR/packages/database/prisma/migrations/20990101000000_pending_regression"
printf 'SELECT 1;\n' > "$TEST_DIR/packages/database/prisma/migrations/20990101000000_pending_regression/migration.sql"
node - "$TEST_DIR" <<'JS'
const fs=require('node:fs');const path=require('node:path');const root=process.argv[2];
const pkg=require.resolve('prisma/package.json',{paths:[path.resolve('packages/database')]});const version=require(pkg).version;
const actualCli=path.resolve(path.dirname(pkg),require(pkg).bin.prisma);
fs.writeFileSync(path.join(root,'node_modules/prisma/package.json'),JSON.stringify({version,bin:{prisma:'cli.cjs'}}));
fs.writeFileSync(path.join(root,'node_modules/prisma/cli.cjs'),`const result=require("node:child_process").spawnSync(process.execPath,[${JSON.stringify(actualCli)},...process.argv.slice(2)],{stdio:"inherit"});process.exit(result.status ?? 1);\n`);
fs.writeFileSync(path.join(root,'package-lock.json'),JSON.stringify({packages:{'node_modules/prisma':{version}}}));
JS
PSQL_URL="${DATABASE_URL%%\?*}"
before=$(psql "$PSQL_URL" -t -A -c 'SELECT COUNT(*) FROM "_prisma_migrations";')
set +e
node "$TEST_DIR/scripts/prisma-status.cjs" > "$TEST_DIR/status.log" 2>&1
status=$?
set -e
[ "$status" -ne 0 ]
grep -q '20990101000000_pending_regression' "$TEST_DIR/status.log"
after=$(psql "$PSQL_URL" -t -A -c 'SELECT COUNT(*) FROM "_prisma_migrations";')
[ "$before" = "$after" ]
echo 'PASS: exact real Prisma CLI refuses a pending migration and leaves disposable DB migration state untouched'
