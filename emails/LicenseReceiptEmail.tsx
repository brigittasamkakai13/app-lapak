export interface LicenseReceiptEmailProps {
  buyerName: string;
  buyerEmail: string;
  appTitle: string;
  appSlug: string;
  invoiceNumber: string;
  licenseKey: string;
  amountTotalFormatted: string;
  validityLabel: string;
  launchUrl: string;
  paidAtFormatted: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderLicenseReceiptEmailHtml(props: LicenseReceiptEmailProps): string {
  const buyerName = escapeHtml(props.buyerName);
  const appTitle = escapeHtml(props.appTitle);
  const invoiceNumber = escapeHtml(props.invoiceNumber);
  const licenseKey = escapeHtml(props.licenseKey);
  const amountTotal = escapeHtml(props.amountTotalFormatted);
  const validityLabel = escapeHtml(props.validityLabel);
  const paidAt = escapeHtml(props.paidAtFormatted);
  const launchUrl = encodeURI(props.launchUrl);

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Lisensi Aktif: ${appTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#FFFDF9;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#2B1B22;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;background-color:#FFFDF9;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #FAD2DC;border-radius:24px;overflow:hidden;">
          <tr>
            <td style="background-color:#FFE8EE;padding:28px 32px;border-bottom:1px solid #FAD2DC;">
              <div style="font-size:18px;font-weight:800;color:#2B1B22;letter-spacing:-0.02em;">AppLapak</div>
              <h1 style="margin:12px 0 4px;font-size:22px;font-weight:700;color:#2B1B22;">Full Version Kamu Sudah Aktif</h1>
              <p style="margin:0;font-size:14px;color:#8C6D78;">Halo ${buyerName}, pembayaran digital untuk ${appTitle} telah lunas.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;">
              <div style="background-color:#D1FAE5;border-radius:16px;padding:18px 20px;text-align:center;margin-bottom:24px;">
                <div style="font-size:12px;font-weight:600;color:#065F46;margin-bottom:6px;">KODE LISENSI AKTIF</div>
                <div style="font-family:monospace;font-size:22px;font-weight:700;color:#065F46;letter-spacing:0.08em;">${licenseKey}</div>
              </div>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;border-collapse:collapse;">
                <tr>
                  <td style="padding:8px 0;color:#8C6D78;border-bottom:1px solid #FAD2DC;">Nomor Invoice</td>
                  <td align="right" style="padding:8px 0;font-weight:600;color:#2B1B22;border-bottom:1px solid #FAD2DC;">${invoiceNumber}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;color:#8C6D78;border-bottom:1px solid #FAD2DC;">Aplikasi</td>
                  <td align="right" style="padding:8px 0;font-weight:600;color:#2B1B22;border-bottom:1px solid #FAD2DC;">${appTitle}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;color:#8C6D78;border-bottom:1px solid #FAD2DC;">Masa Berlaku</td>
                  <td align="right" style="padding:8px 0;font-weight:600;color:#2B1B22;border-bottom:1px solid #FAD2DC;">${validityLabel}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;color:#8C6D78;border-bottom:1px solid #FAD2DC;">Tanggal Bayar</td>
                  <td align="right" style="padding:8px 0;font-weight:600;color:#2B1B22;border-bottom:1px solid #FAD2DC;">${paidAt}</td>
                </tr>
                <tr>
                  <td style="padding:12px 0;color:#2B1B22;font-weight:700;">Total Dibayar</td>
                  <td align="right" style="padding:12px 0;font-weight:800;color:#D92B4B;">${amountTotal}</td>
                </tr>
              </table>

              <div style="margin-top:28px;text-align:center;">
                <a href="${launchUrl}" style="display:inline-block;background-color:#D92B4B;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:14px 28px;border-radius:9999px;">
                  Buka Full Aplikasi Sekarang
                </a>
              </div>

              <p style="margin:24px 0 0;font-size:12px;color:#8C6D78;line-height:1.6;">
                Progres kerja yang kamu buat saat Mode Demo otomatis tersimpan dan terbawa ke Full Version. Lisensi mendukung hingga 2 perangkat aktif secara bersamaan.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function LicenseReceiptEmail(props: LicenseReceiptEmailProps) {
  return {
    subject: `Lisensi Full Version Aktif — ${props.appTitle} (${props.invoiceNumber})`,
    html: renderLicenseReceiptEmailHtml(props),
  };
}
