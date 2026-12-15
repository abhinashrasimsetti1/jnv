const express = require('express');

function createHealthRouter({ isConfigured }) {
  const router = express.Router();

  router.get('/', (req, res) => {
    res.json({
      ok: true,
      service: 'jnv-fullstack-api',
      supabaseConfigured: isConfigured(),
      timestamp: new Date().toISOString()
    });
  });

  return router;
}

module.exports = { createHealthRouter };
