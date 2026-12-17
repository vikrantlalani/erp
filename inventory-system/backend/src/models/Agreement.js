const mongoose = require('mongoose');

const agreementSchema = new mongoose.Schema(
  {
    agreementNumber: { type: String, unique: true, uppercase: true, trim: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    srn: { type: String, required: true, uppercase: true, trim: true },
    orderNumber: { type: String, default: '', uppercase: true, trim: true },
    signedByCustomer: { type: Boolean, default: true },
    signedDate: { type: Date, default: Date.now },
    type: {
      type: String,
      enum: ['RENTAL', 'AMC', 'LEASE', 'SALE'],
      default: 'RENTAL'
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    monthlyAmount: { type: Number, default: 0, min: 0 },
    securityDeposit: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['ACTIVE', 'EXPIRING_SOON', 'EXPIRED', 'TERMINATED'],
      default: 'ACTIVE',
      index: true
    },
    terms: { type: String, default: 'Standard hardware rental & maintenance terms apply.' }
  },
  { timestamps: true }
);

agreementSchema.pre('save', function (next) {
  if (!this.agreementNumber) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    this.agreementNumber = `AGR-${new Date().getFullYear()}-${rand}`;
  }
  next();
});

module.exports = mongoose.model('Agreement', agreementSchema);

