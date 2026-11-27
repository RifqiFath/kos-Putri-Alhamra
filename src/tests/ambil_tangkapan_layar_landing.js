import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const folderHasil = path.resolve(__dirname, '../../docs/tangkapan_layar/finalisasi_landing');
fs.mkdirSync(folderHasil, { recursive: true });

async function ambilTangkapanLayar() {
  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
  });

  try {
    // 1. Desktop 1440x900
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);

    // Cek horizontal overflow
    const overflowDesktop = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    console.log('Overflow Desktop (1440px):', overflowDesktop);

    await page.screenshot({
      path: path.join(folderHasil, '01_hero_desktop_1440.png'),
      fullPage: false,
    });

    await page.locator('#kamar').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(folderHasil, '02_kamar_seragam_desktop.png'),
      fullPage: false,
    });

    await page.locator('#fasilitas').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(folderHasil, '03_fasilitas_editorial_desktop.png'),
      fullPage: false,
    });

    await page.locator('#galeri').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(folderHasil, '04_galeri_asimetris_desktop.png'),
      fullPage: false,
    });

    // 2. Mobile 390x844
    const pageMobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await pageMobile.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
    await pageMobile.waitForTimeout(500);

    const overflowMobile = await pageMobile.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    console.log('Overflow Mobile (390px):', overflowMobile);

    await pageMobile.screenshot({
      path: path.join(folderHasil, '05_hero_mobile_390.png'),
      fullPage: false,
    });

    console.log('Selesai mengambil screenshot finalisasi landing page.');
  } finally {
    await browser.close();
  }
}

ambilTangkapanLayar();
