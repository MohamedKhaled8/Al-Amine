export interface AppEnvConfig {
  readonly supabaseUrl: string;
  readonly supabaseAnonKey: string;
  readonly authProvider: string;
  readonly authApiUrl: string;
  readonly cloudinaryCloudName: string;
  readonly cloudinaryUploadPreset: string;
  readonly videoProviderBaseUrl: string;
}

const readEnv = (key: string, fallback = ''): string => {
  const value = import.meta.env[key];
  return typeof value === 'string' ? value.trim() : fallback;
};

export const env: AppEnvConfig = {
  supabaseUrl: readEnv('VITE_SUPABASE_URL'),
  supabaseAnonKey: readEnv('VITE_SUPABASE_ANON_KEY'),
  authProvider: readEnv('VITE_AUTH_PROVIDER').toLowerCase(),
  authApiUrl: readEnv('VITE_AUTH_API_URL', '/api').replace(/\/$/, '') || '/api',
  cloudinaryCloudName: readEnv('VITE_CLOUDINARY_CLOUD_NAME'),
  cloudinaryUploadPreset: readEnv('VITE_CLOUDINARY_UPLOAD_PRESET'),
  videoProviderBaseUrl: readEnv('VITE_VIDEO_PROVIDER_BASE_URL'),
};
