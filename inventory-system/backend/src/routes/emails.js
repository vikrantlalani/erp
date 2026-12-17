const express = require('express');
const Lead = require('../models/Lead');
const { sendDripEmail } = require('../jobs/alertService');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/status', protect, async (req, res, next) => {
  try {
    const stats = await Lead.aggregate([
      { $group: { _id: '$emailSequenceStep', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);
    res.json({ configured: Boolean(process.env.NODEMAILER_USER), sequenceBreakdown: stats });
  } catch (err) {
    next(err);
  }
});

router.post('/trigger-drip', protect, async (req, res, next) => {
  try {
    const leads = await Lead.find({
      stage: { $in: ['NEW', 'CONTACTED', 'QUALIFIED'] },
      emailSequenceStep: { $lt: 4 }
    });
    let sent = 0;
    for (const lead of leads) {
      await sendDripEmail(lead);
      lead.emailSequenceStep += 1;
      lead.lastContactedAt = new Date();
      await lead.save();
      sent += 1;
    }
    res.json({ message: `Processed drip sequence for ${sent} leads`, sent });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

