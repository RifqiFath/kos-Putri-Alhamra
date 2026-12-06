const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
});

const BUCKET_FOTO = process.env.SUPABASE_BUCKET_FOTO || 'foto-laporan';

const BUCKET_BUKTI = process.env.SUPABASE_BUCKET_BUKTI || 'bukti-bayar';

module.exports = { supabase, BUCKET_FOTO, BUCKET_BUKTI };
