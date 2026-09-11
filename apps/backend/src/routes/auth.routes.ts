import { Router } from "express";
import { login, register, verifyEmail, resendEmailVerification, getMe, logout, refreshAccessToken, forgotPassword, resetPassword, updateMe, changeMyPassword, redeemHandoff } from "../controllers/auth.controller";
import { googleAuth } from "../controllers/google.controller";
import { googleOAuthStart, googleOAuthCallback } from "../controllers/google-oauth.controller";
import { enableTwoFactor, setupTwoFactor, verifyTwoFactorLogin } from "../controllers/twoFactor.controller";
import { authenticateJWT, optionalAuthenticateJWT } from "../middlewares/auth.middleware";
import { authRateLimiter, oauthRateLimiter, refreshRateLimiter, tenantCreationRateLimiter, otpVerificationRateLimiter, twoFactorRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();

// Brute-force protection applies only to credential-bearing endpoints.
// Refresh and OAuth are governed by their own dedicated limiters.
// SEC-03: register has an extra tenantCreationRateLimiter (3/hr) to prevent spam.
router.post("/register", authRateLimiter, tenantCreationRateLimiter, register);
router.post("/login", authRateLimiter, login);
// SEC-05: OTP routes have an extra otpVerificationRateLimiter (5/15min, fail-closed).
router.post("/verify-email", authRateLimiter, otpVerificationRateLimiter, verifyEmail);
router.post("/resend-verification", authRateLimiter, otpVerificationRateLimiter, resendEmailVerification);
router.post("/google", oauthRateLimiter, googleAuth);
// Two-factor authentication. `verify` only accepts a challenge token; setup and
// enable accept either an authenticated SUPER_ADMIN session or a setup token.
router.post("/2fa/verify", twoFactorRateLimiter, verifyTwoFactorLogin);
router.post("/2fa/setup", twoFactorRateLimiter, optionalAuthenticateJWT, setupTwoFactor);
router.post("/2fa/enable", twoFactorRateLimiter, optionalAuthenticateJWT, enableTwoFactor);
router.get("/google/start", oauthRateLimiter, googleOAuthStart);
router.get("/google/callback", oauthRateLimiter, googleOAuthCallback);
router.post("/logout", optionalAuthenticateJWT, logout);
router.post("/refresh", refreshRateLimiter, refreshAccessToken);
router.get("/me", authenticateJWT, getMe);
router.put("/me", authenticateJWT, updateMe);
router.post("/me/password", authenticateJWT, changeMyPassword);
router.post("/forgot-password", authRateLimiter, forgotPassword);
router.post("/reset-password", authRateLimiter, resetPassword);
router.get("/csrf", (_req, res) => {
  // The nonce cookie is httpOnly; the client gets the derived token from the
  // response header set by the CSRF middleware.
  res.json({ csrfToken: (res.getHeader("x-csrf-token") as string) || "" });
});
router.post("/handoff", oauthRateLimiter, redeemHandoff);

export default router;
