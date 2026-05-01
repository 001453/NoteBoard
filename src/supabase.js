import { createClient } from '@supabase/supabase-js';

function envTrim(name) {
  const v = process.env[name];
  return typeof v === 'string' ? v.trim() : '';
}

const url = envTrim('REACT_APP_SUPABASE_URL');
const key = envTrim('REACT_APP_SUPABASE_ANON_KEY');

/** Build sırasında env yoksa createClient(undefined) çökerek boş sayfa oluşturur; önce bunu kontrol ederiz */
export const supabaseConfigured = Boolean(url && key);

if (!supabaseConfigured) {
  console.error(
    '[NoteBoard] REACT_APP_SUPABASE_URL ve REACT_APP_SUPABASE_ANON_KEY tanımlı değil. Netlify\'da iki değişkeni ekleyip "Trigger deploy" (tercihen clear cache) çalıştırın.'
  );
}

export const supabase = supabaseConfigured ? createClient(url, key) : null;
