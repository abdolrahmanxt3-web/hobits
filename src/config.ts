/**
 * Supabase project used for syncing between devices.
 * Both values are meant to be public (they ship inside the app); what protects the data is
 * the Row Level Security in supabase/schema.sql plus the user's own sign-in.
 * NEVER put the "service_role" / secret key here.
 * Leave empty to run without sync.
 */
export const SUPABASE_URL = "";
export const SUPABASE_PUBLISHABLE_KEY = "";
