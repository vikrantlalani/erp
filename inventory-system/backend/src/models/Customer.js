const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    company: { type: String, default: '', trim: true },
    gstin: { type: String, default: '', uppercase: true, trim: true },
    address: { type: String, default: '', trim: true },
    kycType: {
      type: String,
      enum: ['Aadhaar', 'PAN', 'GST Certificate', 'Passport'],
      default: 'Aadhaar'
    },
    kycNumber: { type: String, default: '', trim: true },
    kycStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'REJECTED'],
      default: 'PENDING',
      index: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Customer', customerSchema);

