const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, unique: true, uppercase: true, trim: true },
    barcode: { type: String, trim: true, index: true },
    category: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    brand: { type: String, required: true, trim: true, index: true },
    model: { type: String, required: true, trim: true },
    costPrice: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    rentalPricePerMonth: { type: Number, default: 0, min: 0 },
    reorderLevel: { type: Number, default: 5, min: 0 },
    supplierName: { type: String, default: 'Default Distributor', trim: true },
    imageUrl: { type: String, default: '' },
    description: { type: String, default: '' }
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', brand: 'text', model: 'text', sku: 'text', category: 'text' });
productSchema.index({ category: 1, brand: 1 });

productSchema.pre('save', function (next) {
  if (!this.sku) {
    const clean = (str) => (str || 'GEN').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
    const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    this.sku = `${clean(this.category)}-${clean(this.brand)}-${clean(this.model)}-${suffix}`;
  }
  next();
});

module.exports = mongoose.model('Product', productSchema);

