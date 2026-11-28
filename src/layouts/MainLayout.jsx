import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import NavbarUtama from '../components/layout/NavbarUtama';
import Footer from '../components/layout/Footer';
import TombolWhatsAppMelayang from '../components/common/TombolWhatsAppMelayang';
import TombolChatbotMelayang from '../components/common/TombolChatbotMelayang';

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
      {diLandingPage ? <TombolChatbotMelayang /> : <TombolWhatsAppMelayang />}
    </div>
  );
};

export default MainLayout;
