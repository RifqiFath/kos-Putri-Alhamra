const { Joi, id } = require('../../middlewares/validasi');

const MAKS_HARI = 14;

module.exports = {
  // Skema validasi untuk pembaruan pengaturan pengingat (minimal satu field harus diisi)
  simpan: {
    body: Joi.object({
      hari_sebelum_jatuh_tempo: Joi.number().integer().min(1).max(MAKS_HARI).label('Hari sebelum jatuh tempo')
        .messages({
          'number.base': `Hari sebelum jatuh tempo harus bilangan bulat 1 sampai ${MAKS_HARI}`,
          'number.integer': `Hari sebelum jatuh tempo harus bilangan bulat 1 sampai ${MAKS_HARI}`,
          'number.min': `Hari sebelum jatuh tempo harus bilangan bulat 1 sampai ${MAKS_HARI}`,
          'number.max': `Hari sebelum jatuh tempo harus bilangan bulat 1 sampai ${MAKS_HARI}`,
        }),
      jam_kirim: Joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d$/).label('Jam kirim')
        .messages({
          'string.pattern.base': 'Jam kirim harus berformat HH:MM (contoh 08:00)',
          'string.base': 'Jam kirim harus berformat HH:MM (contoh 08:00)',
          'string.empty': 'Jam kirim harus berformat HH:MM (contoh 08:00)',
        }),
      is_active: Joi.boolean().label('is_active').messages({ 'boolean.base': 'is_active harus true atau false' }),
    }).or('hari_sebelum_jatuh_tempo', 'jam_kirim', 'is_active'),
  },
  // Skema validasi untuk pengiriman pengingat manual
  kirim: {
    body: Joi.object({
      tagihan_id: id('tagihan_id').optional(),
      hari_sebelum_jatuh_tempo: Joi.number().integer().min(1).max(MAKS_HARI)
        .messages({
          'number.base': `Hari sebelum jatuh tempo harus bilangan bulat 1 sampai ${MAKS_HARI}`,
          'number.integer': `Hari sebelum jatuh tempo harus bilangan bulat 1 sampai ${MAKS_HARI}`,
          'number.min': `Hari sebelum jatuh tempo harus bilangan bulat 1 sampai ${MAKS_HARI}`,
          'number.max': `Hari sebelum jatuh tempo harus bilangan bulat 1 sampai ${MAKS_HARI}`,
        }),
    }),
  },
};
