# Production Upgrade — Agent Brief

هذا الملف موجّه لوكيل ذكاء اصطناعي لديه صلاحية shell على سيرفر الإنتاج.
انسخ الرسالة التالية إلى الوكيل:

```
cd /opt/riwaq && git pull && cat docs/PRODUCTION_UPGRADE_AGENT.md
ثم نفّذ ما في الملف حرفياً. أي أمر غير مذكور = توقف واسأل المالك.
```

---

## للفهم (بدون تنفيذ)
المنصة تعمل حالياً بكود قديم وعلى قاعدة بيانات فيها بيانات حقيقية. الترقية تضيف
migrations جديدة. إذا كانت قاعدة البيانات أُنشئت بـ `prisma db push` (بدون سجل
migrations) فلازم تشغيل `scripts/baseline-legacy-db.sh` قبل النشر، وإلا سيفشل
الباك إند في الإقلاع. رتّب الخطوات كما هي.

## قواعد صارمة للوكيل
1. لا تنفّذ أي خطوة نشر قبل إنشاء نسخة احتياطية والتحقق منها.
2. لا تطبع محتوى `.env` أو أي أسرار في المخرجات أو السجلات.
3. توقف واطلب قرار المالك عند: فشل النسخة الاحتياطية أو تحققها، ظهور صفوف في
   فحوصات التكامل، فشل preflight، فشل baseline بسبب غير مذكور، أو فشل `/health`.
4. ممنوع: `git push`، `git reset`، `git clean`، `docker system prune`، أو حذف أي بيانات.
5. لا تعدّل `.env` بقيم من عندك؛ اطلب القيم من المالك.

## الخطوة 0 — نسخة احتياطية (إلزامية)
```bash
cd /opt/riwaq
cp .env ".env.bak.$(date +%F_%H%M)"
bash backup.sh

# ملاحظة مهمة: ملفات النسخ القديمة بصيغة .sql.gz هي في الحقيقة pg_dump بصيغة
# custom بتسمية قديمة خاطئة. لا تستخدم gunzip عليها أبداً.
LATEST=$(ls -t /opt/riwaq/backups/riwaq_*.dump /opt/riwaq/backups/riwaq_*.sql.gz 2>/dev/null | head -1)
echo "$LATEST"
docker run --rm -v /opt/riwaq/backups:/b postgres:15-alpine \
  pg_restore --list "/b/$(basename "$LATEST")" >/dev/null && echo BACKUP_VERIFIED
```
لا يظهر `BACKUP_VERIFIED` → توقف فوراً وأبلغ المالك.

## الخطوة 1 — فحص تاريخ الـ migrations
```bash
docker exec riwaq-postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT migration_name, finished_at FROM _prisma_migrations ORDER BY started_at;"' 2>/dev/null \
  && echo HAS_MIGRATION_HISTORY || echo NO_MIGRATION_HISTORY
```

## الخطوة 2 — فحص سلامة البيانات (أي صف → توقف وأبلغ المالك)
```bash
docker exec riwaq-postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT \"tenantId\",\"paymobOrderId\",count(*) FROM \"PaymentReceipt\" WHERE \"paymobOrderId\" IS NOT NULL GROUP BY 1,2 HAVING count(*)>1;"'
docker exec riwaq-postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT \"tenantId\",\"paymobTransactionId\",count(*) FROM \"PaymentReceipt\" WHERE \"paymobTransactionId\" IS NOT NULL GROUP BY 1,2 HAVING count(*)>1;"'
docker exec riwaq-postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT count(*) FROM \"SubscriptionPayment\" p LEFT JOIN \"Tenant\" t ON t.id=p.\"tenantId\" WHERE t.id IS NULL;"'
```

## الخطوة 3 — متطلبات `.env` الجديدة (تحقق فقط)
- `JWT_SECRET` بطول 32 حرفاً على الأقل
- `COOKIE_SECURE=true`
- `REDIS_URL` موجود
- `CORS_ORIGIN` و `ROOT_DOMAIN` موجودان
- مزوّد بريد (`RESEND_API_KEY` أو `SMTP_HOST`+`SMTP_USER`)
- `ALLOW_SUPER_ADMIN_BOOTSTRAP=false`
- إذا قرر المالك الإطلاق بدون بريد: أضف `PREFLIGHT_ALLOW_NO_EMAIL=true` إلى `.env`

## الخطوة 4 — سحب الكود وإيقاف الباك إند
```bash
cd /opt/riwaq
git pull
git log --oneline -1
docker compose stop riwaq-backend
```

## الخطوة 5 — Baseline (فقط إذا كانت الخطوة 1 قالت NO_MIGRATION_HISTORY)
```bash
docker compose build riwaq-backend
bash scripts/baseline-legacy-db.sh -y
```
المتوقع في النهاية: `All migrations are applied — database is up to date.`
أي `ERROR` آخر → توقف وأبلغ المالك بالمخرجات كاملة.

## الخطوة 6 — النشر
```bash
bash deploy.sh
```
يستغرق عدة دقائق ولا يجوز مقاطعته. `deploy.sh` يشغّل preflight ويتوقف تلقائياً عند الفشل.

## الخطوة 7 — التحقق النهائي والتقرير
```bash
docker exec riwaq-postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT COUNT(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL;"'
docker compose ps
docker compose logs riwaq-backend --tail=30
curl -sk "https://api.<ROOT_DOMAIN>/health"
```
المتوقع من `/health`: `"status":"healthy"` و`"database":"up"` و`"redis":"up"`.
ثم اختبر من المتصفح: دخول السوبر أدمن، ودخول معلّم.

## التراجع (فقط بعد إبلاغ المالك)
```bash
cd /opt/riwaq
git checkout <الـ commit السابق الذي يحدده المالك>
docker compose down
docker compose up -d --build
# وإن لزم استرجاع البيانات:
bash scripts/restore.sh "<ملف النسخة الاحتياطية من الخطوة 0>"
```

## تقرير الوكيل النهائي يجب أن يحتوي
- commit المشغّل (`git log --oneline -1`) واسم ملف النسخة الاحتياطية ونتيجة تحققها
- نتيجة فحص الـ migrations (تاريخ موجود أم لا) وهل تم baseline وكم migration
- نتيجة preflight (READY / NOT READY) ونتيجة `/health`
- أي STOP واجهته وما الذي طلبه من المالك
