import { Resend } from "resend";
import nodemailer, { type Transporter } from "nodemailer";
import { prisma } from "@riwaq/database";
import { logger } from "./logger";
import { trackBackgroundTask } from "./backgroundTasks";

type TestDelivery = (to: string, subject: string, html: string) => Promise<boolean>;
let testDelivery: TestDelivery | undefined;
// Explicit injected boundary for queue tests; test mode never initializes real providers.
export const setTestEmailDelivery = (delivery?: TestDelivery): void => {
  if (process.env.NODE_ENV !== "test") throw new Error("Test email delivery is available only in test mode");
  testDelivery = delivery;
};

let resend: Resend | null = null;
let smtpTransport: Transporter | null = null;

const getResend = (): Resend | null => {
  if (resend) return resend;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  resend = new Resend(apiKey);
  return resend;
};

const getSmtpTransport = (): Transporter | null => {
  if (smtpTransport) return smtpTransport;
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  if (!host || !user) return null;
  smtpTransport = nodemailer.createTransport({
    host,
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user, pass: process.env.SMTP_PASS || "" },
  });
  return smtpTransport;
};

const from = process.env.RESEND_FROM_EMAIL || process.env.SMTP_FROM || "Riwaq <noreply@riwaq.app>";

// Attempt delivery through Resend, then SMTP. Returns true only when a provider
// actually accepted the message.
const deliver = async (to: string, subject: string, html: string): Promise<boolean> => {
  if (process.env.NODE_ENV === "test") return testDelivery ? testDelivery(to, subject, html) : true;
  const providerResend = getResend();
  if (providerResend) {
    try {
      const result = await providerResend.emails.send({ from, to, subject, html });
      if (result.error) {
        logger.error(`[EMAIL] Resend rejected email to ${to}: ${result.error.message}`, { error: result.error });
      } else {
        return true;
      }
    } catch (error) {
      logger.error(`[EMAIL] Resend failed: ${subject}`, { error: error instanceof Error ? error.message : String(error) });
    }
  }

  const smtp = getSmtpTransport();
  if (smtp) {
    try {
      await smtp.sendMail({ from, to, subject, html });
      return true;
    } catch (error) {
      logger.error(`[EMAIL] SMTP failed: ${subject}`, { error: error instanceof Error ? error.message : String(error) });
      return false;
    }
  }

  // No provider configured. In explicit development/test we log the message so
  // links stay reachable; anywhere else this is a misconfiguration and the job
  // must retry/fail instead of being silently marked as sent.
  if (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") {
    logger.warn("[EMAIL] No provider configured — logging email in development", { to, subject, html });
    return true;
  }
  logger.error("[EMAIL] No email provider configured; delivery failed", { to, subject });
  return false;
};

// Enqueue an email and await persistence. Callers that need the job to exist
// before responding (e.g. OTP flows and tests) can await this directly.
export const enqueueEmail = async (to: string, subject: string, html: string): Promise<void> => {
  await prisma.emailJob.create({
    data: { to, subject, html },
  });

  // Trigger delivery immediately in background (zero lag!)
  if (process.env.NODE_ENV !== "test") setImmediate(() => {
    processEmailQueue().catch((err) => {
      logger.error("[EMAIL] Immediate delivery trigger failed:", { error: err instanceof Error ? err.message : String(err) });
    });
  });
};

// Fire-and-forget enqueue with a direct-delivery fallback.
export const notify = (to: string, subject: string, html: string): void => {
  trackBackgroundTask(enqueueEmail(to, subject, html)).catch((error) => {
    logger.error("[EMAIL] Failed to enqueue email job, attempting direct delivery:", { error: error instanceof Error ? error.message : String(error) });
    deliver(to, subject, html).catch(() => {});
  });
};

const BATCH_SIZE = 10;
let isProcessingQueue = false;

