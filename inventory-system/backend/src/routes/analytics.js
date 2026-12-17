const express = require('express');
const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const Lead = require('../models/Lead');
const PurchaseOrder = require('../models/PurchaseOrder');
const SaleOrder = require('../models/SaleOrder');
const Maintenance = require('../models/Maintenance');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/dashboard', protect, async (req, res, next) => {
  try {
    const [
      totalProducts,
      inventoryItems,
      lowStockCount,
      totalLeads,
      hotLeadsCount,
      openPOs,
      saleOrders,
      customerMaintRequests
    ] = await Promise.all([
      Product.countDocuments(),
      Inventory.find().populate('productId'),
      Inventory.countDocuments({ $expr: { $lte: ['$quantity', '$minStock'] } }),
      Lead.countDocuments(),
      Lead.countDocuments({ score: { $gte: 70 } }),
      PurchaseOrder.countDocuments({ status: { $in: ['DRAFT', 'SENT'] } }),
      SaleOrder.find({ status: { $ne: 'CANCELLED' } }),
      Maintenance.countDocuments({ customerRequested: true, status: { $ne: 'COMPLETED' } })
    ]);

    const totalUnits = inventoryItems.reduce((sum, i) => sum + i.quantity, 0);
    const totalInventoryValue = inventoryItems.reduce(
      (sum, i) => sum + i.quantity * (i.productId?.costPrice || 0),
      0
    );

    const totalSalesRevenue = saleOrders
      .filter((o) => o.orderType === 'SALE')
      .reduce((s, o) => s + (o.totalAmount || 0), 0);
    const totalRentalRevenue = saleOrders
      .filter((o) => o.orderType === 'RENTAL')
      .reduce((s, o) => s + (o.totalAmount || 0), 0);
    const activeRentals = saleOrders.filter((o) => o.orderType === 'RENTAL' && o.status === 'ACTIVE_RENTAL').length;

    const pipelineValueAgg = await Lead.aggregate([
      { $match: { stage: { $ne: 'LOST' } } },
      { $group: { _id: null, total: { $sum: '$estimatedBudget' } } }
    ]);

    res.json({
      totalProducts,
      totalUnits,
      totalInventoryValue,
      lowStockCount,
      totalLeads,
      hotLeadsCount,
      openPOs,
      totalSalesRevenue,
      totalRentalRevenue,
      activeRentals,
      customerMaintRequests,
      pipelineValue: pipelineValueAgg[0]?.total || 0
    });
  } catch (err) {
    next(err);
  }
});

router.get('/lead-funnel', protect, async (req, res, next) => {
  try {
    const funnel = await Lead.aggregate([
      {
        $group: {
          _id: '$stage',
          count: { $sum: 1 },
          totalBudget: { $sum: '$estimatedBudget' },
          avgScore: { $avg: '$score' }
        }
      }
    ]);
    res.json(funnel);
  } catch (err) {
    next(err);
  }
});

router.get('/inventory-health', protect, async (req, res, next) => {
  try {
    const byLocation = await Inventory.aggregate([
      {
        $group: {
          _id: '$locationId',
          locationName: { $first: '$locationName' },
          totalUnits: { $sum: '$quantity' },
          lowStockItems: {
            $sum: { $cond: [{ $lte: ['$quantity', '$minStock'] }, 1, 0] }
          }
        }
      }
    ]);

    const byCategory = await Product.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    res.json({ byLocation, byCategory });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

