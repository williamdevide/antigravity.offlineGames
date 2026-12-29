import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.milkfeddevs.offlinearcade',
  appName: 'Offline Arcade',
  webDir: 'dist',
  backgroundColor: '#F5EFEB',
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: '#F5EFEB',
      showSpinner: false,
    },
    StatusBar: {
      backgroundColor: '#F5EFEB',
      style: 'DARK',
    },
  },
};

export default config;
