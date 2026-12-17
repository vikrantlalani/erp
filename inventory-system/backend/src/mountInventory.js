const express = require('express');
const mongoose = require('mongoose');
const seedIfEmpty = require('./seed');
const logger = require('./config/logger');
const { setErpApiPort } = require('./utils/erpRentalNotify');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const inventoryRoutes = require('./routes/inventory');
const leadRoutes = require('./routes/leads');
const purchaseOrderRoutes = require('./routes/purchaseOrders');
const emailRoutes = require('./routes/emails');
const whatsappRoutes = require('./routes/whatsapp');
const analyticsRoutes = require('./routes/analytics');
const awsRoutes = require('./routes/awsRoutes');
const srnRoutes = require('./routes/srn');
const customerRoutes = require('./routes/customers');
const paymentRoutes = require('./routes/payments');
const agreementRoutes = require('./routes/agreements');
const maintenanceRoutes = require('./routes/maintenance');
const salesRoutes = require('./routes/sales');
const ledgerRoutes = require('./routes/ledger');

let initPromise = null;
let ready = false;
let lastError = '';

async function initInventoryDb() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const uri = String(process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lalani_computers').trim();
    try {
      if (mongoose.connection.readyState === 0) {
        await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
      }
      await seedIfEmpty();
      ready = true;
      lastError = '';
      logger.info(`Inventory MongoDB connected (${mongoose.connection.name})`);
    } catch (err) {
      ready = false;
      lastError = err?.message || 'MongoDB connection failed';
      logger.warn(`Inventory MongoDB unavailable: ${lastError}`);
    }
    return { ready, error: lastError };
  })();
  return initPromise;
}

function createInventoryRouter() {
  const router = express.Router();
  router.use(express.json());

  router.get('/health', (_req, res) => {
    res.json({
      status: ready ? 'ok' : 'degraded',
      dbReady: ready,
      error: lastError || undefined,
      time: new Date().toISOString(),
    });
  });

  router.use('/auth', authRoutes);
  router.use('/products', productRoutes);
  router.use('/inventory', inventoryRoutes);
  router.use('/leads', leadRoutes);
  router.use('/orders', purchaseOrderRoutes);
  router.use('/emails', emailRoutes);
  router.use('/whatsapp', whatsappRoutes);
  router.use('/analytics', analyticsRoutes);
  router.use('/aws', awsRoutes);
  router.use('/srn', srnRoutes);
  router.use('/customers', customerRoutes);
  router.use('/payments', paymentRoutes);
  router.use('/agreements', agreementRoutes);
  router.use('/maintenance', maintenanceRoutes);
  router.use('/sales', salesRoutes);
  router.use('/ledger', ledgerRoutes);

  router.use((err, _req, res, _next) => {
    logger.error(err.stack || err.message);
    res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
  });

  return router;
}

module.exports = { initInventoryDb, createInventoryRouter, getInventoryDbState: () => ({ ready, error: lastError }), setErpApiPort };

