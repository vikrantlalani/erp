const Inventory = require('../models/Inventory');
const logger = require('./logger');

function initChangeStream(io) {
  try {
    const changeStream = Inventory.watch([], { fullDocument: 'updateLookup' });

    changeStream.on('change', (change) => {
      if (['insert', 'update', 'replace'].includes(change.operationType)) {
        const doc = change.fullDocument;
        if (doc) {
          io.emit('inventory:updated', doc);
          if (doc.quantity <= doc.minStock) {
            io.emit('low-stock:alert', {
              productId: doc.productId,
              locationId: doc.locationId,
              locationName: doc.locationName,
              quantity: doc.quantity,
              minStock: doc.minStock,
              timestamp: new Date()
            });
          }
        }
      }
    });

    changeStream.on('error', (err) => {
      logger.warn(`MongoDB Change Stream unavailable (replica set required for native watch; route-level Socket.IO updates remain active): ${err.message}`);
      try {
        changeStream.close();
      } catch (_) {}
    });

    logger.info('MongoDB Change Stream watching inventory collection');
  } catch (err) {
    logger.warn(`Change Stream skipped: ${err.message}`);
  }
}

module.exports = initChangeStream;

