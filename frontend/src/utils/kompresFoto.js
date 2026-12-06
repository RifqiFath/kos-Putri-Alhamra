export const kompresFoto = async (berkas, sisiMaks = 1600, kualitas = 0.8) => {
  try {
    const bitmap = await createImageBitmap(berkas);
    const skala = Math.min(1, sisiMaks / Math.max(bitmap.width, bitmap.height));
    const kanvas = document.createElement('canvas');
    kanvas.width = Math.round(bitmap.width * skala);
    kanvas.height = Math.round(bitmap.height * skala);
    kanvas.getContext('2d').drawImage(bitmap, 0, 0, kanvas.width, kanvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => kanvas.toBlob(resolve, 'image/jpeg', kualitas));
    return blob && blob.size < berkas.size ? blob : berkas;
  } catch {
    return berkas;
  }
};

// Batas ukuran foto ASLI yang boleh dipilih (sebelum dikompres). Server menerima maksimal 5 MB
// setelah kompresi, jadi foto kamera HP 8-12 MB tetap bisa dikirim.
export const BATAS_FOTO_ASLI = 15 * 1024 * 1024;

export default kompresFoto;
