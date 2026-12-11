import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../modules/auth/context/AuthContext';
import { ToastProvider } from '../shared/context/ToastContext';
import AppRouter from './router/AppRouter';

export const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AppRouter />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
