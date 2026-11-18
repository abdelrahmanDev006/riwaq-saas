-- CreateIndex
CREATE INDEX IF NOT EXISTS "LessonProgress_tenantId_completed_idx" ON "LessonProgress"("tenantId", "completed");
CREATE INDEX IF NOT EXISTS "LessonProgress_tenantId_lessonId_completed_idx" ON "LessonProgress"("tenantId", "lessonId", "completed");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Enrollment_tenantId_status_idx" ON "Enrollment"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "Enrollment_tenantId_courseId_status_createdAt_idx" ON "Enrollment"("tenantId", "courseId", "status", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PaymentReceipt_courseId_idx" ON "PaymentReceipt"("courseId");
CREATE INDEX IF NOT EXISTS "PaymentReceipt_couponId_idx" ON "PaymentReceipt"("couponId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SupportTicket_assignedToId_idx" ON "SupportTicket"("assignedToId");
CREATE INDEX IF NOT EXISTS "SupportTicket_tenantId_updatedAt_idx" ON "SupportTicket"("tenantId", "updatedAt");
CREATE INDEX IF NOT EXISTS "SupportTicket_userId_updatedAt_idx" ON "SupportTicket"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Notification_tenantId_userId_createdAt_idx" ON "Notification"("tenantId", "userId", "createdAt");
