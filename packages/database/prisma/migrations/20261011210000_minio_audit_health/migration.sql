-- Global coverage-gap delivery-attempt counter; never stores raw provider data.
CREATE TABLE "MinioAuditHealth" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "rejectedDeliveries" BIGINT NOT NULL DEFAULT 0,
 "lastRejectedAt" TIMESTAMP(3),
 "lastRejectionReason" TEXT
);
