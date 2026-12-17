const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    author: { type: String, default: 'Sales Team' },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const leadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    company: { type: String, default: '', trim: true },
    estimatedBudget: { type: Number, default: 0, min: 0 },
    source: {
      type: String,
      enum: ['Website', 'WhatsApp', 'Walk-in', 'Referral', 'Instagram'],
      default: 'Website'
    },
    stage: {
      type: String,
      enum: ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST'],
      default: 'NEW',
      index: true
    },
    score: { type: Number, default: 20, min: 0, max: 100, index: true },
    emailSequenceStep: { type: Number, default: 0, min: 0, max: 4 },
    lastContactedAt: { type: Date, default: null },
    notes: [noteSchema]
  },
  { timestamps: true }
);

leadSchema.index({ stage: 1, score: -1 });
leadSchema.index({ name: 'text', email: 'text', company: 'text' });

leadSchema.methods.calculateScore = function () {
  let score = 15;
  if (this.estimatedBudget >= 200000) score += 35;
  else if (this.estimatedBudget >= 100000) score += 25;
  else if (this.estimatedBudget >= 50000) score += 15;
  else if (this.estimatedBudget > 0) score += 8;

  const sourceBonus = {
    Referral: 20,
    'Walk-in': 18,
    WhatsApp: 15,
    Website: 12,
    Instagram: 10
  };
  score += sourceBonus[this.source] || 10;

  const stageBonus = {
    NEW: 0,
    CONTACTED: 10,
    QUALIFIED: 20,
    PROPOSAL: 25,
    WON: 30,
    LOST: -20
  };
  score += stageBonus[this.stage] || 0;

  if (this.notes && this.notes.length > 0) {
    score += Math.min(10, this.notes.length * 3);
  }

  this.score = Math.max(0, Math.min(100, score));
  return this.score;
};

leadSchema.pre('save', function (next) {
  this.calculateScore();
  next();
});

module.exports = mongoose.model('Lead', leadSchema);

