const nodemailer = require('nodemailer');
const handlebars = require('handlebars');
const axios = require('axios');
const logger = require('../config/logger');

let transporter = null;
if (process.env.NODEMAILER_USER && process.env.NODEMAILER_PASS) {
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.NODEMAILER_USER,
      pass: process.env.NODEMAILER_PASS
    }
  });
}

const dripTemplates = [
  'Hi {{name}}, thanks for reaching out to Lalani Computers! Let us know your exact hardware requirements.',
  'Hi {{name}}, following up on your {{company}} inquiry — we have fresh stock on GPUs, CPUs, and workstations.',
  'Hi {{name}}, we can offer special B2B pricing for your estimated budget of ₹{{estimatedBudget}}.',
  'Hi {{name}}, final check-in from Lalani Computers. Reply anytime if you would like a custom quote!'
];

async function sendEmail({ to, subject, html, text }) {
  if (!transporter) {
    logger.info(`[Email Mock] To: ${to} | Subject: ${subject}`);
    return { mocked: true, to, subject };
  }
  const info = await transporter.sendMail({
    from: `"Lalani Computers" <${process.env.NODEMAILER_USER}>`,
    to,
    subject,
    text,
    html
  });
  logger.info(`Email sent to ${to}: ${info.messageId}`);
  return info;
}

async function sendDripEmail(lead) {
  const step = Math.min(lead.emailSequenceStep, dripTemplates.length - 1);
  const template = handlebars.compile(dripTemplates[step]);
  const body = template({
    name: lead.name,
    company: lead.company || 'IT setup',
    estimatedBudget: (lead.estimatedBudget || 0).toLocaleString('en-IN')
  });
  return sendEmail({
    to: lead.email,
    subject: `Lalani Computers — Follow-up #${step + 1}`,
    text: body,
    html: `<p>${body}</p>`
  });
}

async function sendWhatsAppMessage(to, message) {
  const token = process.env.WHATSAPP_CLOUD_API_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneId || !to) {
    logger.info(`[WhatsApp Mock] To: ${to || 'OWNER'} | Message: ${message}`);
    return { mocked: true, to, message };
  }

  const url = `https://graph.facebook.com/v19.0/${phoneId}/messages`;
  const res = await axios.post(
    url,
    {
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body: message }
    },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    }
  );
  logger.info(`WhatsApp message sent to ${to}`);
  return res.data;
}

module.exports = { sendEmail, sendDripEmail, sendWhatsAppMessage };

