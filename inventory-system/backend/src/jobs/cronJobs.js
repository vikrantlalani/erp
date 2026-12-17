const cron = require('node-cron');
const Inventory = require('../models/Inventory');
const Lead = require('../models/Lead');
const { sendEmail, sendDripEmail, sendWhatsAppMessage } = require('./alertService');
const logger = require('../config/logger');

function registerCronJobs(io) {
  // 1. Low stock scan — Daily 9:00 AM IST
  cron.schedule(
    '0 9 * * *',
    async () => {
      try {
        const lowItems = await Inventory.find({ $expr: { $lte: ['$quantity', '$minStock'] } }).populate('productId');
        if (lowItems.length > 0) {
          const summary = lowItems
            .map((i) => `${i.productId?.name || 'Unknown'} (${i.locationName}): ${i.quantity} left`)
            .join('\n');
          await sendEmail({
            to: process.env.OWNER_EMAIL || 'admin@lalanicomputers.com',
            subject: `Lalani Computers: ${lowItems.length} Low-Stock Alerts`,
            text: summary
          });
          await sendWhatsAppMessage(process.env.OWNER_WHATSAPP_PHONE, `Low Stock Alert (${lowItems.length} items):\n${summary}`);
          if (io) io.emit('low-stock:batch', lowItems);
        }
      } catch (err) {
        logger.error(`Low stock cron error: ${err.message}`);
      }
    },
    { timezone: 'Asia/Kolkata' }
  );

  // 2. Email drip — Daily 10:30 AM IST
  cron.schedule(
    '30 10 * * *',
    async () => {
      try {
        const leads = await Lead.find({
          stage: { $in: ['NEW', 'CONTACTED', 'QUALIFIED'] },
          emailSequenceStep: { $lt: 4 }
        });
        for (const lead of leads) {
          await sendDripEmail(lead);
          lead.emailSequenceStep += 1;
          lead.lastContactedAt = new Date();
          await lead.save();
        }
      } catch (err) {
        logger.error(`Email drip cron error: ${err.message}`);
      }
    },
    { timezone: 'Asia/Kolkata' }
  );

  // 3. Score recalculation — Every 6 hours
  cron.schedule('0 */6 * * *', async () => {
    try {
      const leads = await Lead.find();
      for (const lead of leads) {
        lead.calculateScore();
        await lead.save();
      }
      logger.info(`Recalculated scores for ${leads.length} leads`);
    } catch (err) {
      logger.error(`Score recalc cron error: ${err.message}`);
    }
  });

  // 4. WhatsApp follow-up — Mon/Wed/Fri 11:00 AM IST
  cron.schedule(
    '0 11 * * 1,3,5',
    async () => {
      try {
        const hotLeads = await Lead.find({
          score: { $gte: 70 },
          stage: { $in: ['NEW', 'CONTACTED', 'QUALIFIED'] }
        });
        for (const lead of hotLeads) {
          await sendWhatsAppMessage(
            lead.phone,
            `Hi ${lead.name}, Lalani Computers here! Ready to finalize your hardware quote?`
          );
        }
      } catch (err) {
        logger.error(`WhatsApp follow-up cron error: ${err.message}`);
      }
    },
    { timezone: 'Asia/Kolkata' }
  );

  logger.info('All cron jobs registered');
}

module.exports = registerCronJobs;

