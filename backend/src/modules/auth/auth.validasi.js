const { Joi } = require('../../middlewares/validasi');

module.exports = {
  // Skema validasi body permintaan untuk endpoint login
  login: {
    body: Joi.object({
      username: Joi.string().max(100).required().label('Username'),
      password: Joi.string().max(200).required().label('Password'),
    }),
  },

  // Skema validasi body permintaan untuk endpoint ganti password
  gantiPassword: {
    body: Joi.object({
      password_lama: Joi.string().max(200).required().label('Password lama'),
      password_baru: Joi.string().min(8).max(72).required().label('Password baru'),
    }),
  },
};
