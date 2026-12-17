const express = require('express');
const Agreement = require('../models/Agreement');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = status && status !== 'ALL' ? { status } : {};
    const agreements = await Agreement.find(filter).populate('customerId').sort({ createdAt: -1 });
    res.json(agreements);
  } catch (err) {
    next(err);
  }
});

router.post('/', protect, async (req, res, next) => {
  try {
    const agreement = await Agreement.create(req.body);
    await agreement.populate('customerId');
    res.status(201).json(agreement);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', protect, async (req, res, next) => {
  try {
    const agreement = await Agreement.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true }
    ).populate('customerId');
    if (!agreement) return res.status(404).json({ error: 'Agreement not found' });
    res.json(agreement);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

