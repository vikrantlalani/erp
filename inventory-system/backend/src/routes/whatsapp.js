const express = require('express');
const { sendWhatsAppMessage } = require('../jobs/alertService');
const { protect } = require('../middleware/auth');
const logger = require('../config/logger');

const router = express.Router();

// Meta WhatsApp Webhook verification
router.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === (process.env.WHATSAPP_VERIFY_TOKEN || 'lalani_verify_token')) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// Meta WhatsApp incoming webhook
router.post('/webhook', (req, res) => {
  logger.info(`WhatsApp webhook event received: ${JSON.stringify(req.body)}`);
  res.sendStatus(200);
});

router.post('/send', protect, async (req, res, next) => {
  try {
    const { to, message } = req.body;
    if (!message) return res.status(400).json({ error: 'Message is required' });
    const result = await sendWhatsAppMessage(to, message);
    res.json({ success: true, result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

