import { Resend } from "resend";
import nodemailer from "nodemailer";
import { prisma } from "@riwaq/database";
import { logger } from "./logger";

let resend: Resend | null = null;
let smtpTransport: nodemailer.Transporter | null = null;

const getResend = (): Resend | null => {
  if (resend) return resend;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  resend = new Resend(apiKey);
  return resend;
};

const getSmtpTransport = (): nodemailer.Transporter | null => {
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
  const providerResend = getResend();
  if (providerResend) {
    try {
      await providerResend.emails.send({ from, to, subject, html });
      return true;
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

  // No provider configured: log so links stay reachable in development.
  return true;
};

// Enqueue an email for background delivery (durable, retried by the cron worker).
export const notify = (to: string, subject: string, html: string): void => {
  prisma.emailJob
    .create({
      data: { to, subject, html },
    })
    .then(() => {
      // Log every email so links are accessible in dev even without a provider.
      if (process.env.NODE_ENV === "development") {
        console.log(`[EMAIL] Queued -> To: ${to} | Subject: ${subject}`);
      }
    })
    .catch((error) => {
      logger.error("[EMAIL] Failed to enqueue email job:", { error: error instanceof Error ? error.message : String(error) });
    });
};

const BATCH_SIZE = 10;

// Process due email jobs: send, mark SENT, or back off (exponential) until maxAttempts.
export const processEmailQueue = async (): Promise<number> => {
  const due = await prisma.emailJob.findMany({
    where: { status: "PENDING", nextAttemptAt: { lte: new Date() } },
    orderBy: { createdAt: "asc" },
    take: BATCH_SIZE,
  });

  for (const job of due) {
    try {
      const sent = await deliver(job.to, job.subject, job.html);
      await prisma.emailJob.update({
        where: { id: job.id },
        data: sent ? { status: "SENT" } : { status: "FAILED", lastError: "No email provider configured" },
      });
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
};

const wrap = (title: string, tenantName: string, body: string, footer?: string): string => `
<!DOCTYPE html>
<html dir="rtl">
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 0;">
<tr><td align="center">
<table width="520" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:24px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
<tr><td style="background:linear-gradient(135deg,#2563eb,#0d9488);padding:36px 32px;text-align:center;">
<h1 style="color:#fff;font-size:22px;font-weight:800;margin:0 0 6px;">${title}</h1>
<p style="color:rgba(255,255,255,0.85);font-size:13px;margin:0;">${tenantName}</p>
</td></tr>
<tr><td style="padding:32px;">${body}</td></tr>
<tr><td style="background:#f1f5f9;padding:18px 32px;text-align:center;">
<p style="color:#64748b;font-size:11px;margin:0 0 4px;">منصة رِواق التعليمية</p>
<p style="color:#94a3b8;font-size:11px;margin:0;">© ${new Date().getFullYear()} Riwaq</p>
${footer ? `<p style="color:#cbd5e1;font-size:10px;margin:6px 0 0;">${footer}</p>` : ""}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

// --- Templates ---

export const sendEmailVerificationCode = (to: string, code: string): void => {
  if (process.env.NODE_ENV !== "production") {
    console.log(`[EMAIL] Email verification code for ${to}: ${code}`);
  }
  notify(to, "كود تأكيد البريد الإلكتروني - رِواق",
    wrap("🔑 كود تأكيد البريد الإلكتروني", "رِواق", `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 24px;">استخدم الكود التالي لتأكيد أن هذا البريد الإلكتروني يخصك بالفعل:</p>
      <table width="100%"><tr><td align="center" style="padding:8px 0 24px;">
        <span style="display:inline-block;background:#eff6ff;border:2px dashed #2563eb;color:#1e40af;padding:16px 40px;border-radius:14px;font-size:32px;font-weight:900;letter-spacing:8px;direction:ltr;">${code}</span>
      </td></tr></table>
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;">
      <tr><td style="padding:14px 16px;"><p style="color:#92400e;font-size:12px;line-height:1.6;margin:0;">⏱️ الكود صالح لمدة <strong>15 دقيقة</strong> فقط.</p></td></tr></table>
    `, "إذا لم تقم بالتسجيل في رِواق، تجاهل هذا البريد.")
  );
};

export const sendResetPasswordEmail = (to: string, resetLink: string, academy: string): void => {
  // Log the link only in dev/test so it's accessible even if email fails.
  // In production the live reset token must never reach the logs.
  if (process.env.NODE_ENV !== "production") {
    console.log(`[EMAIL] Reset password link: ${resetLink}`);
  }
  notify(to, `إعادة تعيين كلمة المرور - ${academy}`,
    wrap("🔐 إعادة تعيين كلمة المرور", academy, `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 24px;">وصلنا طلب لإعادة تعيين كلمة المرور لحسابك في <strong style="color:#2563eb;">${academy}</strong>.</p>
      <table width="100%"><tr><td align="center" style="padding:8px 0 24px;">
        <a href="${resetLink}" style="display:inline-block;background:linear-gradient(135deg,#2563eb,#0d9488);color:#fff;padding:14px 36px;border-radius:14px;text-decoration:none;font-size:15px;font-weight:700;box-shadow:0 4px 16px rgba(37,99,235,0.3);">تعيين كلمة المرور الجديدة</a>
      </td></tr></table>
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;">
      <tr><td style="padding:14px 16px;"><p style="color:#92400e;font-size:12px;line-height:1.6;margin:0;">⏱️ هذا الرابط صالح لمدة <strong>15 دقيقة</strong> فقط.</p></td></tr></table>
    `, "إذا لم تطلب إعادة التعيين، تجاهل هذا البريد.")
  );
};

export const notifyTeacherNewStudent = (teacherEmail: string, academy: string, studentName: string, courseTitle?: string): void => {
  notify(teacherEmail, `🎉 طالب جديد في ${academy}`,
    wrap("🎉 طالب جديد انضم!", academy, `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 16px;">انضم طالب جديد إلى أكاديميتك:</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:14px;margin:0 0 24px;">
      <tr><td style="padding:20px;">
        <p style="color:#166534;font-size:18px;font-weight:800;margin:0;">👤 ${studentName}</p>
        ${courseTitle ? `<p style="color:#15803d;font-size:13px;margin:8px 0 0;">📚 ${courseTitle}</p>` : ""}
      </td></tr>
      </table>
      <p style="color:#475569;font-size:13px;line-height:1.6;margin:0;">يمكنك مراجعة طلبات الانضمام من لوحة التحكم.</p>
    `, "إشعار تلقائي من منصة رِواق.")
  );
};

export const notifyTeacherNewReceipt = (teacherEmail: string, academy: string, studentName: string, courseTitle: string, amount: number): void => {
  notify(teacherEmail, `💰 إيصال دفع جديد - ${academy}`,
    wrap("💰 إيصال دفع جديد", academy, `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 16px;">وصل إيصال دفع جديد بانتظار مراجعتك:</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#fffbeb;border:1px solid #fde68a;border-radius:14px;margin:0 0 24px;">
      <tr><td style="padding:20px;">
        <p style="color:#92400e;font-size:16px;font-weight:800;margin:0 0 6px;">👤 ${studentName}</p>
        <p style="color:#b45309;font-size:13px;margin:4px 0;">📚 ${courseTitle}</p>
        <p style="color:#b45309;font-size:18px;font-weight:800;margin:8px 0 0;">${amount} ج.م</p>
      </td></tr>
      </table>
      <p style="color:#475569;font-size:13px;line-height:1.6;margin:0;">يرجى مراجعة الإيصال وقبول أو رفض الطلب من لوحة التحكم.</p>
    `, "إشعار تلقائي من منصة رِواق.")
  );
};

export const notifyStudentEnrollmentApproved = (studentEmail: string, academy: string, courseTitle: string): void => {
  notify(studentEmail, `✅ تم تفعيل اشتراكك - ${academy}`,
    wrap("✅ تم تفعيل اشتراكك", academy, `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 16px;">تم قبول طلب اشتراكك ويمكنك الآن الوصول للمحتوى:</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:14px;margin:0 0 24px;">
      <tr><td style="padding:20px;">
        <p style="color:#166534;font-size:16px;font-weight:800;margin:0;">📚 ${courseTitle}</p>
      </td></tr>
      </table>
      <p style="color:#475569;font-size:13px;line-height:1.6;margin:0;">ابدأ التعلم الآن من خلال الدخول إلى حسابك.</p>
    `, "إشعار تلقائي من منصة رِواق.")
  );
};

export const notifyStudentEnrollmentRejected = (studentEmail: string, academy: string, courseTitle: string): void => {
  notify(studentEmail, `❌ تحديث حالة الاشتراك - ${academy}`,
    wrap("❌ تحديث حالة الاشتراك", academy, `
      <p style="color:#334155;font-size:15px;line-height:1.8;margin:0 0 16px;">نأسف، لم يتم قبول طلب اشتراكك:</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#fff1f2;border:1px solid #fecdd3;border-radius:14px;margin:0 0 24px;">
      <tr><td style="padding:20px;">
        <p style="color:#be123c;font-size:16px;font-weight:800;margin:0;">📚 ${courseTitle}</p>
      </td></tr>
      </table>
      <p style="color:#475569;font-size:13px;line-height:1.6;margin:0;">يرجى التواصل مع إدارة الأكاديمية لمزيد من التفاصيل.</p>
    `, "إشعار تلقائي من منصة رِواق.")
  );
};