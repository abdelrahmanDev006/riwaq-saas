-- Ensure scoped records cannot reference a parent in a different academy.

-- Existing simple foreign keys retain their cascade and set-null behavior.

BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE UNIQUE INDEX "Coupon_id_tenantId_guard_key" ON "Coupon" ("id", "tenantId");

CREATE UNIQUE INDEX "Course_id_tenantId_guard_key" ON "Course" ("id", "tenantId");

CREATE UNIQUE INDEX "Lesson_id_tenantId_guard_key" ON "Lesson" ("id", "tenantId");

CREATE UNIQUE INDEX "Module_id_tenantId_guard_key" ON "Module" ("id", "tenantId");

CREATE UNIQUE INDEX "User_id_tenantId_guard_key" ON "User" ("id", "tenantId");

ALTER TABLE "Module" ADD CONSTRAINT "Module_courseId_tenant_guard"
  FOREIGN KEY ("courseId", "tenantId") REFERENCES "Course" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "Lesson" ADD CONSTRAINT "Lesson_moduleId_tenant_guard"
  FOREIGN KEY ("moduleId", "tenantId") REFERENCES "Module" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_lessonId_tenant_guard"
  FOREIGN KEY ("lessonId", "tenantId") REFERENCES "Lesson" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_studentId_tenant_guard"
  FOREIGN KEY ("studentId", "tenantId") REFERENCES "User" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_courseId_tenant_guard"
  FOREIGN KEY ("courseId", "tenantId") REFERENCES "Course" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "ModuleEnrollment" ADD CONSTRAINT "ModuleEnrollment_studentId_tenant_guard"
  FOREIGN KEY ("studentId", "tenantId") REFERENCES "User" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "ModuleEnrollment" ADD CONSTRAINT "ModuleEnrollment_moduleId_tenant_guard"
  FOREIGN KEY ("moduleId", "tenantId") REFERENCES "Module" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "LessonEnrollment" ADD CONSTRAINT "LessonEnrollment_studentId_tenant_guard"
  FOREIGN KEY ("studentId", "tenantId") REFERENCES "User" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "LessonEnrollment" ADD CONSTRAINT "LessonEnrollment_lessonId_tenant_guard"
  FOREIGN KEY ("lessonId", "tenantId") REFERENCES "Lesson" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "PaymentReceipt" ADD CONSTRAINT "PaymentReceipt_studentId_tenant_guard"
  FOREIGN KEY ("studentId", "tenantId") REFERENCES "User" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "PaymentReceipt" ADD CONSTRAINT "PaymentReceipt_courseId_tenant_guard"
  FOREIGN KEY ("courseId", "tenantId") REFERENCES "Course" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "PaymentReceipt" ADD CONSTRAINT "PaymentReceipt_moduleId_tenant_guard"
  FOREIGN KEY ("moduleId", "tenantId") REFERENCES "Module" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "PaymentReceipt" ADD CONSTRAINT "PaymentReceipt_lessonId_tenant_guard"
  FOREIGN KEY ("lessonId", "tenantId") REFERENCES "Lesson" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "PaymentReceipt" ADD CONSTRAINT "PaymentReceipt_couponId_tenant_guard"
  FOREIGN KEY ("couponId", "tenantId") REFERENCES "Coupon" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_courseId_tenant_guard"
  FOREIGN KEY ("courseId", "tenantId") REFERENCES "Course" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_moduleId_tenant_guard"
  FOREIGN KEY ("moduleId", "tenantId") REFERENCES "Module" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_lessonId_tenant_guard"
  FOREIGN KEY ("lessonId", "tenantId") REFERENCES "Lesson" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "CourseReview" ADD CONSTRAINT "CourseReview_studentId_tenant_guard"
  FOREIGN KEY ("studentId", "tenantId") REFERENCES "User" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "CourseReview" ADD CONSTRAINT "CourseReview_courseId_tenant_guard"
  FOREIGN KEY ("courseId", "tenantId") REFERENCES "Course" ("id", "tenantId")
  DEFERRABLE INITIALLY DEFERRED NOT VALID;

ALTER TABLE "Module" VALIDATE CONSTRAINT "Module_courseId_tenant_guard";

ALTER TABLE "Lesson" VALIDATE CONSTRAINT "Lesson_moduleId_tenant_guard";

ALTER TABLE "Attachment" VALIDATE CONSTRAINT "Attachment_lessonId_tenant_guard";

ALTER TABLE "Enrollment" VALIDATE CONSTRAINT "Enrollment_studentId_tenant_guard";

ALTER TABLE "Enrollment" VALIDATE CONSTRAINT "Enrollment_courseId_tenant_guard";

ALTER TABLE "ModuleEnrollment" VALIDATE CONSTRAINT "ModuleEnrollment_studentId_tenant_guard";

ALTER TABLE "ModuleEnrollment" VALIDATE CONSTRAINT "ModuleEnrollment_moduleId_tenant_guard";

ALTER TABLE "LessonEnrollment" VALIDATE CONSTRAINT "LessonEnrollment_studentId_tenant_guard";

ALTER TABLE "LessonEnrollment" VALIDATE CONSTRAINT "LessonEnrollment_lessonId_tenant_guard";

ALTER TABLE "PaymentReceipt" VALIDATE CONSTRAINT "PaymentReceipt_studentId_tenant_guard";

ALTER TABLE "PaymentReceipt" VALIDATE CONSTRAINT "PaymentReceipt_courseId_tenant_guard";

ALTER TABLE "PaymentReceipt" VALIDATE CONSTRAINT "PaymentReceipt_moduleId_tenant_guard";

ALTER TABLE "PaymentReceipt" VALIDATE CONSTRAINT "PaymentReceipt_lessonId_tenant_guard";

ALTER TABLE "PaymentReceipt" VALIDATE CONSTRAINT "PaymentReceipt_couponId_tenant_guard";

ALTER TABLE "Coupon" VALIDATE CONSTRAINT "Coupon_courseId_tenant_guard";

ALTER TABLE "Coupon" VALIDATE CONSTRAINT "Coupon_moduleId_tenant_guard";

ALTER TABLE "Coupon" VALIDATE CONSTRAINT "Coupon_lessonId_tenant_guard";

ALTER TABLE "CourseReview" VALIDATE CONSTRAINT "CourseReview_studentId_tenant_guard";

ALTER TABLE "CourseReview" VALIDATE CONSTRAINT "CourseReview_courseId_tenant_guard";

COMMIT;
