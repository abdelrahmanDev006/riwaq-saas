-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN IF NOT EXISTS "isAvailableIndividually" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "price" DECIMAL(10,2);

-- AlterTable
ALTER TABLE "PaymentReceipt" ADD COLUMN IF NOT EXISTS "lessonId" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "LessonEnrollment" (
    "id" TEXT NOT NULL,
    "status" "EnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "studentId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LessonEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LessonEnrollment_tenantId_idx" ON "LessonEnrollment"("tenantId");
CREATE INDEX IF NOT EXISTS "LessonEnrollment_tenantId_status_idx" ON "LessonEnrollment"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "LessonEnrollment_tenantId_studentId_status_idx" ON "LessonEnrollment"("tenantId", "studentId", "status");
CREATE INDEX IF NOT EXISTS "LessonEnrollment_tenantId_lessonId_idx" ON "LessonEnrollment"("tenantId", "lessonId");
CREATE UNIQUE INDEX IF NOT EXISTS "LessonEnrollment_studentId_lessonId_key" ON "LessonEnrollment"("studentId", "lessonId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PaymentReceipt_lessonId_idx" ON "PaymentReceipt"("lessonId");

-- AddForeignKey
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LessonEnrollment_studentId_fkey') THEN
        ALTER TABLE "LessonEnrollment" ADD CONSTRAINT "LessonEnrollment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LessonEnrollment_lessonId_fkey') THEN
        ALTER TABLE "LessonEnrollment" ADD CONSTRAINT "LessonEnrollment_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LessonEnrollment_tenantId_fkey') THEN
        ALTER TABLE "LessonEnrollment" ADD CONSTRAINT "LessonEnrollment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PaymentReceipt_lessonId_fkey') THEN
        ALTER TABLE "PaymentReceipt" ADD CONSTRAINT "PaymentReceipt_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
