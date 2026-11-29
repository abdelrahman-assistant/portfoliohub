// Transactional email via Resend (https://resend.com).
//
// Configured through env:
//   RESEND_API_KEY     — API key (Sending access is enough)
//   RESEND_FROM_EMAIL  — verified sender address
//   RESEND_FROM_NAME   — display name for that address
//
// When the key or the sender is missing the message is only written to the
// server log, so dev and unconfigured deployments keep working exactly as
// before (the verification link is still usable from the log).

const RESEND_ENDPOINT = 'https://api.resend.com/emails'

export interface SendEmailInput {
  to: string
  subject: string
  html: string
  text: string
  replyTo?: string
}

function fromAddress(): string | null {
  const email = (process.env.RESEND_FROM_EMAIL || '').trim()
  if (!email) return null
  const name = (process.env.RESEND_FROM_NAME || '').trim()
  return name ? `${name} <${email}>` : email
}

export function isEmailConfigured(): boolean {
  return Boolean((process.env.RESEND_API_KEY || '').trim() && fromAddress())
}

/** Send one transactional email. Returns false when email is not configured. */
export async function sendEmail(input: SendEmailInput): Promise<boolean> {
  const key = (process.env.RESEND_API_KEY || '').trim()
  const from = fromAddress()
  if (!key || !from) {
    console.log(`[email:log-only] to=${input.to} subject=${input.subject}`)
    return false
  }

  const payload: Record<string, unknown> = {
    from,
    to: [input.to],
    subject: input.subject,
    html: input.html,
    text: input.text,
  }
  if (input.replyTo) payload.reply_to = input.replyTo

  const res = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`resend ${res.status}: ${detail.slice(0, 300)}`)
  }
  return true
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function appName(): string {
  return (process.env.NEXT_PUBLIC_APP_NAME || 'PortfolioHub').trim()
}

export async function sendVerifyEmail(
  to: string,
  displayName: string,
  verifyUrl: string,
): Promise<void> {
  const name = appName()
  const safeName = escapeHtml(displayName || '')
  const safeUrl = escapeHtml(verifyUrl)

  const subject = `أكد إيميلك · Confirm your ${name} email`
  const text = [
    `أهلاً ${displayName || ''},`,
    '',
    `اضغط الرابط ده لتأكيد إيميلك على ${name}:`,
    verifyUrl,
    '',
    `Hi ${displayName || ''},`,
    '',
    `Confirm your ${name} email address:`,
    verifyUrl,
    '',
    'لو مش إنت اللي سجلت، تجاهل الرسالة دي.',
    "If you didn't sign up, you can ignore this email.",
  ].join('\n')

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="margin:0;padding:24px;background:#f6f6f7;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#111">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:32px">
      <tr><td>
        <p style="margin:0 0 8px;font-size:14px;color:#666">${escapeHtml(name)}</p>
        <h1 style="margin:0 0 16px;font-size:22px;line-height:1.4">أكد إيميلك</h1>
        <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#333">
          أهلاً ${safeName}، اضغط الزرار ده لتأكيد إيميلك وتفعيل حسابك.
        </p>
        <p style="margin:0 0 24px">
          <a href="${safeUrl}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:15px">
            تأكيد الإيميل
          </a>
        </p>
        <p style="margin:0 0 8px;font-size:13px;color:#666;direction:ltr;text-align:left">
          Confirm your ${escapeHtml(name)} email address.
        </p>
        <p style="margin:0 0 24px;font-size:12px;color:#888;word-break:break-all;direction:ltr;text-align:left">
          ${safeUrl}
        </p>
        <hr style="border:none;border-top:1px solid #eee;margin:0 0 16px" />
        <p style="margin:0;font-size:12px;color:#888">
          لو مش إنت اللي سجلت، تجاهل الرسالة دي.<br />
          If you didn't sign up, you can ignore this email.
        </p>
      </td></tr>
    </table>
  </body>
</html>`

  await sendEmail({ to, subject, html, text })
}
