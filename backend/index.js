import express from 'express';
import { createApp } from './backend/src/app.js';

const app = express();
app.set('trust proxy', 1);

try {
  const innerApp = createApp();
  app.use(innerApp);
} catch (err) {
  app.use((_req, res) => {
    res.status(500).json({
      success: false,
      message: err?.message || 'Backend environment configuration error',
      code: 'ENV_CONFIG_ERROR',
    });
  });
}

export default app;
