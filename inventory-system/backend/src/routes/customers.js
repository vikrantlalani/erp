const express = require('express');
const Customer = require('../models/Customer');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, async (req, res, next) => {
  try {
    const { kycStatus, search } = req.query;
    const filter = {};
    if (kycStatus && kycStatus !== 'ALL') filter.kycStatus = kycStatus;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }
    const customers = await Customer.find(filter).sort({ createdAt: -1 });
    res.json(customers);
  } catch (err) {
    next(err);
  }
});

router.post('/', protect, async (req, res, next) => {
  try {
    const customer = await Customer.create(req.body);
    res.status(201).json(customer);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/kyc', protect, async (req, res, next) => {
  try {
    const { kycStatus, kycType, kycNumber } = req.body;
    const customer = await Customer.findByIdAndUpdate(
      req.params.id,
      { ...(kycStatus && { kycStatus }), ...(kycType && { kycType }), ...(kycNumber && { kycNumber }) },
      { new: true }
    );
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    res.json(customer);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', protect, async (req, res, next) => {
  try {
    const customer = await Customer.findByIdAndDelete(req.params.id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    res.json({ message: 'Customer deleted', id: req.params.id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

