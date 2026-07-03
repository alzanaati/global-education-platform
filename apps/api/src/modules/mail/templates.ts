import { type EmailJobData } from '@/infra/queue/queue.constants';

/**
 * Minimal, dependency-free HTML email templates. Kept intentionally simple for
 * Phase 1; a richer templating engine (MJML/react-email) can slot in later
 * without changing the queue/processor contract.
 */

function layout(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f5f7fb;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center" style="padding:32px 16px">
        <table role="presentation" width="480" cellpadding="0" cellspacing="0"
               style="background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0">
          <tr><td style="background:#4f46e5;padding:20px 28px;color:#fff;font-size:18px;font-weight:700">
            Global Education Platform
          </td></tr>
          <tr><td style="padding:28px">
            <h1 style="margin:0 0 12px;font-size:20px">${title}</h1>
            ${body}
          </td></tr>
          <tr><td style="padding:18px 28px;background:#f8fafc;color:#64748b;font-size:12px">
            You are receiving this email because an action was requested on your account.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

function stringify(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value);
  }
  return JSON.stringify(value);
}

const escape = (value: unknown): string =>
  stringify(value).replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[c] ?? c;
  });

export function renderTemplate(
  template: EmailJobData['template'],
  context: Record<string, unknown>,
): string {
  switch (template) {
    case 'otp':
      return layout(
        'Your verification code',
        `<p>Use the code below to continue. It expires in ${escape(context.ttlMinutes ?? 5)} minutes.</p>
         <p style="font-size:32px;letter-spacing:8px;font-weight:700;color:#4f46e5">${escape(context.code)}</p>
         <p style="color:#64748b;font-size:13px">If you didn't request this, you can safely ignore this email.</p>`,
      );
    case 'welcome':
      return layout(
        `Welcome, ${escape(context.firstName ?? 'there')}!`,
        `<p>Your account is ready. Start exploring courses from instructors around the world.</p>`,
      );
    case 'password-reset':
      return layout(
        'Reset your password',
        `<p>Click the button below to choose a new password. This link expires soon.</p>
         <p><a href="${escape(context.resetUrl)}"
               style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">
               Reset password</a></p>`,
      );
    case 'generic':
    default:
      return layout(
        escape(context.title ?? 'Notification'),
        `<p>${escape(context.message ?? '')}</p>`,
      );
  }
}
