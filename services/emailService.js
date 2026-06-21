const nodemailer = require("nodemailer");

let transporter;

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }[character]));

const formatPrice = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const getTransporter = () => {
  if (transporter) return transporter;

  const port = Number(process.env.SMTP_PORT || 587);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return transporter;
};

const emailIsConfigured = () =>
  Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
  );

exports.emailIsConfigured = emailIsConfigured;

exports.verifyEmailConnection = async () => {
  if (!emailIsConfigured()) {
    console.warn(
      "Email disabled: add SMTP_HOST, SMTP_USER, and SMTP_PASS to .env to send confirmations."
    );
    return { configured: false };
  }

  try {
    await getTransporter().verify();
    console.log("SMTP connection verified. Confirmation emails are enabled.");
    return { configured: true, verified: true };
  } catch (error) {
    console.error("SMTP verification failed:", error.message);
    return { configured: true, verified: false, error };
  }
};

const buildEmail = ({ title, intro, details, closing }) => {
  const detailRows = details
    .filter((detail) => detail.value)
    .map(
      (detail) => `
        <tr>
          <td style="padding:10px 12px;color:#64748b;border-bottom:1px solid #e2e8f0;">
            ${escapeHtml(detail.label)}
          </td>
          <td style="padding:10px 12px;color:#0f172a;font-weight:700;border-bottom:1px solid #e2e8f0;">
            ${escapeHtml(detail.value)}
          </td>
        </tr>`
    )
    .join("");

  return `
    <!doctype html>
    <html>
      <body style="margin:0;background:#f1f5f9;font-family:Arial,sans-serif;color:#0f172a;">
        <div style="max-width:620px;margin:32px auto;background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 12px 35px rgba(15,23,42,.12);">
          <div style="padding:28px;background:linear-gradient(135deg,#0891b2,#2563eb);color:#ffffff;">
            <div style="font-size:14px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;">CarHub</div>
            <h1 style="margin:8px 0 0;font-size:28px;">${escapeHtml(title)}</h1>
          </div>
          <div style="padding:28px;">
            <p style="margin:0 0 20px;line-height:1.7;color:#334155;">${escapeHtml(intro)}</p>
            <table style="width:100%;border-collapse:collapse;background:#f8fafc;border-radius:12px;overflow:hidden;">
              ${detailRows}
            </table>
            <p style="margin:22px 0 0;line-height:1.7;color:#334155;">${escapeHtml(closing)}</p>
          </div>
        </div>
      </body>
    </html>`;
};

const sendEmail = async ({ to, subject, html }) => {
  if (!emailIsConfigured()) {
    console.warn("Email skipped: SMTP settings are not configured.");
    return {
      sent: false,
      skipped: true,
      reason: "Email server is not configured.",
    };
  }

  try {
    const info = await getTransporter().sendMail({
      from: process.env.EMAIL_FROM || `"CarHub" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    });
    console.log("Confirmation email sent:", info.messageId);
    return { sent: true, messageId: info.messageId };
  } catch (error) {
    console.error("Unable to send confirmation email:", error.message);
    return { sent: false, error };
  }
};

exports.sendCarListedEmail = ({ user, car }) =>
  sendEmail({
    to: user.email,
    subject: `CarHub: ${car.carName} is now listed`,
    html: buildEmail({
      title: "Car listing confirmed",
      intro: `Hello ${user.fullname}, your car has been successfully listed for sale.`,
      details: [
        { label: "Car", value: car.carName },
        { label: "Brand", value: car.brand },
        { label: "Model", value: car.model },
        { label: "Body type", value: car.bodyType },
        { label: "Fuel type", value: car.fuelType },
        { label: "Listed price", value: formatPrice(car.rate) },
      ],
      closing: "We will keep this listing in your CarHub registrations until it is sold.",
    }),
  });

exports.sendCarPurchasedEmail = ({ user, car, paymentMethod }) =>
  sendEmail({
    to: user.email,
    subject: `CarHub: Purchase confirmed for ${car.carName}`,
    html: buildEmail({
      title: "Car purchase confirmed",
      intro: `Hello ${user.fullname}, congratulations! Your car purchase has been completed successfully.`,
      details: [
        { label: "Car", value: car.carName },
        { label: "Brand", value: car.brand },
        { label: "Model", value: car.model },
        { label: "Body type", value: car.bodyType },
        { label: "Fuel type", value: car.fuelType },
        { label: "Purchase price", value: formatPrice(car.rate) },
        { label: "Payment method", value: paymentMethod },
      ],
      closing: "You can review this purchase from My Registrations in CarHub.",
    }),
  });

exports.sendServiceBookedEmail = ({ user, booking }) =>
  sendEmail({
    to: user.email,
    subject: `CarHub: ${booking.serviceType} booked for ${booking.date}`,
    html: buildEmail({
      title: "Service booking confirmed",
      intro: `Hello ${user.fullname}, your service booking has been confirmed.`,
      details: [
        { label: "Service", value: booking.serviceType },
        { label: "Date", value: booking.date },
        { label: "Location", value: booking.location },
        { label: "Wash type", value: booking.washType },
      ],
      closing: "Please keep this email for your booking reference. We look forward to serving you.",
    }),
  });
