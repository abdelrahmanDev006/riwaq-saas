UPDATE "User" SET "loginOtpBackupCodes" = ARRAY[]::TEXT[] WHERE "role" = 'SUPER_ADMIN' AND cardinality("loginOtpBackupCodes") > 0;
