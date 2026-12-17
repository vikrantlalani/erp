const express = require('express');
const Lead = require('../models/Lead');
const { protect } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');

const router = express.Router();

router.get('/', protect, async (req, res, next) => {
  try {
    const { stage, minScore, search } = req.query;
    const filter = {};
    if (stage && stage !== 'ALL') filter.stage = stage;
    if (minScore) filter.score = { $gte: Number(minScore) };
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }
    const leads = await Lead.find(filter).sort({ score: -1, createdAt: -1 });
    res.json(leads);
  } catch (err) {
    next(err);
  }
});

router.post('/', protect, validate(schemas.lead), async (req, res, next) => {
  try {
    const lead = await Lead.create(req.body);
    res.status(201).json(lead);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/stage', protect, validate(schemas.leadStage), async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id);
    if (!lead) return res.status(404).json({ error: 'Lead not found' });
    lead.stage = req.body.stage;
    lead.lastContactedAt = new Date();
    await lead.save();
    res.json(lead);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/note', protect, validate(schemas.leadNote), async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id);
    if (!lead) return res.status(404).json({ error: 'Lead not found' });
    lead.notes.push({
      text: req.body.text,
      author: req.user?.name || 'Sales Team'
    });
    lead.lastContactedAt = new Date();
    await lead.save();
    res.json(lead);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', protect, async (req, res, next) => {
  try {
    const lead = await Lead.findByIdAndDelete(req.params.id);
    if (!lead) return res.status(404).json({ error: 'Lead not found' });
    res.json({ message: 'Lead deleted', id: req.params.id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

