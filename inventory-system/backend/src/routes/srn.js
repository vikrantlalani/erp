const express = require('express');
const DeviceSRN = require('../models/DeviceSRN');
const Payment = require('../models/Payment');
const Agreement = require('../models/Agreement');
const Maintenance = require('../models/Maintenance');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, async (req, res, next) => {
  try {
    const { search, status } = req.query;
    const filter = {};
    if (status && status !== 'ALL') filter.status = status;
    if (search) {
      filter.$or = [
        { srn: { $regex: search, $options: 'i' } },
        { serialNumber: { $regex: search, $options: 'i' } },
        { orderNumber: { $regex: search, $options: 'i' } },
        { currentLocation: { $regex: search, $options: 'i' } }
      ];
    }
    const devices = await DeviceSRN.find(filter)
      .populate('productId')
      .populate('customerId')
      .sort({ updatedAt: -1 });
    res.json(devices);
  } catch (err) {
    next(err);
  }
});

router.get('/lookup/:srn', protect, async (req, res, next) => {
  try {
    const srnCode = req.params.srn.trim().toUpperCase();
    const device = await DeviceSRN.findOne({
      $or: [{ srn: srnCode }, { serialNumber: srnCode }]
    })
      .populate('productId')
      .populate('customerId');

    if (!device) {
      return res.status(404).json({ error: `No device found for SRN: ${srnCode}` });
    }

    const [payments, agreements, maintenance] = await Promise.all([
      Payment.find({ srn: device.srn }).populate('customerId').sort({ createdAt: -1 }),
      Agreement.find({ srn: device.srn }).populate('customerId').sort({ createdAt: -1 }),
      Maintenance.find({ srn: device.srn }).sort({ serviceDate: -1 })
    ]);

    res.json({ device, payments, agreements, maintenance });
  } catch (err) {
    next(err);
  }
});

router.post('/', protect, async (req, res, next) => {
  try {
    const { srn, serialNumber, orderNumber, productId, customerId, currentLocation, status, condition } = req.body;
    const device = await DeviceSRN.create({
      srn,
      serialNumber,
      orderNumber: orderNumber || '',
      productId,
      customerId: customerId || null,
      currentLocation: currentLocation || 'Fort Store',
      status: status || 'IN_STOCK',
      condition: condition || 'GOOD',
      assignedDate: customerId ? new Date() : null,
      trackingLogs: [
        {
          location: currentLocation || 'Fort Store',
          status: status || 'IN_STOCK',
          notes: 'SRN registered in system'
        }
      ]
    });
    await device.populate(['productId', 'customerId']);
    res.status(201).json(device);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/track', protect, async (req, res, next) => {
  try {
    const { currentLocation, status, condition, customerId, notes } = req.body;
    const device = await DeviceSRN.findById(req.params.id);
    if (!device) return res.status(404).json({ error: 'Device SRN not found' });

    if (currentLocation) device.currentLocation = currentLocation;
    if (status) device.status = status;
    if (condition) device.condition = condition;
    if (customerId !== undefined) device.customerId = customerId || null;

    device.trackingLogs.unshift({
      location: device.currentLocation,
      status: device.status,
      notes: notes || 'Location/status updated'
    });

    await device.save();
    await device.populate(['productId', 'customerId']);
    res.json(device);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

