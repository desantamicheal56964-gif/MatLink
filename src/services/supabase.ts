import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_PROJECT_ID = 'jfclkwimnpixijyfrihs';

export const supabaseUrl: string =
  import.meta.env.VITE_SUPABASE_URL || `https://${SUPABASE_PROJECT_ID}.supabase.co`;

// Supabase publishable key (safe for browser use with Row Level Security enabled).
// Never place a service_role/secret key in client-side code.
const supabasePublishableKey: string =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable__CzJy5SwQVuaz1sf6dfP3w_ij2vcOHg';

export const isSupabaseConfigured: boolean = Boolean(
  supabaseUrl && supabaseUrl.startsWith('https://') && supabasePublishableKey
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export const supabaseConfig = {
  projectId: SUPABASE_PROJECT_ID,
  url: supabaseUrl,
  isConfigured: isSupabaseConfigured,
} as const;
