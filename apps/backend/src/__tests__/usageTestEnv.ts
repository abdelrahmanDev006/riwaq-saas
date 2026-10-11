import './env';
// Usage tests do not call external email, payment, Redis or telemetry providers.
for (const key of ['SENTRY_DSN','RESEND_API_KEY','BREVO_API_KEY','SMTP_HOST','REDIS_URL','PAYMOB_API_KEY']) process.env[key] = '';
process.env.AWS_S3_BUCKET = 'riwaq-storage-bucket';
process.env.ALLOW_SUPER_ADMIN_BOOTSTRAP = 'false';
process.env.REQUIRE_2FA_FOR_SUPER_ADMIN = 'false';
