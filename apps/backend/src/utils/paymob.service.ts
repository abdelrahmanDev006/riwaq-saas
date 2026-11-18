import crypto from "crypto";
import { env } from "../config/env";
import { prisma } from "@riwaq/database";
import { logger } from "./logger";

export interface PaymobCredentials {
  apiKey?: string | null;
  secretKey?: string | null;
  publicKey?: string | null;
  cardIntegrationId?: string | null;
  walletIntegrationId?: string | null;
  hmacSecret?: string | null;
}

export interface PaymobInitiateOptions {
  receiptId: string;
  amount: number; // in EGP
  currency?: string;
  courseTitle: string;
  student: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone?: string | null;
  };
  tenantId: string;
  tenantSubdomain: string;
  credentials?: PaymobCredentials | null;
  frontendUrl?: string;
}

export interface PaymobInitiateResult {
  checkoutUrl: string;
  clientSecret?: string;
  orderId?: string;
  paymentMethod: "PAYMOB";
}

const PAYMOB_API_BASE = "https://accept.paymob.com";

/**
 * Retrieve Paymob credentials for a specific tenant or fall back to platform settings/env
 */
export async function getPaymobCredentials(tenantId?: string | null): Promise<PaymobCredentials | null> {
  // 1. Check Tenant-specific configuration first
  if (tenantId) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        paymobEnabled: true,
        paymobApiKey: true,
        paymobSecretKey: true,
        paymobPublicKey: true,
        paymobCardIntegrationId: true,
        paymobWalletIntegrationId: true,
        paymobHmacSecret: true,
      },
    });

    if (tenant && tenant.paymobEnabled && (tenant.paymobSecretKey || tenant.paymobApiKey)) {
      return {
        apiKey: tenant.paymobApiKey,
        secretKey: tenant.paymobSecretKey,
        publicKey: tenant.paymobPublicKey,
        cardIntegrationId: tenant.paymobCardIntegrationId,
        walletIntegrationId: tenant.paymobWalletIntegrationId,
        hmacSecret: tenant.paymobHmacSecret,
      };
    }
  }

  // 2. Check Platform-level configuration in DB
  const platform = await prisma.platformSettings.findUnique({
    where: { id: "singleton" },
    select: {
      paymobEnabled: true,
      paymobApiKey: true,
      paymobSecretKey: true,
      paymobPublicKey: true,
      paymobCardIntegrationId: true,
      paymobWalletIntegrationId: true,
      paymobHmacSecret: true,
    },
  });

  if (platform && platform.paymobEnabled && (platform.paymobSecretKey || platform.paymobApiKey)) {
    return {
      apiKey: platform.paymobApiKey,
      secretKey: platform.paymobSecretKey,
      publicKey: platform.paymobPublicKey,
      cardIntegrationId: platform.paymobCardIntegrationId,
      walletIntegrationId: platform.paymobWalletIntegrationId,
      hmacSecret: platform.paymobHmacSecret,
    };
  }

  // 3. Fallback to Environment Variables (if set)
  if (env.PAYMOB_SECRET_KEY || env.PAYMOB_API_KEY) {
    return {
      apiKey: env.PAYMOB_API_KEY,
      secretKey: env.PAYMOB_SECRET_KEY,
      publicKey: env.PAYMOB_PUBLIC_KEY,
      cardIntegrationId: env.PAYMOB_CARD_INTEGRATION_ID,
      walletIntegrationId: env.PAYMOB_WALLET_INTEGRATION_ID,
      hmacSecret: env.PAYMOB_HMAC_SECRET,
    };
  }

  return null;
}

/**
 * Initiate Paymob Checkout Session (Unified Checkout via Intention API or Legacy Fallback)
 */
