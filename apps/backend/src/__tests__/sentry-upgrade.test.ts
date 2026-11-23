import "./env";
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import type { NodeOptions } from "@sentry/node";
import { initSentry, captureException } from "../utils/sentry";

// Mock the SDK public boundary before init. No actual transport or DSN request.
const sdk = require("@sentry/node");
test("Sentry v11 configuration preserves private data controls and captures errors", () => {
  const saved = process.env.SENTRY_DSN;
  let options: NodeOptions | undefined;
  const init = mock.method(sdk, "init", (value: NodeOptions) => { options = value; });
  const capture = mock.method(sdk, "captureException", () => "mock-event-id");
  try {
    process.env.SENTRY_DSN = "https://synthetic@example.invalid/1";
    initSentry();
    assert.equal(init.mock.callCount(), 1);
    assert.equal(options?.dataCollection?.userInfo, false);
    assert.equal(options?.dataCollection?.databaseQueryData, false);
    assert.deepEqual(options?.dataCollection?.httpBodies, []);
    assert.equal(options?.dataCollection?.cookies, false);
    captureException(new Error("synthetic failure"), { route: "test" });
    assert.equal(capture.mock.callCount(), 1);
  } finally {
    if (saved === undefined) delete process.env.SENTRY_DSN; else process.env.SENTRY_DSN = saved;
    mock.restoreAll();
  }
});
