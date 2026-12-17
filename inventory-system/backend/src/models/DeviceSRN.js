const mongoose = require('mongoose');

const trackingLogSchema = new mongoose.Schema(
  {
    location: { type: String, required: true },
    status: { type: String, required: true },
    notes: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now }
  },
  { _id: false }
);

const deviceSrnSchema = new mongoose.Schema(
  {
    srn: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    serialNumber: { type: String, default: '', uppercase: true, trim: true },
    orderNumber: { type: String, default: '', uppercase: true, trim: true, index: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    currentLocation: { type: String, default: 'Andheri Warehouse' },
    status: {
      type: String,
      enum: ['IN_STOCK', 'DEPLOYED', 'IN_TRANSIT', 'UNDER_REPAIR'],
      default: 'IN_STOCK',
      index: true
    },
    condition: {
      type: String,
      enum: ['NEW', 'GOOD', 'NEEDS_SERVICE', 'DAMAGED'],
      default: 'GOOD'
    },
    assignedDate: { type: Date, default: null },
    trackingLogs: [trackingLogSchema]
  },
  { timestamps: true }
);

module.exports = mongoose.model('DeviceSRN', deviceSrnSchema);

