/**
 * Master feature switches.
 *
 * Paymob online checkout is intentionally disabled until the gateway is
 * verified end-to-end in production. The webhook endpoint stays live so that
 * enabling checkout later is a one-line change; manual wallet/bank receipts
 * work independently of this switch.
 */
export const isPaymobGloballyEnabled = false;
