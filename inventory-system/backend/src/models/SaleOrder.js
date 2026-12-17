const mongoose = require('mongoose');

const saleItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    sku: { type: String, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const saleOrderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, unique: true, uppercase: true, trim: true, index: true },
    orderType: {
      type: String,
      enum: ['SALE', 'RENTAL'],
      required: true,
      index: true
    },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    srn: { type: String, default: '', uppercase: true, trim: true },
    items: [saleItemSchema],
    rentalMonths: { type: Number, default: 1, min: 1 },
    totalAmount: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['PAID', 'PARTIAL', 'PENDING'],
      default: 'PENDING'
    },
    status: {
      type: String,
      enum: ['CONFIRMED', 'ACTIVE_RENTAL', 'RETURNED', 'COMPLETED', 'CANCELLED'],
      default: 'CONFIRMED',
      index: true
    },
    notes: { type: String, default: '' }
  },
  { timestamps: true }
);

saleOrderSchema.pre('save', function (next) {
  if (!this.orderNumber) {
    const prefix = this.orderType === 'RENTAL' ? 'RNT' : 'ORD';
    const year = new Date().getFullYear();
    const rand = Math.floor(100 + Math.random() * 900);
    this.orderNumber = `${prefix}-${year}-${rand}`;
  }
  const baseSum = (this.items || []).reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  this.totalAmount = this.orderType === 'RENTAL' ? baseSum * (this.rentalMonths || 1) : baseSum;
  next();
});

module.exports = mongoose.model('SaleOrder', saleOrderSchema);

