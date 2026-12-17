const express = require('express');
const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const { protect } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');

const router = express.Router();

router.get('/', protect, async (req, res, next) => {
  try {
    const { search, category, brand } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (brand) filter.brand = brand;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
        { brand: { $regex: search, $options: 'i' } },
        { model: { $regex: search, $options: 'i' } },
        { barcode: { $regex: search, $options: 'i' } }
      ];
    }
    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    next(err);
  }
});

router.get('/barcode/:code', protect, async (req, res, next) => {
  try {
    const product = await Product.findOne({ barcode: req.params.code });
    if (!product) {
      return res.status(404).json({ error: 'Product not found for barcode' });
    }
    const stock = await Inventory.find({ productId: product._id });
    res.json({ product, stock });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', protect, async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    next(err);
  }
});

router.post('/', protect, validate(schemas.product), async (req, res, next) => {
  try {
    const product = await Product.create(req.body);
    // Initialize 0 stock in Fort Store
    await Inventory.create({
      productId: product._id,
      locationId: 'store-fort',
      locationName: 'Fort Store',
      quantity: 0,
      minStock: product.reorderLevel || 5
    });
    res.status(201).json(product);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', protect, validate(schemas.product), async (req, res, next) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', protect, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    await Inventory.deleteMany({ productId: product._id });
    res.json({ message: 'Product deleted', id: req.params.id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

