import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import NavbarUtama from '../../shared/components/layout/NavbarUtama';
import Footer from '../../shared/components/layout/Footer';
import TombolChatbotMelayang from '../../modules/chat/components/TombolChatbotMelayang';

export const MainLayout = () => {
  const lokasi = useLocation();
  const diLandingPage = lokasi.pathname === '/';

  return (
    <div className="min-h-screen flex flex-col bg-latar text-cokelat-tua">
      <NavbarUtama />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      {diLandingPage ? <TombolChatbotMelayang /> : null}
    </div>
  );
};

export default MainLayout;
