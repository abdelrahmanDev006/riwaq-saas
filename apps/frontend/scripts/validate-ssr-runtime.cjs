// Preloaded by the standalone Docker command before Next loads or listens.
// Standalone config is serialized at build time, so next.config cannot validate
// environment variables supplied only when the container starts.
const secret = process.env.SSR_PROXY_SECRET;
if (secret && (Buffer.byteLength(secret) < 32 || secret === process.env.JWT_SECRET)) {
  console.error('SSR_PROXY_SECRET must be a dedicated secret of at least 32 bytes');
  process.exit(1);
}
