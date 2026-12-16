import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.alwafi.pos',
  appName: 'الوافي',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
    backgroundColor: '#070B14',
  },
  plugins: {
    CapacitorUpdater: {
      autoUpdate: false,
    },
  },
};

export default config;