export async function createPaymobCheckoutSession(
  options: PaymobInitiateOptions
): Promise<PaymobInitiateResult> {
  const { receiptId, amount, currency = "EGP", courseTitle, student, tenantId, tenantSubdomain } = options;
  const credentials = options.credentials || (await getPaymobCredentials(tenantId));

  if (!credentials) {
    throw new Error("Paymob is not configured or enabled for this academy.");
  }

  const amountCents = Math.round(amount * 100);
  const paymentMethods: (string | number)[] = [];

  if (credentials.cardIntegrationId) {
    const parsed = parseInt(credentials.cardIntegrationId.trim(), 10);
    paymentMethods.push(Number.isFinite(parsed) ? parsed : credentials.cardIntegrationId.trim());
  }
  if (credentials.walletIntegrationId) {
    const parsed = parseInt(credentials.walletIntegrationId.trim(), 10);
    paymentMethods.push(Number.isFinite(parsed) ? parsed : credentials.walletIntegrationId.trim());
  }

  const rootDomain = env.ROOT_DOMAIN || "riwaq-academy.org";
  const protocol = env.NODE_ENV === "production" ? "https" : "http";
  const baseUrl = options.frontendUrl || (env.NODE_ENV === "production" ? `${protocol}://${tenantSubdomain}.${rootDomain}` : `http://localhost:3000`);
  const webhookUrl = env.NODE_ENV === "production" ? `https://api.${rootDomain}/api/v1/payments/paymob/webhook?tenantId=${tenantId}` : `http://localhost:4000/api/v1/payments/paymob/webhook?tenantId=${tenantId}`;
  const redirectUrl = `${baseUrl}/payment-result?receiptId=${receiptId}`;

  // Sanitize student names and phone
  const firstName = student.firstName?.trim() || "Student";
  const lastName = student.lastName?.trim() || "User";
  const email = student.email?.trim() || `student-${student.id}@riwaq.local`;
  const phone = student.phone?.trim().replace(/[^0-9+]/g, "") || "01000000000";

  // 1. Try Paymob Modern Intention API if Secret Key & Public Key are present
  if (credentials.secretKey && credentials.publicKey) {
    try {
      const intentionPayload: Record<string, any> = {
        amount: amountCents,
        currency,
        payment_methods: paymentMethods.length > 0 ? paymentMethods : undefined,
        items: [
          {
            name: courseTitle.slice(0, 100),
            amount: amountCents,
            description: `Enrolling into ${courseTitle}`.slice(0, 200),
            quantity: 1,
          },
        ],
        billing_data: {
          first_name: firstName,
          last_name: lastName,
          email,
          phone_number: phone,
          apartment: "NA",
          floor: "NA",
          street: "NA",
          building: "NA",
          shipping_method: "NA",
          postal_code: "NA",
          city: "Cairo",
          country: "EG",
          state: "Cairo",
        },
        customer: {
          first_name: firstName,
          last_name: lastName,
          email,
          extras: {
            tenantId,
            receiptId,
            studentId: student.id,
          },
        },
        special_reference: `RIWAQ_${tenantId.slice(0, 6)}_${receiptId.slice(0, 8)}_${Date.now()}`,
        notification_url: webhookUrl,
        redirection_url: redirectUrl,
      };

      const response = await fetch(`${PAYMOB_API_BASE}/v1/intention/`, {
        method: "POST",
        headers: {
          Authorization: `Token ${credentials.secretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(intentionPayload),
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Paymob Intention API returned ${response.status}: ${JSON.stringify(errorData)}`);
      }

      const responseData = (await response.json()) as any;
      const clientSecret = responseData.client_secret;
      const checkoutUrl = `${PAYMOB_API_BASE}/unifiedcheckout/?publicKey=${encodeURIComponent(
        credentials.publicKey
      )}&clientSecret=${encodeURIComponent(clientSecret)}`;

      return {
        checkoutUrl,
        clientSecret,
        orderId: responseData.id?.toString(),
        paymentMethod: "PAYMOB",
      };
    } catch (apiError: any) {
      logger.error("Paymob Intention API error", {
        status: apiError?.status,
        message: apiError?.message,
      });
      // Fall through to legacy flow if available
    }
  }

  // 2. Fallback: Legacy Paymob 3-step Auth & Order flow if API key is provided
  if (credentials.apiKey) {
    try {
      // Step A: Auth token
      const authRes = await fetch(`${PAYMOB_API_BASE}/api/auth/tokens`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: credentials.apiKey }),
        signal: AbortSignal.timeout(10000),
      });
      if (!authRes.ok) throw new Error(`Paymob Auth API failed: ${authRes.status}`);
      const authData = (await authRes.json()) as any;
      const authToken = authData.token;

      // Step B: Create Order
      const orderRes = await fetch(`${PAYMOB_API_BASE}/api/ecommerce/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auth_token: authToken,
          delivery_needed: false,
          amount_cents: amountCents,
          currency,
          merchant_order_id: `RIWAQ_${receiptId}_${Date.now()}`,
          items: [
            {
              name: courseTitle.slice(0, 100),
              amount_cents: amountCents,
              description: courseTitle.slice(0, 200),
              quantity: 1,
            },
          ],
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!orderRes.ok) throw new Error(`Paymob Order API failed: ${orderRes.status}`);
      const orderData = (await orderRes.json()) as any;
      const orderId = orderData.id;

      // Step C: Payment Key Request
      const integrationId = credentials.cardIntegrationId || credentials.walletIntegrationId;
      if (!integrationId) {
        throw new Error("Missing Paymob Integration ID for payment processing.");
      }

      const keyRes = await fetch(`${PAYMOB_API_BASE}/api/acceptance/payment_keys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auth_token: authToken,
          amount_cents: amountCents,
          expiration: 3600,
          order_id: orderId,
          billing_data: {
            first_name: firstName,
            last_name: lastName,
            email,
            phone_number: phone,
            apartment: "NA",
            floor: "NA",
            street: "NA",
            building: "NA",
            shipping_method: "NA",
            postal_code: "NA",
            city: "Cairo",
            country: "EG",
            state: "Cairo",
          },
          currency,
          integration_id: parseInt(integrationId.toString(), 10),
          lock_order_when_paid: "true",
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!keyRes.ok) throw new Error(`Paymob Payment Key API failed: ${keyRes.status}`);
      const keyData = (await keyRes.json()) as any;

      const paymentToken = keyData.token;
      const checkoutUrl = `${PAYMOB_API_BASE}/api/acceptance/iframes/unified?payment_token=${paymentToken}`;

      return {
        checkoutUrl,
        clientSecret: paymentToken,
        orderId: orderId?.toString(),
        paymentMethod: "PAYMOB",
      };
    } catch (legacyError: any) {
      logger.error("Paymob Legacy API Error", {
        message: legacyError?.message,
      });
      throw new Error("فشل الاتصال ببوابة Paymob. يرجى مراجعة إعدادات الدفع.");
    }
  }

  throw new Error("بيانات بوابة Paymob غير مكتملة (يرجى إدخال Secret Key و Public Key أو API Key).");
}

