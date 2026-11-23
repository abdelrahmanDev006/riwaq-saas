import assert from "node:assert/strict";
import { test } from "node:test";
import { getAcademyAvatarSource, readAcademyAvatar } from "../academyAvatar";

test("academy avatar resolves uploaded images and Google profile photos", () => {
  assert.equal(
    getAcademyAvatarSource("tenants/example/avatars/teacher/profile.png", "example")?.pathname,
    "/riwaq-storage-bucket/tenants/example/avatars/teacher/profile.png"
  );
  assert.equal(
    getAcademyAvatarSource("https://lh3.googleusercontent.com/profile", "example")?.hostname,
    "lh3.googleusercontent.com"
  );
  assert.equal(getAcademyAvatarSource("https://cdn.example.test/profile.png", "example"), null);
  assert.equal(getAcademyAvatarSource("tenants/other/avatars/teacher/profile.png", "example"), null);
});

test("academy avatar reads a small valid body", async () => {
  const image = new Uint8Array([1, 2, 3]);
  assert.deepEqual(await readAcademyAvatar(new Response(image)), image);
});
