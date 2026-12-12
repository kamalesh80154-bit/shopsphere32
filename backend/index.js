import express from 'express';
import { createApp } from './backend/src/app.js';

let app;

try {
  app = createApp();
} catch (err) {
  app = express();
  app.use((_req, res) => {
    res.status(500).json({
      success: false,
      message: err?.message || 'Backend environment configuration error',
      code: 'ENV_CONFIG_ERROR',
    });
  });
}

export default app;
