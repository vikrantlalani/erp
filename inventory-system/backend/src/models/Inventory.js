const mongoose = require('mongoose');

const movementSchema = new mongoose.Schema(
  {
    quantity: { type: Number, required: true },
    movementType: { type: String, enum: ['IN', 'OUT', 'ADJUST'], required: true },
    reason: { type: String, default: 'Manual adjustment' },
    performedBy: { type: String, default: 'System' },
    date: { type: Date, default: Date.now }
  },
  { _id: false }
);

const inventorySchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    locationId: {
      type: String,
      required: true,
      enum: ['store-fort'],
      default: 'store-fort'
    },
    locationName: {
      type: String,
      default: 'Fort Store'
    },
    quantity: { type: Number, required: true, default: 0, min: 0 },
    rentalQuantity: { type: Number, default: 0, min: 0 },
    minStock: { type: Number, default: 5, min: 0 },
    movements: [movementSchema]
  },
  { timestamps: true }
);

inventorySchema.index({ productId: 1, locationId: 1 }, { unique: true });
inventorySchema.index({ locationId: 1, quantity: 1 });

const LOCATION_NAMES = {
  'store-fort': 'Fort Store'
};

inventorySchema.pre('save', function (next) {
  if (this.locationId && LOCATION_NAMES[this.locationId]) {
    this.locationName = LOCATION_NAMES[this.locationId];
  }
  next();
});

module.exports = mongoose.model('Inventory', inventorySchema);

