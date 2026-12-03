// Modul Autentikasi Pengguna (Kompatibel dengan tabel users/pics Anda)
window.AuthModule = (function () {
  const STORAGE_KEY = 'rnd_mon_user_v81';

  function getCurrentUser() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  async function login(username, password) {
    const cleanUser = username.trim();
    if (!window.db) {
      // Fallback mode demo lokal jika Supabase belum dikonfigurasi
      const demoUser = { id: 'local-admin', username: cleanUser, nama: cleanUser, role: 'admin' };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(demoUser));
      return demoUser;
    }

    // Cek pada tabel users (sesuaikan nama tabel jika menggunakan app_users)
    const { data, error } = await window.db
      .from('users')
      .select('*')
      .ilike('username', cleanUser)
      .limit(1)
      .maybeSingle();

    if (error) throw new Error('Gagal terhubung ke server: ' + error.message);
    if (!data) throw new Error('Username tidak ditemukan.');

    // Verifikasi password (mendukung plain maupun hash SHA-256 hex)
    const hashed = await sha256Hex(password);
    const valid = (data.password === password) || (data.password === hashed) || (data.password_hash === hashed);
    if (!valid) throw new Error('Password salah.');

    const sessionUser = {
      id: data.id,
      username: data.username,
      nama: data.nama || data.full_name || data.username,
      role: (data.role || 'pic').toLowerCase()
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionUser));
    return sessionUser;
  }

  function logout() {
    localStorage.removeItem(STORAGE_KEY);
  }

  async function sha256Hex(text) {
    if (!window.crypto || !window.crypto.subtle) return text;
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  return { getCurrentUser, login, logout };
})();
