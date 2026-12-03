const { Joi } = require('../../middlewares/validasi');

// Skema Joi modul auth (lapis pertama). Aturan lain (password baru beda dari yang lama,
// cocok tidaknya password) tetap di authController.
module.exports = {
  // POST /auth/login
  login: {
    body: Joi.object({
      username: Joi.string().max(100).required().label('Username'),
      password: Joi.string().max(200).required().label('Password'),
    }),
  },

  // PATCH /auth/password
  gantiPassword: {
    body: Joi.object({
      password_lama: Joi.string().max(200).required().label('Password lama'),
      password_baru: Joi.string().min(8).max(72).required().label('Password baru'),
    }),
  },
};