// Process due email jobs: send, mark SENT, or back off (exponential) until maxAttempts.
export const processEmailQueue = async (): Promise<number> => {
  if (isProcessingQueue) return 0;
  isProcessingQueue = true;

  try {
    const due = await prisma.emailJob.findMany({
      where: { status: "PENDING", nextAttemptAt: { lte: new Date() } },
      orderBy: { createdAt: "asc" },
      take: BATCH_SIZE,
    });

    for (const job of due) {
      try {
        const sent = await deliver(job.to, job.subject, job.html);
        if (sent) {
          await prisma.emailJob.update({
            where: { id: job.id },
            data: { status: "SENT" },
          });
          continue;
        }

        // Delivery refused (e.g. no provider configured): retry with backoff
        // instead of permanently failing the job on the first attempt.
        const attempts = job.attempts + 1;
        if (attempts >= job.maxAttempts) {
          await prisma.emailJob.update({
            where: { id: job.id },
            data: { status: "FAILED", attempts, lastError: "Email delivery rejected" },
          });
        } else {
          const backoffMinutes = Math.min(Math.pow(2, attempts), 60);
          await prisma.emailJob.update({
            where: { id: job.id },
            data: {
              attempts,
              lastError: "Email delivery rejected",
              nextAttemptAt: new Date(Date.now() + backoffMinutes * 60 * 1000),
            },
          });
        }
      } catch (error) {
        const attempts = job.attempts + 1;
        const message = error instanceof Error ? error.message : String(error);
        if (attempts >= job.maxAttempts) {
          await prisma.emailJob.update({
            where: { id: job.id },
            data: { status: "FAILED", attempts, lastError: message },
          });
        } else {
          const backoffMinutes = Math.min(Math.pow(2, attempts), 60);
          await prisma.emailJob.update({
            where: { id: job.id },
            data: {
              attempts,
              lastError: message,
              nextAttemptAt: new Date(Date.now() + backoffMinutes * 60 * 1000),
            },
          });
        }
      }
    }

    return due.length;
  } finally {
    isProcessingQueue = false;
  }
};

/**
 * Escapes special HTML characters to prevent HTML injection in emails.
 */
