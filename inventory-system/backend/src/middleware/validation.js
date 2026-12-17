const Joi = require('joi');

const validate = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
  if (error) {
    return res.status(400).json({
      error: 'Validation failed',
      details: error.details.map((d) => d.message)
    });
  }
  req.body = value;
  next();
};

const schemas = {
  register: Joi.object({
    name: Joi.string().min(2).max(80).required(),
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    role: Joi.string().valid('admin', 'manager', 'sales', 'warehouse').default('sales')
  }),
  login: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
  }),
  product: Joi.object({
    name: Joi.string().min(2).max(150).required(),
    sku: Joi.string().allow('', null),
    barcode: Joi.string().allow('', null),
    category: Joi.string().required(),
    brand: Joi.string().required(),
    model: Joi.string().required(),
    costPrice: Joi.number().min(0).required(),
    sellingPrice: Joi.number().min(0).required(),
    rentalPricePerMonth: Joi.number().min(0).default(0),
    reorderLevel: Joi.number().integer().min(0).default(5),
    supplierName: Joi.string().allow('', null),
    imageUrl: Joi.string().allow('', null),
    description: Joi.string().allow('', null)
  }),
  inventoryAdjust: Joi.object({
    productId: Joi.string().required(),
    locationId: Joi.string().valid('store-fort').default('store-fort'),
    quantity: Joi.number().integer().required(),
    movementType: Joi.string().valid('IN', 'OUT', 'ADJUST').required(),
    reason: Joi.string().allow('', null),
    minStock: Joi.number().integer().min(0),
    rentalQuantity: Joi.number().integer().min(0)
  }),
  lead: Joi.object({
    name: Joi.string().min(2).max(100).required(),
    email: Joi.string().email().required(),
    phone: Joi.string().min(6).max(20).required(),
    company: Joi.string().allow('', null),
    estimatedBudget: Joi.number().min(0).default(0),
    source: Joi.string().valid('Website', 'WhatsApp', 'Walk-in', 'Referral', 'Instagram').default('Website'),
    stage: Joi.string().valid('NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST').default('NEW')
  }),
  leadStage: Joi.object({
    stage: Joi.string().valid('NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST').required()
  }),
  leadNote: Joi.object({
    text: Joi.string().min(1).max(1000).required()
  }),
  purchaseOrder: Joi.object({
    supplierName: Joi.string().required(),
    supplierEmail: Joi.string().email().allow('', null),
    locationId: Joi.string().valid('store-fort').default('store-fort'),
    items: Joi.array()
      .items(
        Joi.object({
          productId: Joi.string().required(),
          sku: Joi.string().required(),
          name: Joi.string().required(),
          quantity: Joi.number().integer().min(1).required(),
          unitCost: Joi.number().min(0).required()
        })
      )
      .min(1)
      .required(),
    notes: Joi.string().allow('', null)
  }),
  poStatus: Joi.object({
    status: Joi.string().valid('DRAFT', 'SENT', 'RECEIVED', 'CANCELLED').required()
  })
};

module.exports = { validate, schemas };

