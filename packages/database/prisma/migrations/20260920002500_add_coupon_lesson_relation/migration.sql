-- AlterTable
ALTER TABLE "Coupon" ADD COLUMN "lessonId" TEXT;

-- CreateIndex
CREATE INDEX "Coupon_lessonId_idx" ON "Coupon"("lessonId");

-- AddForeignKey
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE SET NULL ON UPDATE CASCADE;
