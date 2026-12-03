const { Joi } = require('../../middlewares/validasi');

// session_id dibuat browser (crypto.randomUUID atau acak), hanya huruf, angka, '-' dan '_'
const sessionId = Joi.string().pattern(/^[A-Za-z0-9_-]{16,64}$/).required().label('ID sesi')
  .messages({ 'string.pattern.base': 'ID sesi tidak valid' });

module.exports = {
  kirim: {
    body: Joi.object({
      pesan: Joi.string().custom((v, h) => {
        const t = v.trim();
        if (!t) return h.error('string.empty');
        if (t.length > 1000) return h.error('string.max', { limit: 1000 });
        return v;
      }).required().label('Pertanyaan'),
      session_id: sessionId,
    }),
  },
  riwayat: {
    params: Joi.object({ sessionId }),
  },
};
