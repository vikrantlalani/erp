const express = require('express');
const PurchaseOrder = require('../models/PurchaseOrder');
const Inventory = require('../models/Inventory');
const { protect } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');
const { notifyErpRentalTransfer } = require('../utils/erpRentalNotify');

const router = express.Router();

router.get('/', protect, async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = status && status !== 'ALL' ? { status } : {};
    const orders = await PurchaseOrder.find(filter).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    next(err);
  }
});

router.get('/auto-suggest', protect, async (req, res, next) => {
  try {
    const lowStock = await Inventory.find({ $expr: { $lte: ['$quantity', '$minStock'] } }).populate('productId');
    const suggestions = lowStock
      .filter((i) => i.productId)
      .map((i) => ({
        productId: i.productId._id,
        sku: i.productId.sku,
        name: i.productId.name,
        locationId: i.locationId,
        locationName: i.locationName,
        currentQty: i.quantity,
        minStock: i.minStock,
        suggestedQty: Math.max(10, (i.minStock || 5) * 3 - i.quantity),
        unitCost: i.productId.costPrice,
        supplierName: i.productId.supplierName || 'Default Distributor'
      }));
    res.json(suggestions);
  } catch (err) {
    next(err);
  }
});

router.post('/', protect, validate(schemas.purchaseOrder), async (req, res, next) => {
  try {
    const po = await PurchaseOrder.create(req.body);
    res.status(201).json(po);
  } catch (err) {
    next(err);
  }
});

router.put('/erp-sync', protect, async (req, res, next) => {
  try {
    const { poNumber, supplierName, items, totalAmount, notes, cancelled, deleted, status } = req.body;
    const nextStatus = ['PENDING', 'APPROVED', 'RECEIVED', 'CANCELLED'].includes(status) ? status : 'RECEIVED';
    if (!poNumber) return res.status(400).json({ error: 'poNumber is required' });
    if (deleted) {
      const removed = await PurchaseOrder.findOneAndDelete({ poNumber });
      return res.json({ deleted: true, po: removed });
    }
    if (cancelled || !Array.isArray(items) || items.length === 0) {
      const updated = await PurchaseOrder.findOneAndUpdate(
        { poNumber },
        { status: 'CANCELLED', ...(notes ? { notes } : {}) },
        { new: true }
      );
      return res.json({ deleted: true, po: updated });
    }
    const existing = await PurchaseOrder.findOne({ poNumber });
    if (existing) {
      existing.supplierName = supplierName || existing.supplierName;
      existing.items = items;
      existing.totalAmount = Number(totalAmount) || items.reduce((s, i) => s + i.quantity * i.unitCost, 0);
      existing.status = nextStatus;
      existing.notes = notes || '';
      await existing.save();
      return res.json(existing);
    }
    const po = await PurchaseOrder.create({
      poNumber,
      supplierName: supplierName || 'ERP Supplier',
      locationId: 'store-fort',
      items,
      totalAmount: Number(totalAmount) || 0,
      status: nextStatus,
      notes: notes || ''
    });
    res.status(201).json(po);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', protect, validate(schemas.poStatus), async (req, res, next) => {
  try {
    const po = await PurchaseOrder.findById(req.params.id);
    if (!po) return res.status(404).json({ error: 'Purchase order not found' });

    const prevStatus = po.status;
    po.status = req.body.status;
    await po.save();

    // When PO transitions to RECEIVED, increment inventory (and allocate optional rental qty)
    if (prevStatus !== 'RECEIVED' && po.status === 'RECEIVED') {
      const io = req.app.get('io');
      const rentalAlloc = req.body?.rentalAllocations || {};
      for (const item of po.items) {
        let inv = await Inventory.findOne({ productId: item.productId, locationId: po.locationId });
        if (!inv) {
          inv = new Inventory({ productId: item.productId, locationId: po.locationId, quantity: 0, rentalQuantity: 0 });
        }
        const prevRental = inv.rentalQuantity || 0;
        inv.quantity += item.quantity;
        const addRental = Math.max(0, Math.min(item.quantity, Math.round(Number(rentalAlloc[String(item.productId)] || 0))));
        if (addRental > 0) {
          inv.rentalQuantity = Math.min(inv.quantity, prevRental + addRental);
        }
        const rentalDelta = (inv.rentalQuantity || 0) - prevRental;
        inv.movements.push({
          quantity: item.quantity,
          movementType: 'IN',
          reason: `PO Received: ${po.poNumber}${addRental > 0 ? ` (${addRental} allocated for rental)` : ''}`,
          performedBy: req.user?.name || 'System'
        });
        await inv.save();
        if (rentalDelta > 0) {
          notifyErpRentalTransfer(req, {
            productId: item.productId,
            productName: item.name || '',
            delta: rentalDelta,
            unitCost: Number(item.unitCost) || 0,
            reason: `PO ${po.poNumber} received & kept for rental`,
            poNumber: po.poNumber,
          });
        }
        if (io) io.emit('inventory:updated', inv);
      }
    }

    res.json(po);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

