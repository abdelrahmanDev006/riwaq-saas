ALTER TABLE "Module"
ADD COLUMN "isIndependentlyPurchasable" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "price" DECIMAL(10,2);

ALTER TABLE "PaymentReceipt"
ADD COLUMN "moduleId" TEXT;

CREATE TABLE "ModuleEnrollment" (
    "id" TEXT NOT NULL,
    "status" "EnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "studentId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ModuleEnrollment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ModuleEnrollment_studentId_moduleId_key"
ON "ModuleEnrollment"("studentId", "moduleId");
CREATE INDEX "ModuleEnrollment_tenantId_studentId_status_idx"
ON "ModuleEnrollment"("tenantId", "studentId", "status");
CREATE INDEX "ModuleEnrollment_tenantId_moduleId_status_idx"
ON "ModuleEnrollment"("tenantId", "moduleId", "status");
CREATE INDEX "PaymentReceipt_moduleId_idx" ON "PaymentReceipt"("moduleId");

ALTER TABLE "ModuleEnrollment" ADD CONSTRAINT "ModuleEnrollment_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ModuleEnrollment" ADD CONSTRAINT "ModuleEnrollment_moduleId_fkey"
FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ModuleEnrollment" ADD CONSTRAINT "ModuleEnrollment_tenantId_fkey"
FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaymentReceipt" ADD CONSTRAINT "PaymentReceipt_moduleId_fkey"
FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE SET NULL ON UPDATE CASCADE;
