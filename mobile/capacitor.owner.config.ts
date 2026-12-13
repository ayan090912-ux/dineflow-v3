import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dinely.owner',
  appName: 'Dinely Owner',
  webDir: 'www',
  server: {
    url: 'https://dinely.food/owner/login',
    cleartext: false,
    allowNavigation: ['dinely.food', '*.dinely.food'],
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0b0c10',
    },
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#0b0c10',
      showSpinner: false,
    },
  },
  ios: {
    contentInset: 'automatic',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
