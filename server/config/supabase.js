const { createClient } = require('@supabase/supabase-js');

function getSupabaseEnv() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { url, anonKey, serviceRoleKey };
}

function isPlaceholder(val) {
  return (
    !val ||
    val.includes('your-project-ref') ||
    val.includes('your-supabase-')
  );
}

function isSupabaseConfigured() {
  const { url, anonKey, serviceRoleKey } = getSupabaseEnv();
  return !isPlaceholder(url) && !isPlaceholder(anonKey) && !isPlaceholder(serviceRoleKey);
}

let cachedPublic = null;
let cachedAdmin = null;

function getPublicClient() {
  if (!isSupabaseConfigured()) return null;
  if (!cachedPublic) {
    const { url, anonKey } = getSupabaseEnv();
    cachedPublic = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }
  return cachedPublic;
}

function getAdminClient() {
  if (!isSupabaseConfigured()) return null;
  if (!cachedAdmin) {
    const { url, serviceRoleKey } = getSupabaseEnv();
    cachedAdmin = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }
  return cachedAdmin;
}

function createUserClient(accessToken) {
  if (!isSupabaseConfigured()) return null;
  const { url, anonKey } = getSupabaseEnv();
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });
}

module.exports = {
  isSupabaseConfigured,
  getPublicClient,
  getAdminClient,
  createUserClient
};
