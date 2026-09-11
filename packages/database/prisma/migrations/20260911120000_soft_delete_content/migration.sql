-- Soft delete for course content (modules, lessons, quizzes) so deleting
-- content never destroys student progress, submissions, or grades via cascade.

-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN     "deletedAt" TIMESTAMP(3);
ALTER TABLE "Module" ADD COLUMN     "deletedAt" TIMESTAMP(3);
ALTER TABLE "Quiz" ADD COLUMN     "deletedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Lesson_tenantId_deletedAt_idx" ON "Lesson"("tenantId", "deletedAt");
CREATE INDEX "Module_tenantId_deletedAt_idx" ON "Module"("tenantId", "deletedAt");
CREATE INDEX "Quiz_tenantId_deletedAt_idx" ON "Quiz"("tenantId", "deletedAt");
