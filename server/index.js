require('dotenv').config();
const { createApp } = require('./app');
const { isSupabaseConfigured } = require('./config/supabase');

const PORT = Number(process.env.PORT) || 3000;
const app = createApp();

app.listen(PORT, () => {
  console.log(`JNV Full-Stack Server running at http://localhost:${PORT}`);
  if (!isSupabaseConfigured()) {
    console.warn('[Notice] Supabase environment variables are not configured yet. Copy .env.example to .env and add your Supabase keys.');
  }
});
