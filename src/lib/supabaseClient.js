/**
 * Supabase client singleton.
 *
 * The app must keep working with no backend configured (demo mode), so this
 * module never throws when env vars are missing: `supabase` is simply null
 * and `isSupabaseConfigured` is false. The data layer in `./db.js` checks
 * the flag and falls back to localStorage.
 *
 * Only the anon (publishable) key belongs here. It is safe to expose because
 * Row Level Security policies in supabase/migrations/0001_init.sql decide
 * what it may read or write. Never put the service-role key in frontend code.
 */
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = isSupabaseConfigured ? createClient(url, anonKey) : null;