export const escapeHtml = (str: unknown): string => {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

const wrap = (
  title: string,
  tenantName: string,
  body: string,
  footerNote?: string,
  badgeText?: string
): string => {
  const currentYear = new Date().getFullYear();
  const safeTitle = escapeHtml(title);
  const safeTenantName = escapeHtml(tenantName);
  const safeFooterNote = footerNote ? escapeHtml(footerNote) : undefined;
  const safeBadgeText = badgeText ? escapeHtml(badgeText) : undefined;

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>${safeTitle}</title>
  <!--[if mso]>
  <style type="text/css">
    body, table, td, p, a, span { font-family: Tahoma, Arial, sans-serif !important; }
  </style>
  <![endif]-->
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800;900&display=swap');
    body {
      margin: 0;
      padding: 0;
      background-color: #f1f5f9;
      font-family: 'Tajawal', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
    table {
      border-collapse: collapse;
      mso-table-lspace: 0pt;
      mso-table-rspace: 0pt;
    }
    img {
      border: 0;
      outline: none;
      text-decoration: none;
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;direction:rtl;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f1f5f9;padding:40px 16px;">
    <tr>
      <td align="center">
        <!-- Main Container Card -->
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;background-color:#ffffff;border-radius:24px;overflow:hidden;box-shadow:0 12px 36px -4px rgba(15,23,42,0.08), 0 0 0 1px rgba(226,232,240,0.8);">
          
          <!-- Top Accent Gradient Line -->
          <tr>
            <td style="height:5px;background:linear-gradient(90deg, #2563eb 0%, #06b6d4 50%, #10b981 100%);"></td>
          </tr>

          <!-- Header Section with Logo & Brand -->
          <tr>
            <td style="background:linear-gradient(180deg, #0f172a 0%, #1e293b 100%);padding:36px 32px 30px;text-align:center;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center">
                    <!-- Brand Logo -->
                    <table cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td align="center" style="background:rgba(255,255,255,0.08);padding:6px;border-radius:18px;border:1px solid rgba(255,255,255,0.15);">
                          <img src="https://riwaq-academy.org/logo.jpg?v=20261023-concept-c-neutral" alt="رِواق" width="60" height="60" style="display:block;border-radius:14px;object-fit:cover;" />
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-top:14px;">
                    <h1 style="color:#ffffff;font-size:20px;font-weight:900;margin:0;letter-spacing:-0.4px;font-family:'Tajawal', sans-serif;">منصة رِواق التعليمية</h1>
                    <p style="color:#94a3b8;font-size:12px;font-weight:500;margin:4px 0 0;letter-spacing:0.3px;">صرح الأكاديميات والمنصات الذكية</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Sub-header Badge / Subject Banner -->
          <tr>
            <td style="background:#f8fafc;padding:18px 32px;border-bottom:1px solid #e2e8f0;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="right">
                    <span style="display:inline-block;background:#eff6ff;color:#1d4ed8;font-size:12px;font-weight:800;padding:5px 14px;border-radius:9999px;border:1px solid #bfdbfe;">
                      ${safeBadgeText || "إشعار من الأكاديمية"}
                    </span>
                  </td>
                  <td align="left" style="color:#64748b;font-size:13px;font-weight:700;">
                    🏫 ${safeTenantName}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Email Content Body -->
          <tr>
            <td style="padding:36px 32px 32px;">
              <h2 style="color:#0f172a;font-size:21px;font-weight:800;margin:0 0 18px;line-height:1.4;">${safeTitle}</h2>
              ${body}
            </td>
          </tr>

          <!-- Footer Section -->
          <tr>
            <td style="background:#f8fafc;padding:24px 32px;border-top:1px solid #e2e8f0;text-align:center;">
              <p style="color:#64748b;font-size:12px;line-height:1.7;margin:0 0 10px;">
                ${safeFooterNote || "تم إرسال هذا البريد الإلكتروني تلقائياً عبر نظام رِواق للأكاديميات الذكية."}
              </p>
              <table align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 12px;">
                <tr>
                  <td style="padding:0 8px;">
                    <a href="https://riwaq-academy.org" style="color:#2563eb;text-decoration:none;font-size:12px;font-weight:700;">الموقع الرسمي</a>
                  </td>
                  <td style="color:#cbd5e1;font-size:12px;">•</td>
                  <td style="padding:0 8px;">
                    <a href="https://riwaq-academy.org" style="color:#2563eb;text-decoration:none;font-size:12px;font-weight:700;">مركز المساعدة</a>
                  </td>
                </tr>
              </table>
              <p style="color:#94a3b8;font-size:11px;margin:0;">
                جميع الحقوق محفوظة © ${currentYear} منصة رِواق • Riwaq Platform
              </p>
            </td>
          </tr>

        </table>
        <!-- End Main Container Card -->
      </td>
    </tr>
  </table>
</body>
</html>`;
};

// --- Templates ---

export const sendEmailVerificationCode = (to: string, code: string): void => {
  const safeCode = escapeHtml(code);
  notify(
    to,
    "🔑 كود تأكيد البريد الإلكتروني - رِواق",
    wrap(
      "تأكيد البريد الإلكتروني",
      "منصة رِواق",
      `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 20px;">
        مرحباً بك! يرجى استخدام الرمز السري أدناه لتأكيد ملكيتك لهذا البريد الإلكتروني وإتمام عملية التحقق بنجاح:
      </p>

      <!-- Verification Code Display -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
        <tr>
          <td align="center">
            <div style="display:inline-block;background:linear-gradient(145deg,#eff6ff 0%,#dbeafe 100%);border:2px dashed #3b82f6;border-radius:18px;padding:18px 36px;text-align:center;box-shadow:inset 0 2px 4px rgba(0,0,0,0.02);">
              <span style="display:block;color:#1e40af;font-size:36px;font-weight:900;letter-spacing:10px;font-family:'Courier New', monospace;direction:ltr;">${safeCode}</span>
            </div>
          </td>
        </tr>
      </table>

      <!-- Security Notice Box -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fffbeb;border:1px solid #fef3c7;border-radius:14px;margin-top:16px;">
        <tr>
          <td style="padding:16px 20px;">
            <p style="color:#92400e;font-size:13px;line-height:1.7;margin:0;">
              ⏱️ <strong>ملاحظة أمان:</strong> هذا الكود مخصص لمرة واحدة فقط وصالح لمدة <strong>15 دقيقة</strong>. لا تشارك هذا الرمز مع أي شخص.
            </p>
          </td>
        </tr>
      </table>
      `,
      "إذا لم تقم بطلب هذا الكود، يمكنك تجاهل هذه الرسالة بأمان.",
      "🔐 التحقق من الحساب"
    )
  );
};

export const sendLoginOtpEmail = async (to: string, code: string, firstName?: string): Promise<void> => {
  const safeCode = escapeHtml(code);
  const safeName = escapeHtml(firstName || "");
  const greeting = safeName ? `مرحباً ${safeName}،` : "مرحباً،";

  await enqueueEmail(
    to,
    "🔐 كود الدخول للوحة إدارة رِواق",
    wrap(
      "كود تسجيل الدخول",
      "منصة رِواق",
      `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 20px;">
        ${greeting} تم طلب تسجيل الدخول إلى لوحة الإدارة العليا. استخدم الرمز التالي لإكمال الدخول:
      </p>

      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
        <tr>
          <td align="center">
            <div style="display:inline-block;background:linear-gradient(145deg,#eff6ff 0%,#dbeafe 100%);border:2px dashed #3b82f6;border-radius:18px;padding:18px 36px;text-align:center;box-shadow:inset 0 2px 4px rgba(0,0,0,0.02);">
              <span style="display:block;color:#1e40af;font-size:36px;font-weight:900;letter-spacing:10px;font-family:'Courier New', monospace;direction:ltr;">${safeCode}</span>
            </div>
          </td>
        </tr>
      </table>

      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fffbeb;border:1px solid #fef3c7;border-radius:14px;margin-top:16px;">
        <tr>
          <td style="padding:16px 20px;">
            <p style="color:#92400e;font-size:13px;line-height:1.7;margin:0;">
              ⏱️ <strong>ملاحظة أمان:</strong> هذا الكود صالح لمدة <strong>10 دقائق</strong> ولمرة واحدة فقط. لا تشارك هذا الرمز مع أي شخص.
            </p>
          </td>
        </tr>
      </table>
      `,
      "إذا لم تطلب هذا الكود، فمعنى ذلك أن شخصاً يعرف كلمة مرورك — غيّرها فوراً من لوحة الإدارة.",
      "🔐 حماية الحساب"
    )
  );
};

export const sendResetPasswordEmail = (to: string, resetLink: string, academy: string): void => {
  const safeAcademy = escapeHtml(academy);
  const safeResetLink = escapeHtml(resetLink);
  notify(
    to,
    `🔐 إعادة تعيين كلمة المرور - ${safeAcademy}`,
    wrap(
      "طلب إعادة تعيين كلمة المرور",
      safeAcademy,
      `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 20px;">
        تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك في أكاديمية <strong style="color:#2563eb;">${safeAcademy}</strong>.
      </p>

      <p style="color:#475569;font-size:14px;line-height:1.8;margin:0 0 26px;">
        اضغط على الزر التالي لاختيار كلمة مرور جديدة لحسابك:
      </p>

      <!-- Action Button -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
        <tr>
          <td align="center">
            <a href="${safeResetLink}" target="_blank" style="display:inline-block;background:linear-gradient(135deg,#2563eb 0%,#1d4ed8 100%);color:#ffffff;padding:16px 40px;border-radius:14px;text-decoration:none;font-size:15px;font-weight:800;box-shadow:0 6px 20px -2px rgba(37,99,235,0.4);letter-spacing:0.3px;">
              🔑 تعيين كلمة المرور الجديدة
            </a>
          </td>
        </tr>
      </table>

      <!-- Security Notice Box -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fffbeb;border:1px solid #fef3c7;border-radius:14px;margin-top:20px;">
        <tr>
          <td style="padding:16px 20px;">
            <p style="color:#92400e;font-size:13px;line-height:1.7;margin:0;">
              ⏱️ <strong>تنبيه:</strong> هذا الرابط صالح للاستخدام لمدة <strong>15 دقيقة</strong> فقط. إذا لم تكن قد طلبت تغيير كلمة المرور، يرجى تجاهل هذا البريد ولن يتأثر حسابك.
            </p>
          </td>
        </tr>
      </table>
      `,
      "إذا لم تطلب إعادة تعيين كلمة المرور، يرجى الاطمئنان وتجاهل هذا البريد.",
      "🔐 أمان الحساب"
    )
  );
};

export const notifyTeacherNewStudent = (teacherEmail: string, academy: string, studentName: string, courseTitle?: string): void => {
  const safeAcademy = escapeHtml(academy);
  const safeStudentName = escapeHtml(studentName);
  const safeCourseTitle = courseTitle ? escapeHtml(courseTitle) : undefined;
  notify(
    teacherEmail,
    `🎉 طالب جديد انضم إلى ${safeAcademy}`,
    wrap(
      "انضمام طالب جديد إلى أكاديميتك",
      safeAcademy,
      `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 20px;">
        يسعدنا إبلاغك بانضمام طالب جديد إلى مجتمع أكاديميتك:
      </p>

      <!-- Student Card -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(145deg,#f0fdf4 0%,#dcfce7 100%);border:1px solid #bbf7d0;border-radius:16px;margin:20px 0;">
        <tr>
          <td style="padding:22px 24px;">
            <table width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td>
                  <p style="color:#166534;font-size:18px;font-weight:900;margin:0 0 6px;">👤 ${safeStudentName}</p>
                  ${
                    safeCourseTitle
                      ? `<p style="color:#15803d;font-size:14px;font-weight:700;margin:4px 0 0;">📚 ${safeCourseTitle}</p>`
                      : `<p style="color:#15803d;font-size:13px;margin:4px 0 0;">✨ عضو جديد مسجل في المنصة</p>`
                  }
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <p style="color:#475569;font-size:14px;line-height:1.7;margin:0;">
        يمكنك متابعة قائمة الطلاب وإدارتهم في أي وقت عبر لوحة التحكم الخاصة بك.
      </p>
      `,
      "إشعار تلقائي موجه لإدارة الأكاديمية.",
      "🎉 عضو جديد"
    )
  );
};

export const notifyTeacherNewReceipt = (teacherEmail: string, academy: string, studentName: string, courseTitle: string, amount: number): void => {
  const safeAcademy = escapeHtml(academy);
  const safeStudentName = escapeHtml(studentName);
  const safeCourseTitle = escapeHtml(courseTitle);
  notify(
    teacherEmail,
    `💰 إيصال دفع جديد بانتظار المراجعة - ${safeAcademy}`,
    wrap(
      "إيصال دفع جديد بانتظار مراجعتك",
      safeAcademy,
      `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 20px;">
        قام طالب برفع إيصال تحويل جديد لشراء دورة تدريبية، وبانتظار اعتمادك لتفعيل الاشتراك:
      </p>

      <!-- Order Receipt Summary Card -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(145deg,#fffbeb 0%,#fef3c7 100%);border:1px solid #fde68a;border-radius:16px;margin:20px 0;">
        <tr>
          <td style="padding:22px 24px;">
            <table width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="padding-bottom:12px;border-bottom:1px dashed #fcd34d;">
                  <span style="color:#78350f;font-size:13px;font-weight:600;">الطالب:</span>
                  <span style="color:#92400e;font-size:16px;font-weight:800;float:left;">👤 ${safeStudentName}</span>
                </td>
              </tr>
              <tr>
                <td style="padding:12px 0;border-bottom:1px dashed #fcd34d;">
                  <span style="color:#78350f;font-size:13px;font-weight:600;">الدورة المطلوبة:</span>
                  <span style="color:#92400e;font-size:15px;font-weight:800;float:left;">📚 ${safeCourseTitle}</span>
                </td>
              </tr>
              <tr>
                <td style="padding-top:12px;">
                  <span style="color:#78350f;font-size:14px;font-weight:700;">المبلغ المحول:</span>
                  <span style="color:#b45309;font-size:20px;font-weight:900;float:left;">${amount} ج.م</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <p style="color:#475569;font-size:14px;line-height:1.7;margin:0 0 20px;">
        يرجى مراجعة صورة الإيصال ومطابقتها من خلال لوحة التحكم لقبول أو رفض الطلب.
      </p>
      `,
      "إشعار مالي وإداري من منصة رِواق.",
      "💰 طلب شراء جديد"
    )
  );
};

export const notifyStudentEnrollmentApproved = (studentEmail: string, academy: string, courseTitle: string): void => {
  const safeAcademy = escapeHtml(academy);
  const safeCourseTitle = escapeHtml(courseTitle);
  notify(
    studentEmail,
    `✅ تم تفعيل اشتراكك بنجاح - ${safeAcademy}`,
    wrap(
      "تهانينا! تم تفعيل اشتراكك",
      safeAcademy,
      `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 20px;">
        تمت مراجعة عملية الدفع بنجاح وتفعيل وصولك بالكامل إلى الدورة التدريبية:
      </p>

      <!-- Active Course Card -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(145deg,#f0fdf4 0%,#dcfce7 100%);border:1px solid #bbf7d0;border-radius:16px;margin:20px 0;">
        <tr>
          <td style="padding:22px 24px;">
            <p style="color:#166534;font-size:18px;font-weight:900;margin:0;">📚 ${safeCourseTitle}</p>
            <p style="color:#15803d;font-size:13px;font-weight:600;margin:6px 0 0;">✨ يمكنك الآن مشاهدة جميع الدروس والملحقات</p>
          </td>
        </tr>
      </table>

      <p style="color:#475569;font-size:14px;line-height:1.8;margin:0;">
        نتمنى لك تجربة تعليمية ممتعة وموفقة في رحلتك الدراسية معنا!
      </p>
      `,
      "إشعار رسمي بتفعيل الدورة من الأكاديمية.",
      "🎓 تم التفعيل"
    )
  );
};

export const notifyStudentEnrollmentRejected = (studentEmail: string, academy: string, courseTitle: string): void => {
  const safeAcademy = escapeHtml(academy);
  const safeCourseTitle = escapeHtml(courseTitle);
  notify(
    studentEmail,
    `❌ تحديث حالة طلب الاشتراك - ${safeAcademy}`,
    wrap(
      "تحديث حالة طلب الاشتراك",
      safeAcademy,
      `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 20px;">
        نأسف لإبلاغك بأنه تعذر قبول إيصال الدفع المقدم للدورة التالية:
      </p>

      <!-- Rejected Course Card -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(145deg,#fff1f2 0%,#ffe4e6 100%);border:1px solid #fecdd3;border-radius:16px;margin:20px 0;">
        <tr>
          <td style="padding:22px 24px;">
            <p style="color:#be123c;font-size:17px;font-weight:900;margin:0;">📚 ${safeCourseTitle}</p>
          </td>
        </tr>
      </table>

      <p style="color:#475569;font-size:14px;line-height:1.8;margin:0;">
        يرجى التواصل مباشرة مع إدارة الأكاديمية أو إعادة رفع الإيصال الصحيح من جديد.
      </p>
      `,
      "إذا كنت تعتقد أن هذا تم عن طريق الخطأ، يرجى التواصل مع إدارة الأكاديمية.",
      "⚠️ تنبيه اشتراك"
    )
  );
};

export const notifyAdminNewSubscription = (
  adminEmail: string,
  teacherName: string,
  academyName: string,
  plan: string,
  billingCycle: string,
  amount: number
): void => {
  const safeTeacherName = escapeHtml(teacherName);
  const safeAcademyName = escapeHtml(academyName);
  const safePlan = escapeHtml(plan);
  const cycleText = billingCycle === "YEARLY" ? "سنوي" : "شهري";
  notify(
    adminEmail,
    `💎 طلب اشتراك جديد في باقة - ${safeAcademyName}`,
    wrap(
      "طلب ترقية / تجديد باقة معلم",
      "إدارة منصة رِواق",
      `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 20px;">
        قام معلم بتقديم طلب ترقية/تجديد باقة الاشتراك للأكاديمية وبانتظار المراجعة والاعتماد:
      </p>

      <!-- Admin Subscription Summary Card -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(145deg,#f0fdf4 0%,#dcfce7 100%);border:1px solid #bbf7d0;border-radius:16px;margin:20px 0;">
        <tr>
          <td style="padding:22px 24px;">
            <table width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="padding-bottom:10px;border-bottom:1px dashed #86efac;">
                  <span style="color:#166534;font-size:13px;font-weight:600;">المعلم:</span>
                  <span style="color:#14532d;font-size:16px;font-weight:900;float:left;">👤 ${safeTeacherName}</span>
                </td>
              </tr>
              <tr>
                <td style="padding:10px 0;border-bottom:1px dashed #86efac;">
                  <span style="color:#166534;font-size:13px;font-weight:600;">الأكاديمية:</span>
                  <span style="color:#14532d;font-size:15px;font-weight:800;float:left;">🏫 ${safeAcademyName}</span>
                </td>
              </tr>
              <tr>
                <td style="padding:10px 0;border-bottom:1px dashed #86efac;">
                  <span style="color:#166534;font-size:13px;font-weight:600;">الباقة المطلوبة:</span>
                  <span style="color:#2563eb;font-size:15px;font-weight:900;float:left;">📦 ${safePlan} (${cycleText})</span>
                </td>
              </tr>
              <tr>
                <td style="padding-top:10px;">
                  <span style="color:#166534;font-size:14px;font-weight:700;">المبلغ المطلوب:</span>
                  <span style="color:#15803d;font-size:20px;font-weight:900;float:left;">💰 ${amount} ج.م</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <p style="color:#475569;font-size:14px;line-height:1.7;margin:0;">
        يمكنك مراجعة الإيصال وتفعيل باقة الأكاديمية فورياً من خلال لوحة إدارة النظام (Admin Panel).
      </p>
      `,
      "إشعار إداري داخلي من منصة رِواق.",
      "💎 باقة جديدة"
    )
  );
};

export const notifyTeacherSubscriptionApproved = (
  teacherEmail: string,
  academyName: string,
  plan: string,
  billingCycle: string
): void => {
  const safeAcademyName = escapeHtml(academyName);
  const safePlan = escapeHtml(plan);
  const cycleText = billingCycle === "YEARLY" ? "سنوياً" : "شهرياً";
  notify(
    teacherEmail,
    `🎉 تم تفعيل باقة ${safePlan} بنجاح - رِواق`,
    wrap(
      `تهانينا! تم تفعيل باقة ${safePlan}`,
      safeAcademyName,
      `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 20px;">
        تمت الموافقة على التحويل واعتماد باقة <strong style="color:#2563eb;">${safePlan}</strong> (${cycleText}) لأكاديميتك بنجاح!
      </p>

      <!-- Plan Activated Card -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(145deg,#eff6ff 0%,#dbeafe 100%);border:1px solid #bfdbfe;border-radius:16px;margin:20px 0;">
        <tr>
          <td style="padding:22px 24px;">
            <p style="color:#1e40af;font-size:18px;font-weight:900;margin:0 0 6px;">🚀 باقة ${safePlan} نشطة الآن</p>
            <p style="color:#1d4ed8;font-size:13px;font-weight:600;margin:0;">✨ أصبحت جميع مميزات وسعات باقتك الجديدة متاحة الآن في لوحة التحكم الخاصة بك.</p>
          </td>
        </tr>
      </table>

      <p style="color:#475569;font-size:14px;line-height:1.8;margin:0;">
        شكراً لثقتك في منصة رِواق كشريك في نجاح أكاديميتك التعليمية.
      </p>
      `,
      "إشعار رسمي من إدارة منصة رِواق.",
      "🎉 تفعيل الباقة"
    )
  );
};

export const notifyTeacherSubscriptionRejected = (
  teacherEmail: string,
  academyName: string,
  plan: string,
  reason?: string
): void => {
  const safeAcademyName = escapeHtml(academyName);
  const safePlan = escapeHtml(plan);
  const safeReason = reason ? escapeHtml(reason) : undefined;
  notify(
    teacherEmail,
    `❌ تعذر اعتماد باقة ${safePlan} - رِواق`,
    wrap(
      "تحديث حالة طلب باقة الاشتراك",
      safeAcademyName,
      `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 20px;">
        نأسف لإبلاغك بأنه لم يتم قبول إيصال التحويل لطلب باقة <strong style="color:#e11d48;">${safePlan}</strong>.
      </p>

      ${
        safeReason
          ? `
      <!-- Reason Box -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(145deg,#fff1f2 0%,#ffe4e6 100%);border:1px solid #fecdd3;border-radius:14px;margin:20px 0;">
        <tr>
          <td style="padding:16px 20px;">
            <p style="color:#9f1239;font-size:13px;line-height:1.7;margin:0;">
              <strong>سبب الرفض:</strong> ${safeReason}
            </p>
          </td>
        </tr>
      </table>`
          : ""
      }

      <p style="color:#475569;font-size:14px;line-height:1.8;margin:0;">
        يرجى مراجعة تفاصيل التحويل وإعادة إرسال الإيصال الصحيح من صفحة ترقية الباقة داخل لوحة تحكمك.
      </p>
      `,
      "إذا كنت بحاجة إلى مساعدة، يمكنك التواصل مع فريق الدعم الفني.",
      "⚠️ تنبيه اشتراك"
    )
  );
};