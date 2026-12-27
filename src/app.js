const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const openapiSpec = require('../openapi.json');
const { config } = require('./config');
const { TaskStore } = require('./store/taskStore');
const { TaskService } = require('./services/taskService');
const { createTaskRoutes } = require('./routes/taskRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

function createApp({ store = new TaskStore(config.dataFile) } = {}) {
  const app = express();
  const taskService = new TaskService(store);

  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/', (_req, res) => {
    res.status(200).json({
      name: 'Task Management API (Live Demo)',
      version: config.version,
      docs: '/docs',
      openapi: '/openapi.json',
      health: '/health',
      endpoints: '/api/v1/tasks',
    });
  });

  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      version: config.version,
      commit: config.commit,
      uptime_seconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/openapi.json', (_req, res) => {
    res.status(200).json(openapiSpec);
  });

  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec));
  app.use('/api/v1/tasks', createTaskRoutes(taskService));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
