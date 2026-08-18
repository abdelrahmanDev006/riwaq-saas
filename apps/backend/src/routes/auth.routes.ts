import { Router } from "express";
import { login, register, verifyEmail, resendEmailVerification, getMe, logout, refreshAccessToken, forgotPassword, resetPassword, updateMe, changeMyPassword, redeemHandoff } from "../controllers/auth.controller";
import { googleAuth } from "../controllers/google.controller";
import { googleOAuthStart, googleOAuthCallback } from "../controllers/google-oauth.controller";
import { authenticateJWT, optionalAuthenticateJWT } from "../middlewares/auth.middleware";
import { authRateLimiter, oauthRateLimiter, refreshRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();

// Brute-force protection applies only to credential-bearing endpoints.
// Refresh and OAuth are governed by their own dedicated limiters.
router.post("/register", authRateLimiter, register);
router.post("/login", authRateLimiter, login);
router.post("/verify-email", authRateLimiter, verifyEmail);
router.post("/resend-verification", authRateLimiter, resendEmailVerification);
router.post("/google", oauthRateLimiter, googleAuth);
router.get("/google/start", oauthRateLimiter, googleOAuthStart);
router.get("/google/callback", oauthRateLimiter, googleOAuthCallback);
router.post("/logout", optionalAuthenticateJWT, logout);
router.post("/refresh", refreshRateLimiter, refreshAccessToken);
router.get("/me", authenticateJWT, getMe);
router.put("/me", authenticateJWT, updateMe);
router.post("/me/password", authenticateJWT, changeMyPassword);
router.post("/forgot-password", authRateLimiter, forgotPassword);
router.post("/reset-password", authRateLimiter, resetPassword);
router.post("/handoff", oauthRateLimiter, redeemHandoff);

export default router;
