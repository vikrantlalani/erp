const express = require('express');
const Maintenance = require('../models/Maintenance');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, async (req, res, next) => {
  try {
    const { status, srn } = req.query;
    const filter = {};
    if (status && status !== 'ALL') filter.status = status;
    if (srn) filter.srn = srn.toUpperCase();
    const records = await Maintenance.find(filter).populate('customerId').sort({ serviceDate: -1 });
    res.json(records);
  } catch (err) {
    next(err);
  }
});

router.post('/', protect, async (req, res, next) => {
  try {
    const record = await Maintenance.create(req.body);
    await record.populate('customerId');
    res.status(201).json(record);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', protect, async (req, res, next) => {
  try {
    const { status, resolution } = req.body;
    const record = await Maintenance.findByIdAndUpdate(
      req.params.id,
      { ...(status && { status }), ...(resolution !== undefined && { resolution }) },
      { new: true }
    ).populate('customerId');
    if (!record) return res.status(404).json({ error: 'Maintenance record not found' });
    res.json(record);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

