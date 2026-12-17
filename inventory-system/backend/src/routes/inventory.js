const express = require('express');
const Inventory = require('../models/Inventory');
const Product = require('../models/Product');
const { protect } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');
const { notifyErpRentalTransfer } = require('../utils/erpRentalNotify');

const router = express.Router();

router.get('/', protect, async (req, res, next) => {
  try {
    const { locationId } = req.query;
    const filter = {};
    if (locationId) filter.locationId = locationId;
    const items = await Inventory.find(filter)
      .populate('productId')
      .sort({ updatedAt: -1 });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.get('/low-stock', protect, async (req, res, next) => {
  try {
    const items = await Inventory.find({ $expr: { $lte: ['$quantity', '$minStock'] } })
      .populate('productId')
      .sort({ quantity: 1 });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/adjust', protect, validate(schemas.inventoryAdjust), async (req, res, next) => {
  try {
    const { productId, locationId, quantity, movementType, reason, minStock, rentalQuantity } = req.body;
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    let inv = await Inventory.findOne({ productId, locationId });
    if (!inv) {
      inv = new Inventory({
        productId,
        locationId,
        quantity: 0,
        rentalQuantity: 0,
        minStock: minStock ?? product.reorderLevel ?? 5
      });
    }

    let nextQty = inv.quantity;
    if (movementType === 'IN') nextQty += Math.abs(quantity);
    else if (movementType === 'OUT') nextQty = Math.max(0, inv.quantity - Math.abs(quantity));
    else nextQty = Math.max(0, quantity);

    const prevRental = inv.rentalQuantity || 0;
    inv.quantity = nextQty;
    if (rentalQuantity !== undefined && rentalQuantity !== null && rentalQuantity !== '') {
      inv.rentalQuantity = Math.max(0, Math.min(nextQty, Math.round(Number(rentalQuantity) || 0)));
    } else {
      inv.rentalQuantity = Math.max(0, Math.min(prevRental, nextQty));
    }
    const rentalDelta = inv.rentalQuantity - prevRental;
    if (minStock !== undefined) inv.minStock = minStock;
    inv.movements.push({
      quantity,
      movementType,
      reason: reason || 'Manual adjustment',
      performedBy: req.user?.name || 'System'
    });

    await inv.save();
    await inv.populate('productId');

    if (rentalDelta !== 0) {
      notifyErpRentalTransfer(req, {
        productId: inv.productId?._id || productId,
        productName: inv.productId?.name || product.name,
        delta: rentalDelta,
        unitCost: inv.productId?.costPrice || product.costPrice || 0,
        reason: reason || 'Inventory Rental Stock Adjustment',
      });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('inventory:updated', inv);
      if (inv.quantity <= inv.minStock) {
        io.emit('low-stock:alert', {
          productId: inv.productId?._id,
          productName: inv.productId?.name,
          locationId: inv.locationId,
          locationName: inv.locationName,
          quantity: inv.quantity,
          minStock: inv.minStock,
          timestamp: new Date()
        });
      }
    }

    res.json(inv);
  } catch (err) {
    next(err);
  }
});

router.patch('/rental-allocation', protect, async (req, res, next) => {
  try {
    const { productId, locationId = 'store-fort', rentalQuantity = 0 } = req.body;
    if (!productId) return res.status(400).json({ error: 'productId is required' });
    let inv = await Inventory.findOne({ productId, locationId });
    if (!inv) return res.status(404).json({ error: 'Inventory record not found' });
    const prevRental = inv.rentalQuantity || 0;
    const clamped = Math.max(0, Math.min(inv.quantity, Math.round(Number(rentalQuantity) || 0)));
    const rentalDelta = clamped - prevRental;
    inv.rentalQuantity = clamped;
    inv.movements.push({
      quantity: clamped,
      movementType: 'ADJUST',
      reason: `Allocated ${clamped} of ${inv.quantity} units for Rental Basis`,
      performedBy: req.user?.name || 'System'
    });
    await inv.save();
    await inv.populate('productId');
    if (rentalDelta !== 0) {
      notifyErpRentalTransfer(req, {
        productId: inv.productId?._id || productId,
        productName: inv.productId?.name || '',
        delta: rentalDelta,
        unitCost: inv.productId?.costPrice || 0,
        reason: `Allocated for Rental Basis (${clamped} of ${inv.quantity} units)`,
      });
    }
    res.json(inv);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

