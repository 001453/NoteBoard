import { createClient } from '@supabase/supabase-js';

const url  = process.env.REACT_APP_SUPABASE_URL;
const key  = process.env.REACT_APP_SUPABASE_ANON_KEY;

if (!url || !key) {
  console.error('⚠️  Supabase env vars eksik! .env dosyanı kontrol et.');
}

export const supabase = createClient(url, key);
