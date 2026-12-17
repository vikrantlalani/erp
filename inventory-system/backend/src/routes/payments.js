const express = require('express');
const Payment = require('../models/Payment');
const SaleOrder = require('../models/SaleOrder');
const { protect } = require('../middleware/auth');

const router = express.Router();

async function syncOrderPaymentStatus(orderNumber) {
  try {
    const ord = String(orderNumber || '').trim().toUpperCase();
    if (!ord) return;
    const order = await SaleOrder.findOne({ orderNumber: ord });
    if (!order) return;
    const payments = await Payment.find({ orderNumber: ord });
    const paidSum = payments.reduce((s, p) => {
      if (p.status === 'PAID') return s + (Number(p.paidAmount) > 0 ? Number(p.paidAmount) : Number(p.amount) || 0);
      if (p.status === 'PARTIAL') return s + (Number(p.paidAmount) || 0);
      return s;
    }, 0);
    const total = Number(order.totalAmount) || 0;
    const nextStatus = paidSum >= total - 0.01 && total > 0 ? 'PAID' : (paidSum > 0.005 ? 'PARTIAL' : 'PENDING');
    if (order.paymentStatus !== nextStatus) {
      order.paymentStatus = nextStatus;
      await order.save();
    }
  } catch { /* non-fatal */ }
}

router.get('/', protect, async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = status && status !== 'ALL' ? { status } : {};
    const payments = await Payment.find(filter).populate('customerId').sort({ createdAt: -1 });
    res.json(payments);
  } catch (err) {
    next(err);
  }
});

router.post('/', protect, async (req, res, next) => {
  try {
    const payment = await Payment.create({
      ...req.body,
      paidAt: req.body.status === 'PAID' ? new Date() : null
    });
    await payment.populate('customerId');
    await syncOrderPaymentStatus(payment.orderNumber);
    res.status(201).json(payment);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', protect, async (req, res, next) => {
  try {
    const { status, paidAmount } = req.body;
    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ error: 'Payment not found' });
    if (status) payment.status = status;
    if (paidAmount !== undefined) payment.paidAmount = paidAmount;
    if (status === 'PAID') {
      payment.paidAmount = payment.amount;
      payment.paidAt = new Date();
    }
    await payment.save();
    await payment.populate('customerId');
    await syncOrderPaymentStatus(payment.orderNumber);
    res.json(payment);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

