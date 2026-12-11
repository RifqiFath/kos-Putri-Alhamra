import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Koordinat persis Kos Putri Alhamra (Jl. Buraq, Simpang Baru, Binawidya, Pekanbaru)
const KOORDINAT_KOS = [0.472769, 101.3854233];

// Cache rute OSRM per koordinat tujuan agar tidak melakukan fetch berulang
const cacheRute = new Map();

/**
 * Membuat ikon pin kustom berbasis HTML/CSS agar tidak bergantung pada aset PNG bawaan Leaflet.
 */
const buatIkonPin = (label, warnaBg) =>
  L.divIcon({
    className: '',
    iconSize: [0, 0],
    iconAnchor: [7, 7],
    html: `
      <div style="position:relative;display:flex;align-items:center;gap:6px;transform:translate(-7px,-7px);">
        <span style="width:14px;height:14px;border-radius:9999px;background:${warnaBg};border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.35);display:inline-block;flex-shrink:0;"></span>
        <span style="background:#FFFFFF;color:#4A2E2B;font-size:11px;font-weight:700;padding:2px 8px;border-radius:9999px;border:1px solid #E2E8E6;box-shadow:0 2px 6px rgba(0,0,0,0.12);white-space:nowrap;">${label}</span>
      </div>
    `,
  });

/**
 * Peta interaktif Leaflet + CartoDB Voyager + OSRM Routing untuk menampilkan rute dari Kos ke kampus terpilih.
 */
export const PetaRuteKos = ({ kampus }) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  // Inisialisasi peta sekali saat komponen dipasang
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: KOORDINAT_KOS,
      zoom: 14,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  const latTujuan = kampus?.koordinat?.[0];
  const lngTujuan = kampus?.koordinat?.[1];
  const namaKampus = kampus?.singkat;

  // Perbarui pin tujuan & garis rute jalan asli hanya ketika koordinat kampus benar-benar berubah
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || latTujuan == null || lngTujuan == null) return;

    const controller = new AbortController();
    const tujuan = [latTujuan, lngTujuan];
    const kunciCache = `${latTujuan},${lngTujuan}`;

    const gambarPeta = async () => {
      group.clearLayers();

      L.marker(KOORDINAT_KOS, {
        icon: buatIkonPin('Kos Alhamra', '#682D2B'),
      }).addTo(group);

      L.marker(tujuan, {
        icon: buatIkonPin(namaKampus, '#A85A52'),
      }).addTo(group);

      let jalurKoordinat = [KOORDINAT_KOS, tujuan];
      let garisPutus = true;

      if (cacheRute.has(kunciCache)) {
        jalurKoordinat = cacheRute.get(kunciCache);
        garisPutus = false;
      } else {
        try {
          const url = `https://router.project-osrm.org/route/v1/driving/${KOORDINAT_KOS[1]},${KOORDINAT_KOS[0]};${tujuan[1]},${tujuan[0]}?overview=full&geometries=geojson`;
          const res = await fetch(url, { signal: controller.signal });
          if (res.ok) {
            const json = await res.json();
            const coords = json?.routes?.[0]?.geometry?.coordinates;
            if (Array.isArray(coords) && coords.length > 1) {
              jalurKoordinat = coords.map(([lng, lat]) => [lat, lng]);
              cacheRute.set(kunciCache, jalurKoordinat);
              garisPutus = false;
            }
          }
        } catch {
          // Abaikan jika dibatalkan atau offline; gunakan garis penghubung fallback
        }
      }

      if (controller.signal.aborted) return;

      const polyline = L.polyline(jalurKoordinat, {
        color: '#682D2B',
        weight: 4,
        opacity: 0.9,
        dashArray: garisPutus ? '6 6' : undefined,
      }).addTo(group);

      map.fitBounds(polyline.getBounds(), { padding: [36, 36], maxZoom: 15 });
    };

    gambarPeta();
    return () => controller.abort();
  }, [latTujuan, lngTujuan, namaKampus]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full z-0"
      aria-label={`Peta rute dari Kos Putri Alhamra ke ${kampus?.singkat || 'kampus'}`}
    />
  );
};

export default PetaRuteKos;
