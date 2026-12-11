const pool = require('../../config/db');

// Mencari data akun berdasarkan username (case-insensitive) untuk keperluan autentikasi.
// Parameter: username (string). Mengembalikan objek akun atau null jika tidak ditemukan.
const cariBerdasarkanUsername = async (username) => {
  const { rows } = await pool.query(
    `SELECT akun_id, username, password, nama, role, is_active
       FROM akun
      WHERE LOWER(username) = $1`,
    [username]
  );
  return rows[0] || null;
};

// Mengambil data profil akun (tanpa password) berdasarkan akun_id.
// Parameter: akunId (number/string). Mengembalikan objek profil akun atau null.
const cariProfilBerdasarkanId = async (akunId) => {
  const { rows } = await pool.query(
    'SELECT akun_id, username, nama, no_hp, role FROM akun WHERE akun_id = $1',
    [akunId]
  );
  return rows[0] || null;
};

// Mengambil hash password dan role akun berdasarkan akun_id untuk verifikasi ganti password.
// Parameter: akunId (number/string). Mengembalikan objek { password, role } atau null.
const cariPasswordDanRole = async (akunId) => {
  const { rows } = await pool.query(
    'SELECT password, role FROM akun WHERE akun_id = $1',
    [akunId]
  );
  return rows[0] || null;
};

// Memperbarui hash password akun di database dan mengembalikan timestamp perubahan dalam detik epoch.
// Parameter: akunId (number/string), hashBaru (string). Mengembalikan { diganti_detik } atau null.
const perbaruiPassword = async (akunId, hashBaru) => {
  const { rows } = await pool.query(
    `UPDATE akun a
        SET password = $2
      WHERE a.akun_id = $1
     RETURNING FLOOR(EXTRACT(EPOCH FROM (to_jsonb(a) ->> 'password_diganti_pada')::timestamptz))::bigint AS diganti_detik`,
    [akunId, hashBaru]
  );
  return rows[0] || null;
};

module.exports = {
  cariBerdasarkanUsername,
  cariProfilBerdasarkanId,
  cariPasswordDanRole,
  perbaruiPassword,
};
