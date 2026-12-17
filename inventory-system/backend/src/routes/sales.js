const express = require('express');
const SaleOrder = require('../models/SaleOrder');
const Customer = require('../models/Customer');
const Payment = require('../models/Payment');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, async (req, res, next) => {
  try {
    const { orderType, search } = req.query;
    const filter = {};
    if (orderType && orderType !== 'ALL') filter.orderType = orderType;
    if (search) {
      filter.$or = [
        { orderNumber: { $regex: search, $options: 'i' } },
        { srn: { $regex: search, $options: 'i' } }
      ];
    }
    const orders = await SaleOrder.find(filter).populate('customerId').sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    next(err);
  }
});

router.post('/', protect, async (req, res, next) => {
  try {
    const order = await SaleOrder.create(req.body);
    await order.populate('customerId');
    res.status(201).json(order);
  } catch (err) {
    next(err);
  }
});

router.put('/erp-sync', protect, async (req, res, next) => {
  try {
    const {
      orderNumber,
      orderType = 'SALE',
      customerName = 'Walk-in Customer',
      customerPhone = '',
      customerEmail = '',
      customerGstin = '',
      customerAddress = '',
      items = [],
      totalAmount = 0,
      paymentStatus = 'PENDING',
      status = 'CONFIRMED',
      notes = '',
      cancelled = false,
      deleted = false
    } = req.body;
    if (!orderNumber) return res.status(400).json({ error: 'orderNumber is required' });
    const normOrderNo = String(orderNumber).trim().toUpperCase();

    if (deleted) {
      const removed = await SaleOrder.findOneAndDelete({ orderNumber: normOrderNo });
      await Payment.deleteMany({ orderNumber: normOrderNo });
      return res.json({ deleted: true, order: removed });
    }

    if (cancelled || status === 'CANCELLED' || !Array.isArray(items) || items.length === 0) {
      const updated = await SaleOrder.findOneAndUpdate(
        { orderNumber: normOrderNo },
        { status: 'CANCELLED', ...(notes ? { notes } : {}) },
        { new: true }
      );
      return res.json({ cancelled: true, order: updated });
    }

    const cleanName = String(customerName || 'Walk-in Customer').trim();
    let customer = await Customer.findOne({ name: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
    if (!customer) {
      const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'customer';
      customer = await Customer.create({
        name: cleanName,
        email: customerEmail || `${slug}@erp.lalanicomputers.com`,
        phone: customerPhone || '0000000000',
        gstin: customerGstin || '',
        address: customerAddress || '',
        kycStatus: 'VERIFIED'
      });
    }

    const existing = await SaleOrder.findOne({ orderNumber: normOrderNo });
    if (existing) {
      existing.customerId = customer._id;
      existing.orderType = orderType === 'RENTAL' ? 'RENTAL' : 'SALE';
      existing.items = items;
      existing.totalAmount = Number(totalAmount) || 0;
      existing.paymentStatus = ['PAID', 'PARTIAL', 'PENDING'].includes(paymentStatus) ? paymentStatus : 'PENDING';
      existing.status = status === 'CANCELLED' ? 'CANCELLED' : 'CONFIRMED';
      existing.notes = notes || '';
      await existing.save();
      await existing.populate('customerId');
      return res.json(existing);
    }

    const created = await SaleOrder.create({
      orderNumber: normOrderNo,
      orderType: orderType === 'RENTAL' ? 'RENTAL' : 'SALE',
      customerId: customer._id,
      items,
      totalAmount: Number(totalAmount) || 0,
      paymentStatus: ['PAID', 'PARTIAL', 'PENDING'].includes(paymentStatus) ? paymentStatus : 'PENDING',
      status: status === 'CANCELLED' ? 'CANCELLED' : 'CONFIRMED',
      notes: notes || ''
    });
    await created.populate('customerId');
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', protect, async (req, res, next) => {
  try {
    const { status, paymentStatus } = req.body;
    const order = await SaleOrder.findByIdAndUpdate(
      req.params.id,
      { ...(status && { status }), ...(paymentStatus && { paymentStatus }) },
      { new: true }
    ).populate('customerId');
    if (!order) return res.status(404).json({ error: 'Sale order not found' });
    res.json(order);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

