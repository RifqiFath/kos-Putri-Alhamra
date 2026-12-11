const { Joi } = require('../../middlewares/validasi');

const sessionId = Joi.string().pattern(/^[A-Za-z0-9_-]{16,64}$/).required().label('ID sesi')
  .messages({ 'string.pattern.base': 'ID sesi tidak valid' });

module.exports = {
  // Skema validasi body permintaan pengiriman pesan chat
  kirim: {
    body: Joi.object({
      // Validator kustom untuk memastikan pesan tidak kosong setelah di-trim dan maksimal 1000 karakter
      pesan: Joi.string().custom((v, h) => {
        const t = v.trim();
        if (!t) return h.error('string.empty');
        if (t.length > 1000) return h.error('string.max', { limit: 1000 });
        return v;
      }).required().label('Pertanyaan'),
      session_id: sessionId,
    }),
  },
  // Skema validasi parameter URL untuk mengambil riwayat sesi chat
  riwayat: {
    params: Joi.object({ sessionId }),
  },
};
