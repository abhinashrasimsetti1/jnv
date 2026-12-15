function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message
      }));
      return res.status(400).json({
        error: details[0]?.message || 'Invalid request payload.',
        details
      });
    }
    req.validated = parsed.data;
    return next();
  };
}

function requireSupabase(isConfigured) {
  return (req, res, next) => {
    if (!isConfigured()) {
      return res.status(503).json({
        error: 'Database service is not configured yet. Please set Supabase credentials in .env.'
      });
    }
    return next();
  };
}

module.exports = {
  validateBody,
  requireSupabase
};
