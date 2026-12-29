/**
 * Admin authentication boundary.
 *
 * When Supabase is configured, the seller signs in with Supabase Auth
 * (email + password) and must have `profiles.role = 'admin'`; Row Level
 * Security then enforces that role on every table. When Supabase is not
 * configured, this module reports `configured: false` and the app keeps the
 * existing local seller-password login, so demo behavior is unchanged.
 * No credentials are ever hardcoded here.
 */
import { isSupabaseConfigured, supabase } from './supabaseClient';

export { isSupabaseConfigured };

const ok = (data) => ({ data, error: null });
const fail = (error) => ({ data: null, error });

async function requireAdminProfile(user) {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, email, display_name, role')
    .eq('id', user.id)
    .single();
  if (error) return fail(error);
  if (profile.role !== 'admin') {
    await supabase.auth.signOut();
    return fail(new Error('not-admin'));
  }
  return ok({ role: 'seller', id: user.id, name: profile.display_name || 'Penjual', email: user.email });
}

/** Sign the admin in. Resolves `{ data: session, error }`, never throws. */
export async function signInAdmin(email, password) {
  if (!isSupabaseConfigured) return fail(new Error('supabase-not-configured'));
  if (!email?.trim() || !password) return fail(new Error('email-and-password-required'));
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) return fail(error);
  return requireAdminProfile(data.user);
}

/** Restore an existing Supabase admin session, if any. */
export async function getAdminSession() {
  if (!isSupabaseConfigured) return ok(null);
  const { data, error } = await supabase.auth.getSession();
  if (error) return fail(error);
  if (!data.session?.user) return ok(null);
  return requireAdminProfile(data.session.user);
}

/** Sign out of Supabase Auth (no-op when unconfigured). */
export async function signOutAdmin() {
  if (!isSupabaseConfigured) return ok(null);
  const { error } = await supabase.auth.signOut();
  return error ? fail(error) : ok(null);
}

/** Change the signed-in admin's Supabase password. */
export async function changeAdminPassword(newPassword) {
  if (!isSupabaseConfigured) return fail(new Error('supabase-not-configured'));
  if (!newPassword || newPassword.length < 6) return fail(new Error('password-too-short'));
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  return error ? fail(error) : ok(null);
}
