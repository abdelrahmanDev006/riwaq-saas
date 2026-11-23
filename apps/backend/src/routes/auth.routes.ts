import { Router } from "express";
import { login, register, verifyEmail, resendEmailVerification, getMe, logout, refreshAccessToken, forgotPassword, resetPassword, updateMe, changeMyPassword, redeemHandoff } from "../controllers/auth.controller";
import { googleAuth } from "../controllers/google.controller";
import { googleOAuthStart, googleOAuthCallback } from "../controllers/google-oauth.controller";
import { resendLoginOtp, verifyTwoFactorLogin } from "../controllers/twoFactor.controller";
import { authenticateJWT, optionalAuthenticateJWT } from "../middlewares/auth.middleware";
import { authRateLimiter, passwordLoginRateLimiter, registerRateLimiter, conditionalTenantCreationRateLimiter, oauthRateLimiter, refreshRateLimiter, tenantCreationRateLimiter, otpVerificationRateLimiter, twoFactorRateLimiter, loginOtpSendRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();

// Brute-force protection applies only to credential-bearing endpoints.
// Refresh and OAuth are governed by their own dedicated limiters.
// Registration uses dedicated registerRateLimiter (50/15min) so students on shared carrier NAT
// IPs don't get locked out. conditionalTenantCreationRateLimiter enforces the academy creation limit
// only when creating a new academy (bypassed for student signups under an existing academy).
router.post("/register", registerRateLimiter, conditionalTenantCreationRateLimiter, register);
router.post("/login", passwordLoginRateLimiter, login);
// SEC-05: OTP routes have dedicated limiters (fail-closed).
router.post("/verify-email", otpVerificationRateLimiter, verifyEmail);
router.post("/resend-verification", loginOtpSendRateLimiter, resendEmailVerification);
router.post("/google", oauthRateLimiter, googleAuth);
// Email second factor: verify the emailed code (or a backup code) and resend it.
// Both only accept a short-lived challenge token issued after a correct password.
router.post("/2fa/verify", twoFactorRateLimiter, verifyTwoFactorLogin);
router.post("/2fa/resend", loginOtpSendRateLimiter, resendLoginOtp);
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
