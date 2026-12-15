const crypto = require('crypto');
const express = require('express');
const { z } = require('zod');
const { validateBody, requireSupabase } = require('../middleware/validate');

const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  portalRole: z.enum(['admin', 'staff', 'student']).optional()
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10, 'Refresh token is required')
});

const registerAdminSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phone: z.string().trim().max(20).optional(),
  setupSecret: z.string().min(1, 'Admin setup secret is required')
});

const updateMeSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(20).optional()
});

function timingSafeEquals(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const PROFILE_COLUMNS = 'id, email, full_name, role, roll_number, class_grade, section, house, department, designation, phone, is_active, created_at';

function createAuthRouter({ getPublicClient, getAdminClient, isConfigured, requireAuth }) {
  const router = express.Router();
  const checkDb = requireSupabase(isConfigured);

  router.post('/login', checkDb, validateBody(loginSchema), async (req, res, next) => {
    try {
      const { email, password, portalRole } = req.validated;
      const publicClient = getPublicClient();
      const adminClient = getAdminClient();

      const { data, error } = await publicClient.auth.signInWithPassword({ email, password });
      if (error || !data?.session || !data?.user) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const { data: profile, error: profErr } = await adminClient
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('id', data.user.id)
        .maybeSingle();

      if (profErr) {
        return res.status(500).json({ error: `Database profile query failed: ${profErr.message}` });
      }

      if (!profile) {
        return res.status(403).json({ error: 'Account profile is missing. Please contact the school administrator.' });
      }

      if (!profile.is_active) {
        return res.status(403).json({ error: 'Account is deactivated. Please contact the administrator.' });
      }

      if (portalRole && profile.role !== portalRole) {
        return res.status(403).json({
          error: `This is the ${portalRole} login portal. Your account belongs to the ${profile.role} portal.`
        });
      }

      return res.json({
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at,
        profile
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/refresh', checkDb, validateBody(refreshSchema), async (req, res, next) => {
    try {
      const publicClient = getPublicClient();
      const { data, error } = await publicClient.auth.refreshSession({
        refresh_token: req.validated.refreshToken
      });
      if (error || !data?.session) {
        return res.status(401).json({ error: 'Session refresh failed. Please sign in again.' });
      }
      return res.json({
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at
      });
    } catch (err) {
      return next(err);
    }
  });

  // Self-registration for students is disabled; Admin provisions student and staff accounts.
  router.post('/register-student', (_req, res) => {
    return res.status(403).json({
      error: 'Student self-registration is disabled. Please use the login credentials provided by your administrator.'
    });
  });

  router.post('/register-admin', checkDb, validateBody(registerAdminSchema), async (req, res, next) => {
    try {
      const configuredSecret = (process.env.ADMIN_SETUP_SECRET || '').trim();
      if (!configuredSecret || configuredSecret === 'change-this-to-a-long-random-secret') {
        return res.status(403).json({
          error: 'ADMIN_SETUP_SECRET is not configured on the server.'
        });
      }

      if (!timingSafeEquals(req.validated.setupSecret, configuredSecret)) {
        return res.status(403).json({ error: 'Invalid admin setup secret.' });
      }

      const { fullName, email, password, phone } = req.validated;
      const adminClient = getAdminClient();

      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, role: 'admin' }
      });

      if (createErr || !created?.user) {
        const msg = createErr?.message || 'Unable to create admin account.';
        const status = msg.toLowerCase().includes('already') ? 409 : 400;
        return res.status(status).json({ error: msg });
      }

      const { data: profile, error: profErr } = await adminClient
        .from('profiles')
        .insert({
          id: created.user.id,
          email,
          full_name: fullName,
          role: 'admin',
          phone: phone || null
        })
        .select(PROFILE_COLUMNS)
        .single();

      if (profErr) {
        await adminClient.auth.admin.deleteUser(created.user.id);
        return res.status(400).json({ error: profErr.message || 'Could not create admin profile.' });
      }

      return res.status(201).json({
        message: 'Admin account created successfully. You may now sign in.',
        profile
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/me', requireAuth, (req, res) => {
    res.json({
      user: { id: req.user.id, email: req.user.email },
      profile: req.profile
    });
  });

  router.patch('/me', requireAuth, validateBody(updateMeSchema), async (req, res, next) => {
    try {
      const updates = {};
      if (req.validated.fullName !== undefined) updates.full_name = req.validated.fullName;
      if (req.validated.phone !== undefined) updates.phone = req.validated.phone;

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: 'No updatable fields provided.' });
      }

      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('profiles')
        .update(updates)
        .eq('id', req.profile.id)
        .select(PROFILE_COLUMNS)
        .single();

      if (error) {
        return res.status(400).json({ error: error.message });
      }

      return res.json({ profile: data });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/logout', requireAuth, async (req, res) => {
    res.json({ message: 'Signed out successfully.' });
  });

  return router;
}

module.exports = { createAuthRouter };
