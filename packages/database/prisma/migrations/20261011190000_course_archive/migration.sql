ALTER TABLE "Course" ADD COLUMN "isArchived" BOOLEAN NOT NULL DEFAULT false;
-- Preserve previously unpublished purchased content without exposing drafts.
DO $$
DECLARE backfilled INTEGER;
BEGIN
UPDATE "Course" c SET "isArchived" = true WHERE c."deletedAt" IS NULL AND NOT c."isPublished" AND (
 EXISTS (SELECT 1 FROM "Enrollment" e WHERE e."courseId"=c.id AND e.status='ACTIVE') OR
 EXISTS (SELECT 1 FROM "LessonEnrollment" e JOIN "Lesson" l ON l.id=e."lessonId" JOIN "Module" m ON m.id=l."moduleId" WHERE m."courseId"=c.id AND e.status='ACTIVE') OR
 EXISTS (SELECT 1 FROM "PaymentReceipt" p WHERE ((p."courseId"=c.id AND p."lessonId" IS NULL) OR EXISTS(SELECT 1 FROM "Lesson" l JOIN "Module" m ON m.id=l."moduleId" WHERE l.id=p."lessonId" AND m."courseId"=c.id)) AND p.status IN ('PENDING','APPROVED')));
GET DIAGNOSTICS backfilled = ROW_COUNT;
RAISE NOTICE 'Course archive backfill: % protected unpublished courses retained as archived', backfilled;
END $$;

ALTER TABLE "Course" ADD CONSTRAINT "Course_archive_not_published" CHECK (NOT "isArchived" OR NOT "isPublished");
-- All grant and content writers take the same tenant boundary, including legacy
-- payment settlement paths. Controllers take this lock before their policy read.
CREATE FUNCTION riwaq_lock_content_tenant() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM id FROM "Tenant" WHERE id=COALESCE(NEW."tenantId", OLD."tenantId") FOR UPDATE;
 RETURN COALESCE(NEW,OLD);
END $$;
CREATE TRIGGER content_serialization BEFORE INSERT OR UPDATE OR DELETE ON "Course" FOR EACH ROW EXECUTE FUNCTION riwaq_lock_content_tenant();
CREATE TRIGGER content_serialization BEFORE INSERT OR UPDATE OR DELETE ON "Module" FOR EACH ROW EXECUTE FUNCTION riwaq_lock_content_tenant();
CREATE TRIGGER content_serialization BEFORE INSERT OR UPDATE OR DELETE ON "Lesson" FOR EACH ROW EXECUTE FUNCTION riwaq_lock_content_tenant();
CREATE TRIGGER content_serialization BEFORE INSERT OR UPDATE OR DELETE ON "Enrollment" FOR EACH ROW EXECUTE FUNCTION riwaq_lock_content_tenant();
CREATE TRIGGER content_serialization BEFORE INSERT OR UPDATE OR DELETE ON "LessonEnrollment" FOR EACH ROW EXECUTE FUNCTION riwaq_lock_content_tenant();
CREATE TRIGGER content_serialization BEFORE INSERT OR UPDATE OR DELETE ON "PaymentReceipt" FOR EACH ROW EXECUTE FUNCTION riwaq_lock_content_tenant();
