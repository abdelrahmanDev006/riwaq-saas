import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isValidReceiptUpload,
  isValidVideoUpload,
  isTenantObjectKey,
  isValidFileSize,
  isValidHttpUrl,
  isValidThumbnailUrl,
  sanitizeFileName,
  validateReceiptImageKey,
  validateVideoUrl,
} from "../storage";

describe("storage utilities", () => {
  describe("isValidReceiptUpload", () => {
    it("accepts valid receipt file names and types", () => {
      assert.equal(isValidReceiptUpload("receipt.jpg", "image/jpeg").valid, true);
      assert.equal(isValidReceiptUpload("receipt.jpeg", "image/jpeg").valid, true);
      assert.equal(isValidReceiptUpload("receipt.png", "image/png").valid, true);
      assert.equal(isValidReceiptUpload("receipt.pdf", "application/pdf").valid, true);
    });

    it("rejects invalid mime types", () => {
      const result = isValidReceiptUpload("receipt.jpg", "image/gif");
      assert.equal(result.valid, false);
    });

    it("rejects extension/type mismatch", () => {
      const result = isValidReceiptUpload("receipt.jpg", "image/png");
      assert.equal(result.valid, false);
    });

    it("rejects executable extensions", () => {
      const result = isValidReceiptUpload("invoice.exe", "image/jpeg");
      assert.equal(result.valid, false);
    });
  });

  describe("isValidVideoUpload", () => {
    it("accepts valid video file names and types", () => {
      assert.equal(isValidVideoUpload("lesson.mp4", "video/mp4").valid, true);
      assert.equal(isValidVideoUpload("lesson.webm", "video/webm").valid, true);
    });

    it("rejects html files masquerading as video", () => {
      const result = isValidVideoUpload("lesson.html", "video/mp4");
      assert.equal(result.valid, false);
    });

    it("rejects mismatched extensions", () => {
      const result = isValidVideoUpload("lesson.mp4", "video/webm");
      assert.equal(result.valid, false);
    });
  });

  describe("isTenantObjectKey", () => {
    const tenantId = "tenant-123";

    it("accepts keys within the tenant prefix", () => {
      assert.equal(
        isTenantObjectKey(`tenants/${tenantId}/courses/course-1/lessons/video.mp4`, tenantId, "courses"),
        true
      );
      assert.equal(
        isTenantObjectKey(`tenants/${tenantId}/receipts/receipt.pdf`, tenantId, "receipts"),
        true
      );
    });

    it("rejects keys from other tenants", () => {
      assert.equal(
        isTenantObjectKey("tenants/other-tenant/courses/course-1/video.mp4", tenantId, "courses"),
        false
      );
    });

    it("rejects traversal attempts", () => {
      assert.equal(
        isTenantObjectKey(`tenants/${tenantId}/../other-tenant/courses/video.mp4`, tenantId, "courses"),
        false
      );
    });

    it("allows empty/null values", () => {
      assert.equal(isTenantObjectKey("", tenantId, "courses"), true);
      assert.equal(isTenantObjectKey(null, tenantId, "courses"), true);
      assert.equal(isTenantObjectKey(undefined, tenantId, "courses"), true);
    });
  });

  describe("validateReceiptImageKey", () => {
    it("accepts tenant receipt keys", () => {
      const result = validateReceiptImageKey("tenants/tenant-123/receipts/uuid-file.pdf", "tenant-123");
      assert.equal(result.valid, true);
    });

    it("rejects cross-tenant keys", () => {
      const result = validateReceiptImageKey("tenants/other-tenant/receipts/file.pdf", "tenant-123");
      assert.equal(result.valid, false);
    });

    it("rejects missing keys", () => {
      const result = validateReceiptImageKey(undefined, "tenant-123");
      assert.equal(result.valid, false);
    });
  });

  describe("validateVideoUrl", () => {
    it("accepts empty values", () => {
      const result = validateVideoUrl("", "tenant-123");
      assert.equal(result.valid, true);
    });

    it("accepts tenant video keys", () => {
      const result = validateVideoUrl("tenants/tenant-123/courses/course-1/lessons/video.mp4", "tenant-123");
      assert.equal(result.valid, true);
    });

    it("accepts valid YouTube links", () => {
      const urls = [
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "https://youtu.be/dQw4w9WgXcQ",
        "https://youtube.com/embed/dQw4w9WgXcQ",
      ];
      for (const url of urls) {
        const result = validateVideoUrl(url, "tenant-123");
        assert.equal(result.valid, true);
      }
    });

    it("rejects cross-tenant video keys", () => {
      const result = validateVideoUrl("tenants/other-tenant/courses/course-1/lessons/video.mp4", "tenant-123");
      assert.equal(result.valid, false);
    });
  });

  describe("isValidFileSize", () => {
    it("accepts sizes within limit", () => {
      assert.equal(isValidFileSize(1024, 10 * 1024 * 1024), true);
    });

    it("rejects sizes over limit", () => {
      assert.equal(isValidFileSize(11 * 1024 * 1024, 10 * 1024 * 1024), false);
    });

    it("rejects missing or invalid sizes", () => {
      assert.equal(isValidFileSize(undefined, 10 * 1024 * 1024), false);
      assert.equal(isValidFileSize(-1, 10 * 1024 * 1024), false);
      assert.equal(isValidFileSize("large", 10 * 1024 * 1024), false);
    });
  });

  describe("isValidHttpUrl", () => {
    it("accepts http and https URLs", () => {
      assert.equal(isValidHttpUrl("https://example.com/image.png"), true);
      assert.equal(isValidHttpUrl("http://localhost:3000/image.png"), true);
    });

    it("rejects javascript URLs", () => {
      assert.equal(isValidHttpUrl("javascript:alert(1)"), false);
    });

    it("rejects data URLs", () => {
      assert.equal(isValidHttpUrl("data:text/html,<script>alert(1)</script>"), false);
    });
  });

  describe("isValidThumbnailUrl", () => {
    it("accepts tenant keys and valid external URLs", () => {
      assert.equal(isValidThumbnailUrl("tenants/tenant-123/thumbnails/image.png", "tenant-123").valid, true);
      assert.equal(isValidThumbnailUrl("https://cdn.example.com/image.png", "tenant-123").valid, true);
    });

    it("rejects cross-tenant keys", () => {
      const result = isValidThumbnailUrl("tenants/other-tenant/thumbnails/image.png", "tenant-123");
      assert.equal(result.valid, false);
    });

    it("rejects javascript URLs", () => {
      const result = isValidThumbnailUrl("javascript:alert(1)", "tenant-123");
      assert.equal(result.valid, false);
    });
  });

  describe("sanitizeFileName", () => {
    it("removes dangerous characters while preserving dots and hyphens", () => {
      assert.equal(sanitizeFileName("../../../etc/passwd"), ".._.._.._etc_passwd");
      const sanitized = sanitizeFileName("file<script>alert(1)</script>.pdf");
      assert.ok(!sanitized.includes("<"));
      assert.ok(!sanitized.includes(">"));
      assert.ok(sanitized.endsWith(".pdf"));
    });

    it("preserves extensions", () => {
      assert.equal(sanitizeFileName("my file.pdf"), "my_file.pdf");
    });

    it("truncates long names", () => {
      const longName = "a".repeat(200) + ".pdf";
      assert.equal(sanitizeFileName(longName).length, 120);
    });
  });
});
