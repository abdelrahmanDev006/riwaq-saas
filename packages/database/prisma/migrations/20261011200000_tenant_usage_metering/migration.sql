-- Actual provider observations only; no quotas, pricing or signed object identities.
CREATE TABLE "TenantStorageUsage" (
 "tenantId" TEXT NOT NULL PRIMARY KEY,
 "bytes" BIGINT,
 "objectCount" INTEGER,
 "measuredAt" TIMESTAMP(3),
 "attemptedAt" TIMESTAMP(3) NOT NULL,
 "complete" BOOLEAN NOT NULL DEFAULT false,
 "error" TEXT,
 CONSTRAINT "TenantStorageUsage_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "TenantDownloadUsageEvent" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "tenantId" TEXT NOT NULL,
 "month" TEXT NOT NULL,
 "outputBytes" BIGINT,
 "occurredAt" TIMESTAMP(3) NOT NULL,
 "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "TenantDownloadUsageEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "TenantDownloadUsageEvent_tenantId_receivedAt_idx" ON "TenantDownloadUsageEvent"("tenantId", "receivedAt");
CREATE TABLE "TenantMonthlyDownloadUsage" (
 "tenantId" TEXT NOT NULL,
 "month" TEXT NOT NULL,
 "outputBytes" BIGINT NOT NULL DEFAULT 0,
 "requests" INTEGER NOT NULL DEFAULT 0,
 "unknownByteRequests" INTEGER NOT NULL DEFAULT 0,
 "firstReceivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "lastReceivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "TenantMonthlyDownloadUsage_pkey" PRIMARY KEY ("tenantId", "month"),
 CONSTRAINT "TenantMonthlyDownloadUsage_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
