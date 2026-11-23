-- The existing application owner keeps its capabilities. Only scoped reads
-- switch to this no-login role, with transaction-local tenant identity.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE PROCEDURE public.riwaq_prepare_tenant_reader()
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'riwaq_tenant_reader') THEN
    CREATE ROLE riwaq_tenant_reader NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'riwaq_tenant_reader'
             AND (rolcanlogin OR rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication)) THEN
    RAISE EXCEPTION 'Riwaq tenant reader has unexpected privileged role attributes';
  END IF;
  EXECUTE format('GRANT riwaq_tenant_reader TO %I', current_user);
  GRANT USAGE ON SCHEMA public TO riwaq_tenant_reader;
  GRANT SELECT ON TABLE public."Tenant", public."QuizQuestion", public."QuizOption", public."User", public."Course", public."Module", public."Lesson", public."Attachment", public."LessonComment", public."LessonLike", public."LessonProgress", public."Enrollment", public."LessonEnrollment", public."ModuleEnrollment", public."PaymentReceipt", public."CourseReview", public."TenantSubscription", public."SubscriptionPayment", public."Coupon", public."Quiz", public."QuizResult", public."Notification", public."RefundRequest" TO riwaq_tenant_reader;
  REVOKE EXECUTE ON PROCEDURE public.riwaq_prepare_tenant_reader() FROM PUBLIC;
END
$$;

CALL public.riwaq_prepare_tenant_reader();

ALTER TABLE "Tenant" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "Tenant" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "id" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "QuizQuestion" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "QuizQuestion" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND EXISTS (SELECT 1 FROM "Quiz" q WHERE q."id" = "QuizQuestion"."quizId"));

ALTER TABLE "QuizOption" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "QuizOption" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND EXISTS (SELECT 1 FROM "QuizQuestion" q WHERE q."id" = "QuizOption"."questionId"));

ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "User" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "Course" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "Course" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "Module" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "Module" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "Lesson" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "Lesson" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "Attachment" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "Attachment" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "LessonComment" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "LessonComment" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "LessonLike" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "LessonLike" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "LessonProgress" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "LessonProgress" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "Enrollment" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "Enrollment" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "LessonEnrollment" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "LessonEnrollment" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "ModuleEnrollment" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "ModuleEnrollment" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "PaymentReceipt" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "PaymentReceipt" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "CourseReview" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "CourseReview" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "TenantSubscription" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "TenantSubscription" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "SubscriptionPayment" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "SubscriptionPayment" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "Coupon" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "Coupon" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "Quiz" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "Quiz" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "QuizResult" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "QuizResult" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "Notification" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

ALTER TABLE "RefundRequest" ENABLE ROW LEVEL SECURITY;
CREATE POLICY riwaq_tenant_scoped_read ON "RefundRequest" FOR SELECT
  USING (CURRENT_USER = 'riwaq_tenant_reader' AND "tenantId" = NULLIF(current_setting('riwaq.tenant_id', true), ''));

COMMIT;
