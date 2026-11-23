-- AlterTable
ALTER TABLE "Coupon" ADD COLUMN "moduleId" TEXT;

-- CreateIndex
CREATE INDEX "Coupon_moduleId_idx" ON "Coupon"("moduleId");

-- AddForeignKey
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE SET NULL ON UPDATE CASCADE;
