const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, unique: true, uppercase: true, trim: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    srn: { type: String, default: '', uppercase: true, trim: true },
    orderNumber: { type: String, default: '', uppercase: true, trim: true },
    paymentFor: { type: String, enum: ['SALE', 'RENTAL'], default: 'SALE' },
    amount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    method: {
      type: String,
      enum: ['UPI', 'NEFT', 'Card', 'Cash', 'EMI'],
      default: 'UPI'
    },
    status: {
      type: String,
      enum: ['PAID', 'PARTIAL', 'PENDING', 'OVERDUE'],
      default: 'PENDING',
      index: true
    },
    transactionId: { type: String, default: '', trim: true },
    dueDate: { type: Date, default: Date.now },
    paidAt: { type: Date, default: null },
    notes: { type: String, default: '' }
  },
  { timestamps: true }
);

paymentSchema.pre('save', function (next) {
  if (!this.invoiceNumber) {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(100 + Math.random() * 900);
    this.invoiceNumber = `INV-${datePart}-${rand}`;
  }
  next();
});

module.exports = mongoose.model('Payment', paymentSchema);

