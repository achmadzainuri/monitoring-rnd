// ============================================================================
// AUTENTIKASI HASHED, TOGGLE MATA PASSWORD, & MANAJEMEN USER ADMIN
// ============================================================================
const authModule = (() => {
    const SESSION_KEY = 'rnd_mon_v8_session';

    async function sha256(message) {
        const msgBuffer = new TextEncoder().encode(message);
        const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }

    function getCurrentUser() {
        const raw = localStorage.getItem(SESSION_KEY);
        return raw ? JSON.parse(raw) : null;
    }

    function setSession(user) {
        const safeUser = {
            id: user.id,
            username: user.username,
            full_name: user.full_name,
            role: user.role
        };
        localStorage.setItem(SESSION_KEY, JSON.stringify(safeUser));
    }

    function logout() {
        localStorage.removeItem(SESSION_KEY);
        location.reload();
    }

    // Fitur 1: Tombol Mata (Show/Hide Password)
    function initPasswordToggles() {
        document.querySelectorAll('.toggle-password-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetId = btn.getAttribute('data-target');
                const input = document.getElementById(targetId);
                if (!input) return;

                const isPassword = input.type === 'password';
                input.type = isPassword ? 'text' : 'password';

                const eyeOpen = btn.querySelector('.icon-eye-open');
                const eyeOff = btn.querySelector('.icon-eye-off');
                if (eyeOpen && eyeOff) {
                    eyeOpen.classList.toggle('hidden', isPassword);
                    eyeOff.classList.toggle('hidden', !isPassword);
                }
            });
        });
    }

    async function login(username, password) {
        const users = await dbClient.getUserByUsername(username.trim().toLowerCase());
        if (!users || users.length === 0) {
            throw new Error('Username tidak ditemukan atau akun nonaktif.');
        }
        const user = users[0];
        const hashed = await sha256(password);
        if (user.password_hash !== hashed) {
            throw new Error('Password salah. Silakan periksa kembali ketikan Anda.');
        }
        setSession(user);
        return user;
    }

    async function changeOwnPassword(oldPassword, newPassword) {
        const current = getCurrentUser();
        if (!current) throw new Error('Sesi berakhir.');
        const users = await dbClient.getUserByUsername(current.username);
        const oldHash = await sha256(oldPassword);
        if (users[0].password_hash !== oldHash) {
            throw new Error('Password lama tidak sesuai.');
        }
        const newHash = await sha256(newPassword);
        await dbClient.updateUser(current.id, { password_hash: newHash });
    }

    async function adminResetPassword(userId, newPassword) {
        const current = getCurrentUser();
        if (!current || current.role !== 'ADMIN') {
            throw new Error('Hanya Admin yang dapat mereset password pengguna.');
        }
        const newHash = await sha256(newPassword);
        await dbClient.updateUser(userId, { password_hash: newHash });
    }

    async function adminCreateUser(username, fullName, password, role) {
        const current = getCurrentUser();
        if (!current || current.role !== 'ADMIN') {
            throw new Error('Hanya Admin yang dapat menambah akun PIC.');
        }
        const password_hash = await sha256(password);
        return await dbClient.createUser({
            username: username.trim().toLowerCase(),
            full_name: fullName.trim(),
            password_hash,
            role: role || 'PIC'
        });
    }

    return {
        sha256,
        getCurrentUser,
        logout,
        initPasswordToggles,
        login,
        changeOwnPassword,
        adminResetPassword,
        adminCreateUser
    };
})();
