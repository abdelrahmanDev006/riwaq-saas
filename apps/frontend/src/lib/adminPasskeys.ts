import {
  startRegistration,
  startAuthentication,
} from "@simplewebauthn/browser";
import api from "./api";

// Keeping the browser boundary explicit also lets DOM tests supply a synthetic authenticator.
export const browserCeremonies = {
  register: startRegistration,
  authenticate: startAuthentication,
};
export const adminSecurityError = (error: unknown): string =>
  (error as { response?: { data?: { error?: string } } })?.response?.data
    ?.error ||
  (error instanceof Error && error.name === "NotAllowedError"
    ? "تم إلغاء التحقق. يمكنك المحاولة مرة أخرى."
    : "تعذر إكمال التحقق. حاول مرة أخرى.");
export async function passkeyLogin(email: string) {
  const { data } = await api.post("/admin/passkeys/login/options", {
    email: email.trim(),
  });
  const response = await browserCeremonies.authenticate({
    optionsJSON: data.options,
  });
  return (
    await api.post("/admin/passkeys/login/verify", {
      challengeId: data.challengeId,
      response,
    })
  ).data;
}
export async function approveAdminAction(
  method: string,
  path: string,
): Promise<string> {
  if (!window.confirm("تأكيد العملية الحساسة باستخدام مفتاح المرور؟"))
    throw new Error("تم إلغاء تأكيد العملية.");
  const { data } = await api.post("/admin/security/step-up/options", {
    method: method.toUpperCase(),
    path,
  });
  const response = await browserCeremonies.authenticate({
    optionsJSON: data.options,
  });
  const result = await api.post("/admin/security/step-up/verify", {
    challengeId: data.challengeId,
    response,
  });
  return result.data.approvalToken;
}
export async function registerAdminPasskey(
  optionsPath: string,
  verifyPath: string,
  body: Record<string, string>,
  verifyBody: Record<string, string> = {},
) {
  const { data } = await api.post(optionsPath, body);
  const response = await browserCeremonies.register({
    optionsJSON: data.options,
  });
  return (
    await api.post(verifyPath, {
      challengeId: data.challengeId,
      response,
      ...verifyBody,
    })
  ).data as { recoveryCodes: string[]; requiresLogin?: boolean };
}
