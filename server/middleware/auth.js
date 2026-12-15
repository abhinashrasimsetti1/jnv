function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function createAuthMiddleware({ getAdminClient, isConfigured }) {
  async function requireAuth(req, res, next) {
    if (!isConfigured()) {
      return res.status(503).json({
        error: 'Supabase is not configured on the server. Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY to .env.'
      });
    }

    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    try {
      const admin = getAdminClient();
      const { data: userData, error: userErr } = await admin.auth.getUser(token);
      if (userErr || !userData?.user) {
        return res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
      }

      const { data: profile, error: profErr } = await admin
        .from('profiles')
        .select('id, email, full_name, role, roll_number, class_grade, section, house, department, designation, phone, is_active, created_at')
        .eq('id', userData.user.id)
        .maybeSingle();

      if (profErr) {
        return res.status(500).json({ error: `Database profile query failed: ${profErr.message}` });
      }

      if (!profile) {
        return res.status(403).json({ error: 'User profile not found. Contact administrator.' });
      }

      if (!profile.is_active) {
        return res.status(403).json({ error: 'Your account is currently deactivated. Contact administrator.' });
      }

      req.token = token;
      req.user = userData.user;
      req.profile = profile;
      return next();
    } catch (err) {
      return next(err);
    }
  }

  function requireRole(...allowedRoles) {
    return (req, res, next) => {
      if (!req.profile) {
        return res.status(401).json({ error: 'Authentication required.' });
      }
      if (!allowedRoles.includes(req.profile.role)) {
        return res.status(403).json({
          error: `Access denied. This portal requires ${allowedRoles.join(' or ')} privileges.`
        });
      }
      return next();
    };
  }

  return { requireAuth, requireRole };
}

module.exports = {
  extractBearerToken,
  createAuthMiddleware
};
