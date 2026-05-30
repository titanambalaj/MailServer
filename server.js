import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

const logsDir = path.join(__dirname, 'logs');
const submissionsFile = path.join(logsDir, 'submissions.json');

if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

if (!fs.existsSync(submissionsFile)) {
  fs.writeFileSync(submissionsFile, '[]', 'utf8');
}

app.use(helmet());

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN || '*'
}));

app.use(express.json({ limit: '200kb' }));
app.use(express.urlencoded({ extended: true }));

const limiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Çok fazla deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.'
  }
});

app.use('/api/', limiter);

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 465),
  secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

function sanitize(value = '') {
  return String(value).replace(/[<>]/g, '').trim();
}

function isValidPhone(phone = '') {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function isValidEmail(email = '') {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function saveSubmission(record) {
  const existing = JSON.parse(fs.readFileSync(submissionsFile, 'utf8'));
  existing.unshift(record);
  fs.writeFileSync(
    submissionsFile,
    JSON.stringify(existing.slice(0, 1000), null, 2),
    'utf8'
  );
}

function renderAdminEmail(data) {
  return `
  <!DOCTYPE html>
  <html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Yeni Teklif Talebi</title>
  </head>
  <body style="margin:0;padding:0;background:#f5f3ef;font-family:Arial,Helvetica,sans-serif;color:#1f2933;">
    <div style="width:100%;background:#f5f3ef;padding:32px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:680px;margin:0 auto;border-collapse:collapse;">
        <tr>
          <td style="padding:0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#ffffff;border:1px solid #e4ddd4;border-radius:18px;overflow:hidden;">
              <tr>
                <td style="padding:0;background:#252a2d;">
                  <div style="padding:14px 28px;border-bottom:3px solid #0f6b68;">
                    <img src="img\titan-favicon.png" style="width: 150px;">
                  </div>
                  <div style="padding:24px 28px 26px;">
                    <div style="display:inline-block;font-size:12px;line-height:1;padding:8px 10px;border-radius:999px;background:#ffffff14;color:#dbe7e5;letter-spacing:0.06em;text-transform:uppercase;">
                      Web Form Bildirimi
                    </div>
                    <h1 style="margin:16px 0 8px;font-size:28px;line-height:1.25;color:#ffffff;font-weight:700;">
                      Yeni teklif talebi alındı
                    </h1>
                    <p style="margin:0;font-size:15px;line-height:1.7;color:#d6dddb;">
                      Web sitesi teklif formu üzerinden yeni bir müşteri talebi iletildi.
                    </p>
                  </div>
                </td>
              </tr>

              <tr>
                <td style="padding:28px 28px 10px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0 12px;">
                    <tr>
                      <td width="50%" valign="top" style="padding-right:6px;">
                        <div style="background:#f8f6f2;border:1px solid #e7e0d8;border-radius:14px;padding:14px 16px;">
                          <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#7c807f;margin-bottom:6px;">Ad Soyad</div>
                          <div style="font-size:15px;line-height:1.6;color:#1f2933;font-weight:600;">${data.name}</div>
                        </div>
                      </td>
                      <td width="50%" valign="top" style="padding-left:6px;">
                        <div style="background:#f8f6f2;border:1px solid #e7e0d8;border-radius:14px;padding:14px 16px;">
                          <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#7c807f;margin-bottom:6px;">Firma Adı</div>
                          <div style="font-size:15px;line-height:1.6;color:#1f2933;font-weight:600;">${data.company}</div>
                        </div>
                      </td>
                    </tr>

                    <tr>
                      <td width="50%" valign="top" style="padding-right:6px;">
                        <div style="background:#f8f6f2;border:1px solid #e7e0d8;border-radius:14px;padding:14px 16px;">
                          <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#7c807f;margin-bottom:6px;">Telefon</div>
                          <div style="font-size:15px;line-height:1.6;font-weight:600;">
                            <a href="tel:${data.phone}" style="color:#0f6b68;text-decoration:none;">${data.phone}</a>
                          </div>
                        </div>
                      </td>
                      <td width="50%" valign="top" style="padding-left:6px;">
                        <div style="background:#f8f6f2;border:1px solid #e7e0d8;border-radius:14px;padding:14px 16px;">
                          <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#7c807f;margin-bottom:6px;">E-posta</div>
                          <div style="font-size:15px;line-height:1.6;font-weight:600;color:#1f2933;">
                            ${data.email ? `<a href="mailto:${data.email}" style="color:#0f6b68;text-decoration:none;">${data.email}</a>` : '-'}
                          </div>
                        </div>
                      </td>
                    </tr>

                    <tr>
                      <td width="50%" valign="top" style="padding-right:6px;">
                        <div style="background:#f8f6f2;border:1px solid #e7e0d8;border-radius:14px;padding:14px 16px;">
                          <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#7c807f;margin-bottom:6px;">İlgilenilen Ürün</div>
                          <div style="font-size:15px;line-height:1.6;color:#1f2933;font-weight:600;">${data.product}</div>
                        </div>
                      </td>
                      <td width="50%" valign="top" style="padding-left:6px;">
                        <div style="background:#f8f6f2;border:1px solid #e7e0d8;border-radius:14px;padding:14px 16px;">
                          <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#7c807f;margin-bottom:6px;">Tahmini Adet</div>
                          <div style="font-size:15px;line-height:1.6;color:#1f2933;font-weight:600;">${data.quantity}</div>
                        </div>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>

              <tr>
                <td style="padding:6px 28px 0;">
                  <div style="background:#fcfbf9;border:1px solid #e7e0d8;border-radius:14px;padding:18px 18px 16px;">
                    <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#7c807f;margin-bottom:8px;">Mesaj</div>
                    <div style="font-size:15px;line-height:1.8;color:#37414b;">
                      ${data.message ? data.message : 'Müşteri ek mesaj iletmedi.'}
                    </div>
                  </div>
                </td>
              </tr>

              <tr>
                <td style="padding:18px 28px 30px;">
                  <div style="background:#f1f5f4;border-radius:14px;padding:14px 16px;color:#5c666d;font-size:13px;line-height:1.8;border:1px solid #dde5e3;">
                    <strong style="color:#252a2d;">Kaynak:</strong> Web sitesi teklif formu<br>
                    <strong style="color:#252a2d;">Tarih:</strong> ${new Date(data.createdAt).toLocaleString('tr-TR')}<br>
                    <strong style="color:#252a2d;">IP:</strong> ${data.ip}
                  </div>
                </td>
              </tr>
            </table>

            <div style="padding:14px 4px 0;text-align:center;font-size:12px;line-height:1.6;color:#8b8b86;">
              Titan Ambalaj • Web form bildirim sistemi
            </div>
          </td>
        </tr>
      </table>
    </div>
  </body>
  </html>`;
}

function renderCustomerThankYouEmail(data) {
  return `
  <!DOCTYPE html>
  <html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Talebiniz Alındı</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f1eb;font-family:Arial,sans-serif;color:#1f2937;">
    <div style="max-width:680px;margin:0 auto;padding:32px 16px;">
      <div style="background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e5e7eb;box-shadow:0 10px 30px rgba(0,0,0,0.06);">
        <div style="background:#0f766e;padding:24px 28px;color:#ffffff;">
          <div style="font-size:13px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.85;">Titan Ambalaj</div>
          <h1 style="margin:8px 0 0;font-size:28px;line-height:1.2;">Talebiniz tarafımıza ulaştı</h1>
        </div>

        <div style="padding:28px;line-height:1.7;">
          <p style="margin:0 0 16px;">Sayın ${data.name || 'Yetkili'},</p>
          <p style="margin:0 0 16px;">Titan Ambalaj web sitesi üzerinden iletmiş olduğunuz teklif talebiniz başarıyla alınmıştır.</p>
          <p style="margin:0 0 16px;">Talebiniz ilgili ekibimiz tarafından incelenecek ve en kısa sürede sizinle iletişime geçilecektir.</p>

          <div style="margin:24px 0;padding:16px 18px;background:#f8fafc;border-radius:12px;font-size:14px;color:#475569;">
            <strong>Firma:</strong> ${data.company}<br>
            <strong>Ürün:</strong> ${data.product}<br>
            <strong>Tahmini Adet:</strong> ${data.quantity}
          </div>

          <p style="margin:0 0 16px;">Ek bilgi paylaşmak isterseniz bu e-postayı yanıtlayabilirsiniz.</p>
          <p style="margin:0;">Saygılarımızla,<br><strong>Titan Ambalaj</strong></p>
        </div>
      </div>
    </div>
  </body>
  </html>`;
}

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Titan form backend çalışıyor.'
  });
});

