import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Read the callback before the SDK removes the authorization code from the URL.
export const isOAuthCallback = new URLSearchParams(window.location.search).has('code');

// No service-role key or Google client secret belongs in the browser bundle.
export const authClient = url && key ? createClient(url, key, {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) : null;
