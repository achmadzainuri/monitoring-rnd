// Inisialisasi Client Supabase
(function () {
  const cfg = window.APP_CONFIG || {};
  if (window.supabase && cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
    window.db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  } else {
    console.warn('Supabase config belum diisi pada js/config.js');
    window.db = null;
  }
})();
