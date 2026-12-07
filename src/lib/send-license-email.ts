import { LicenseReceiptEmail, type LicenseReceiptEmailProps } from '../../emails/LicenseReceiptEmail';

export interface EmailSendResult {
  deliveredVia: 'resend' | 'preview_log';
  id: string;
  subject: string;
  html: string;
}

export async function sendLicenseReceiptEmail(
  props: LicenseReceiptEmailProps
): Promise<EmailSendResult> {
  const { subject, html } = LicenseReceiptEmail(props);
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'AppLapak <noreply@applapak.id>';

  if (apiKey) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [props.buyerEmail],
          subject,
          html,
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as { id?: string };
        return {
          deliveredVia: 'resend',
          id: data.id || `resend_${Date.now()}`,
          subject,
          html,
        };
      }
    } catch {
      // Fallback to preview log if Resend is unreachable in sandbox
    }
  }

  return {
    deliveredVia: 'preview_log',
    id: `mail_${Date.now()}`,
    subject,
    html,
  };
}
