const mongoose = require('mongoose');

const maintenanceSchema = new mongoose.Schema(
  {
    ticketNumber: { type: String, unique: true, uppercase: true, trim: true },
    srn: { type: String, required: true, uppercase: true, trim: true, index: true },
    deviceName: { type: String, required: true, trim: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    serviceType: {
      type: String,
      enum: ['PREVENTIVE', 'REPAIR', 'UPGRADE', 'WARRANTY'],
      default: 'REPAIR'
    },
    issue: { type: String, required: true, trim: true },
    resolution: { type: String, default: '', trim: true },
    technician: { type: String, default: 'Lalani Tech Team', trim: true },
    cost: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'COMPLETED'],
      default: 'OPEN',
      index: true
    },
    serviceDate: { type: Date, default: Date.now },
    lastMaintenanceDate: { type: Date, default: null },
    nextDueDate: { type: Date, default: null },
    customerRequested: { type: Boolean, default: false },
    requestNotes: { type: String, default: '', trim: true },
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'MEDIUM' }
  },
  { timestamps: true }
);

maintenanceSchema.pre('save', function (next) {
  if (!this.ticketNumber) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    this.ticketNumber = `MNT-${new Date().getFullYear()}-${rand}`;
  }
  next();
});

module.exports = mongoose.model('Maintenance', maintenanceSchema);

