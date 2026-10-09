import { test } from "node:test";
import assert from "node:assert/strict";
import { createAgent } from "./setup";

test("health exposes safe release identity and rejects arbitrary environment text", async () => {
  const saved = {commit: process.env.RIWAQ_BUILD_COMMIT, build: process.env.RIWAQ_BUILD_ID};
  try {
    process.env.RIWAQ_BUILD_COMMIT = "a".repeat(40);
    process.env.RIWAQ_BUILD_ID = "20261008T010101Z";
    const response = await createAgent().get("/health");
    assert.equal(response.status, 200);
    assert.deepEqual(response.body.release, {commit: "a".repeat(40), build:"20261008T010101Z"});
    process.env.RIWAQ_BUILD_COMMIT = "secret / invalid";
    process.env.RIWAQ_BUILD_ID = "secret / invalid";
    const unsafe = await createAgent().get("/health");
    assert.deepEqual(unsafe.body.release, {commit:"unknown",build:"unknown"});
    assert.equal(JSON.stringify(unsafe.body).includes("secret"), false);
  } finally {
    if(saved.commit === undefined) delete process.env.RIWAQ_BUILD_COMMIT; else process.env.RIWAQ_BUILD_COMMIT=saved.commit;
    if(saved.build === undefined) delete process.env.RIWAQ_BUILD_ID; else process.env.RIWAQ_BUILD_ID=saved.build;
  }
});
