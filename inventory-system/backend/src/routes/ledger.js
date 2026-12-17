const express = require('express');
const PurchaseOrder = require('../models/PurchaseOrder');
const SaleOrder = require('../models/SaleOrder');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, async (req, res, next) => {
  try {
    const [purchases, sales] = await Promise.all([
      PurchaseOrder.find({ status: { $ne: 'CANCELLED' } }).sort({ createdAt: -1 }),
      SaleOrder.find({ status: { $ne: 'CANCELLED' } }).populate('customerId').sort({ createdAt: -1 })
    ]);

    const entries = [
      ...purchases.map((p) => ({
        id: p._id,
        date: p.createdAt,
        reference: p.poNumber,
        category: 'PURCHASE',
        type: 'DEBIT',
        party: p.supplierName,
        description: p.items?.map((i) => `${i.name} x${i.quantity}`).join(', ') || 'Supplier Purchase',
        amount: p.totalAmount || 0,
        status: p.status
      })),
      ...sales.map((s) => ({
        id: s._id,
        date: s.createdAt,
        reference: s.orderNumber,
        category: s.orderType === 'RENTAL' ? 'RENTAL' : 'SALE',
        type: 'CREDIT',
        party: s.customerId?.name || 'Customer',
        description: s.items?.map((i) => `${i.name} x${i.quantity}`).join(', ') || s.orderType,
        amount: s.totalAmount || 0,
        status: s.paymentStatus
      }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date));

    const totalPurchases = entries.filter((e) => e.category === 'PURCHASE').reduce((s, e) => s + e.amount, 0);
    const totalSales = entries.filter((e) => e.category === 'SALE').reduce((s, e) => s + e.amount, 0);
    const totalRentals = entries.filter((e) => e.category === 'RENTAL').reduce((s, e) => s + e.amount, 0);

    res.json({
      summary: {
        totalPurchases,
        totalSales,
        totalRentals,
        totalCredit: totalSales + totalRentals,
        netBalance: totalSales + totalRentals - totalPurchases
      },
      entries
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

