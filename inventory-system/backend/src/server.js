require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { Server } = require('socket.io');

const connectDB = require('./config/db');
const initChangeStream = require('./config/changeStream');
const registerCronJobs = require('./jobs/cronJobs');
const seedIfEmpty = require('./seed');
const logger = require('./config/logger');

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

const app = express();
const server = http.createServer(app);

const extraOrigins = new Set(
  [
    process.env.FRONTEND_URL,
    process.env.CORS_ORIGINS,
    process.env.ALLOWED_ORIGINS,
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    'http://localhost:47371',
  ]
    .filter(Boolean)
    .flatMap((v) => String(v).split(','))
    .map((s) => s.trim().replace(/\/+$/, '').toLowerCase())
    .filter(Boolean)
);

const isAllowedOrigin = (origin, callback) => {
  if (!origin || process.env.ALLOW_ALL_ORIGINS === '1') return callback(null, true);
  const clean = String(origin).trim().replace(/\/+$/, '').toLowerCase();
  if (
    /^https?:\/\/localhost(:\d+)?$/i.test(clean)
    || /^https?:\/\/127\.0\.0\.1(:\d+)?$/i.test(clean)
    || /^https:\/\/[a-z0-9.-]+\.vercel\.app$/i.test(clean)
    || /^https:\/\/[a-z0-9.-]+\.onrender\.com$/i.test(clean)
    || extraOrigins.has(clean)
  ) {
    return callback(null, true);
  }
  return callback(new Error(`CORS blocked for origin: ${origin}`));
};

const io = new Server(server, {
  cors: {
    origin: isAllowedOrigin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true
  }
});

app.set('trust proxy', 1);
app.set('io', io);

app.use(helmet());
app.use(cors({
  origin: isAllowedOrigin,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Sync-Source', 'X-Requested-With'],
  credentials: true
}));
app.use(express.json());
app.use(morgan('dev'));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/orders', purchaseOrderRoutes);
app.use('/api/emails', emailRoutes);
app.use('/api/whatsapp', whatsappRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/aws', awsRoutes);
app.use('/api/srn', srnRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/agreements', agreementRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/ledger', ledgerRoutes);

app.use((err, req, res, next) => {
  logger.error(err.stack || err.message);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

io.on('connection', (socket) => {
  logger.debug(`Socket client connected: ${socket.id}`);
  socket.on('disconnect', () => {
    logger.debug(`Socket client disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  await seedIfEmpty();
  initChangeStream(io);
  registerCronJobs(io);

  server.listen(PORT, () => {
    logger.info(`Lalani Computers API running on port ${PORT}`);
  });
}

start();

