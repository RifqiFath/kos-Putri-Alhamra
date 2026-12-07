import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Menu,
  X,
  Bed,
  ShieldCheck,
  MapPin,
  HelpCircle,
  LogIn,
} from "lucide-react";
import logoAlhamra from "../../assets/logos/logo-alhamra.png";

export const NavbarUtama = () => {
  const [bukaMenuMobile, setBukaMenuMobile] = useState(false);
  const lokasi = useLocation();
  const diBeranda = lokasi.pathname === "/";

  const daftarMenu = [
    { label: "Kamar", href: "#kamar", ikon: Bed },
    { label: "Fasilitas", href: "#fasilitas", ikon: ShieldCheck },
    { label: "Lokasi", href: "#lokasi", ikon: MapPin },
    { label: "FAQ", href: "#faq", ikon: HelpCircle },
  ];

  const tutupMenu = () => setBukaMenuMobile(false);

  return (
    <header className="sticky top-0 z-40 bg-permukaan/95 backdrop-blur-md border-b border-garis transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 sm:h-24">
          {/* Kiri: Logo Utama Alhamra */}
          <Link
            to="/"
            className="flex items-center group focus:outline-none focus:ring-2 focus:ring-kuning-mas rounded-lg py-1"
          >
            <img
              src={logoAlhamra}
              alt="Kos Putri Alhamra"
              className="h-14 sm:h-16 md:h-[72px] w-auto object-contain group-hover:scale-105 transition-transform"
            />
          </Link>

          {/* Tengah: Tautan navigasi ringkas (Desktop) */}
          <nav
            className="hidden md:flex items-center gap-7"
            aria-label="Navigasi Utama"
          >
            {daftarMenu.map((menu) => (
              <a
                key={menu.label}
                href={diBeranda ? menu.href : `/${menu.href}`}
                className="text-xs lg:text-sm font-medium text-cokelat-tua/75 hover:text-marun transition-colors"
              >
                {menu.label}
              </a>
            ))}
          </nav>

          {/* Kanan: Satu tombol CTA pil (Desktop) + Hamburger (Mobile) */}
          <div className="flex items-center justify-end gap-3">
            <Link
              to="/login"
              className="hidden md:inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-marun text-permukaan text-xs lg:text-sm font-semibold hover:bg-marun/90 shadow-sm transition-all"
            >
              <LogIn className="w-4 h-4 text-kuning-mas" />
              <span>Login</span>
            </Link>

            <button
              type="button"
              onClick={() => setBukaMenuMobile(!bukaMenuMobile)}
              className="flex md:hidden p-2.5 rounded-xl text-cokelat-tua hover:text-marun hover:bg-latar focus:outline-none focus:ring-2 focus:ring-kuning-mas"
              aria-label={bukaMenuMobile ? "Tutup navigasi" : "Buka navigasi"}
            >
              {bukaMenuMobile ? (
                <X className="w-6 h-6" />
              ) : (
                <Menu className="w-6 h-6" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Menu Drawer Mobile */}
      {bukaMenuMobile && (
        <div className="md:hidden border-b border-garis bg-permukaan px-4 pt-3 pb-6 space-y-2 animate-fadeIn">
          {daftarMenu.map((menu) => {
            const Ikon = menu.ikon;
            return (
              <a
                key={menu.label}
                href={diBeranda ? menu.href : `/${menu.href}`}
                onClick={tutupMenu}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-cokelat-tua hover:bg-latar hover:text-marun transition-colors"
              >
                <Ikon className="w-5 h-5 text-terakota" />
                <span>{menu.label}</span>
              </a>
            );
          })}
          <div className="pt-4 border-t border-garis">
            <Link
              to="/login"
              onClick={tutupMenu}
              className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-full bg-marun text-permukaan font-semibold shadow-sm"
            >
              <LogIn className="w-5 h-5 text-kuning-mas" />
              <span>Login</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};

export default NavbarUtama;