/**
 * Verify Paymob HMAC SHA-512 signature for Webhooks (Transaction Processed Callback)
 * 
 * Paymob sorts values from the following keys in exact order:
 * amount_cents, created_at, currency, error_occured, has_parent_transaction,
 * id, integration_id, is_3d_secure, is_auth, is_capture, is_refunded,
 * is_standalone_payment, is_voided, order.id, owner, pending,
 * source_data.pan, source_data.sub_type, source_data.type, success
 */
export function verifyPaymobHmac(payload: any, hmacSecret: string, receivedHmac: string): boolean {
  if (!hmacSecret || !receivedHmac) return false;

  const obj = payload?.obj || payload;
  if (!obj) return false;

  const getVal = (val: any): string => {
    if (val === undefined || val === null) return "";
    if (typeof val === "boolean") return val ? "true" : "false";
    return String(val);
  };

  const concatenated =
    getVal(obj.amount_cents) +
    getVal(obj.created_at) +
    getVal(obj.currency) +
    getVal(obj.error_occured) +
    getVal(obj.has_parent_transaction) +
    getVal(obj.id) +
    getVal(obj.integration_id) +
    getVal(obj.is_3d_secure) +
    getVal(obj.is_auth) +
    getVal(obj.is_capture) +
    getVal(obj.is_refunded) +
    getVal(obj.is_standalone_payment) +
    getVal(obj.is_voided) +
    getVal(obj.order?.id) +
    getVal(obj.owner) +
    getVal(obj.pending) +
    getVal(obj.source_data?.pan) +
    getVal(obj.source_data?.sub_type) +
    getVal(obj.source_data?.type) +
    getVal(obj.success);

  const calculatedHmac = crypto.createHmac("sha512", hmacSecret).update(concatenated).digest("hex");

  try {
    const calcBuf = Buffer.from(calculatedHmac.toLowerCase(), "utf8");
    const recvBuf = Buffer.from(receivedHmac.toLowerCase(), "utf8");
    if (calcBuf.length !== recvBuf.length) return false;
    return crypto.timingSafeEqual(calcBuf, recvBuf);
  } catch {
    return false;
  }
}
