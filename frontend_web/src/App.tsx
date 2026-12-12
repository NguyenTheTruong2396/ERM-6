import React, { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './routes/AppRoutes';
import { realtimeService } from '@shared/services/realtimeService';

export const App: React.FC = () => {
  useEffect(() => {
    realtimeService.ensureConnected();
    return () => realtimeService.disconnect();
  }, []);

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
};

export default App;