app.get('/health', async (req, res) => {
  try {
    await transporter.verify();
    res.json({
      success: true,
      message: 'Server çalışıyor, SMTP bağlantısı hazır.'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'SMTP bağlantısı başarısız.',
      error: error.message
    });
  }
});

app.post('/api/teklif', async (req, res) => {
  try {
    if (req.body.website) {
      return res.status(400).json({
        success: false,
        message: 'Geçersiz istek.'
      });
    }

    const formStartedAt = Number(req.body.formStartedAt || 0);

    if (!formStartedAt || Date.now() - formStartedAt < 3000) {
      return res.status(400).json({
        success: false,
        message: 'Form çok hızlı gönderildi. Lütfen tekrar deneyin.'
      });
    }

    const payload = {
      name: sanitize(req.body.name),
      company: sanitize(req.body.company),
      phone: sanitize(req.body.phone),
      email: sanitize(req.body.email),
      product: sanitize(req.body.product),
      quantity: sanitize(req.body.quantity),
      message: sanitize(req.body.message),
      createdAt: new Date().toISOString(),
      ip: req.headers['x-forwarded-for']?.split(',')[0] || req.socket.remoteAddress || 'unknown'
    };

    if (!payload.name || !payload.company || !payload.phone || !payload.product || !payload.quantity) {
      return res.status(400).json({
        success: false,
        message: 'Lütfen zorunlu alanları doldurun.'
      });
    }

    if (!isValidPhone(payload.phone)) {
      return res.status(400).json({
        success: false,
        message: 'Telefon numarası geçerli görünmüyor.'
      });
    }

    if (!isValidEmail(payload.email)) {
      return res.status(400).json({
        success: false,
        message: 'E-posta adresi geçerli görünmüyor.'
      });
    }

    saveSubmission(payload);

    await transporter.sendMail({
      from: `"${process.env.MAIL_FROM_NAME}" <${process.env.MAIL_FROM_EMAIL}>`,
      to: process.env.MAIL_TO,
      subject: `Yeni Teklif Talebi | ${payload.company}`,
      replyTo: payload.email || process.env.MAIL_FROM_EMAIL,
      html: renderAdminEmail(payload),
      text:
        `Yeni teklif talebi\n\n` +
        `Ad Soyad: ${payload.name}\n` +
        `Firma: ${payload.company}\n` +
        `Telefon: ${payload.phone}\n` +
        `E-posta: ${payload.email || '-'}\n` +
        `Ürün: ${payload.product}\n` +
        `Tahmini Adet: ${payload.quantity}\n` +
        `Mesaj: ${payload.message || '-'}\n` +
        `Tarih: ${payload.createdAt}`
    });

    if (payload.email) {
      await transporter.sendMail({
        from: `"${process.env.MAIL_FROM_NAME}" <${process.env.MAIL_FROM_EMAIL}>`,
        to: payload.email,
        subject: 'Titan Ambalaj | Teklif talebiniz alınmıştır',
        replyTo: process.env.MAIL_FROM_EMAIL,
        html: renderCustomerThankYouEmail(payload),
        text:
          `Sayın ${payload.name || 'Yetkili'}, ` +
          `teklif talebiniz tarafımıza ulaşmıştır. ` +
          `En kısa sürede sizinle iletişime geçeceğiz. Titan Ambalaj`
      });
    }

    return res.json({
      success: true,
      message: 'Talebiniz başarıyla alındı. En kısa sürede sizinle iletişime geçeceğiz.'
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Sistemsel bir hata oluştu. Lütfen tekrar deneyin.',
      error: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`Titan form backend listening on port ${PORT}`);
});