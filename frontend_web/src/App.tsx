import React, { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './routes/AppRoutes';
import { realtimeService } from '@shared/services/realtimeService';
import { themeService } from '@shared/services/themeService';

export const App: React.FC = () => {
  useEffect(() => {
    themeService.initSystemTheme();
    realtimeService.ensureConnected();
    const unsubscribeSystem = realtimeService.subscribe(['system'], () => {
      void themeService.syncSystemThemeFromServer();
    });
    return () => {
      unsubscribeSystem();
      realtimeService.disconnect();
    };
  }, []);

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
};

export default App;
