import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@/types/database.types';
import { env } from '../config/env';

export type TypedSupabaseClient = SupabaseClient<Database>;

let clientInstance: TypedSupabaseClient | null = null;

export const getSupabaseClient = (): TypedSupabaseClient => {
  if (!clientInstance) {
    clientInstance = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return clientInstance;
};
