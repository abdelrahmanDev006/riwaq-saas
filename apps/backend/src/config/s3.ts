import { S3Client } from "@aws-sdk/client-s3";
import { env } from "./env";

// Internal client for server-to-server MinIO operations (CreateMultipart, Complete, Head, Delete)
export const s3Client = new S3Client({
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  },
  endpoint: env.AWS_ENDPOINT,
  forcePathStyle: env.AWS_FORCE_PATH_STYLE,
});

const getPublicS3Endpoint = (): string => {
  if (process.env.AWS_PUBLIC_ENDPOINT) return process.env.AWS_PUBLIC_ENDPOINT;
  if (env.ROOT_DOMAIN) {
    return `https://api.${env.ROOT_DOMAIN}`;
  }
  if (env.NODE_ENV === "production") {
    return "https://api.riwaq-academy.org";
  }
  return env.AWS_ENDPOINT;
};

// Public client used for generating presigned URLs (getSignedUrl) so the browser
// can directly upload to https://api.riwaq-academy.org/riwaq-storage-bucket/...
export const presignS3Client = new S3Client({
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  },
  endpoint: getPublicS3Endpoint(),
  forcePathStyle: true,
  // Only calculate CRC32 checksums when the operation requires them. Otherwise
  // the presigned URL embeds an empty-body checksum (AAAAAA==) that strict
  // S3/R2 endpoints reject for real payloads.
  requestChecksumCalculation: "WHEN_REQUIRED",
});

export const S3_BUCKET = env.AWS_S3_BUCKET;
