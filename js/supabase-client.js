// ============================================================================
// SUPABASE REST CLIENT & ONE-WAY GOOGLE SHEETS SYNC (v8.1)
// ============================================================================
const dbClient = (() => {
    const getHeaders = () => ({
        'apikey': APP_CONFIG.SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${APP_CONFIG.SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
    });

    async function request(endpoint, method = 'GET', body = null) {
        const url = `${APP_CONFIG.SUPABASE_URL}/rest/v1/${endpoint}`;
        const options = { method, headers: getHeaders() };
        if (body) options.body = JSON.stringify(body);
        const res = await fetch(url, options);
        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`Supabase Error (${res.status}): ${errText}`);
        }
        return res.status === 204 ? null : await res.json();
    }

    async function syncToGoogleSheet(payload) {
        if (!APP_CONFIG.GAS_SYNC_URL || APP_CONFIG.GAS_SYNC_URL.includes('YOUR_DEPLOYED')) return;
        try {
            await fetch(APP_CONFIG.GAS_SYNC_URL, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        } catch (err) {
            console.warn('Sinkronisasi satu arah ke Google Sheet tertunda:', err);
        }
    }

    return {
        // Users
        getUsers: () => request('users?select=*&order=full_name.asc'),
        getUserByUsername: (username) => request(`users?username=eq.${encodeURIComponent(username)}&is_active=eq.true&select=*`),
        createUser: (data) => request('users', 'POST', data),
        updateUser: (id, data) => request(`users?id=eq.${id}`, 'PATCH', data),

        // Master Dept / Bagian (Untuk Divisi TS)
        getMasterDepts: () => request('master_dept?select=*&order=urutan.asc,nama_dept.asc'),
        createMasterDept: (data) => request('master_dept', 'POST', data),
        updateMasterDept: (id, data) => request(`master_dept?id=eq.${id}`, 'PATCH', data),

        // Projects
        getProjects: () => request('projects?select=*&order=created_at.desc'),
        createProject: async (data) => {
            const res = await request('projects', 'POST', data);
            await syncToGoogleSheet({ action: 'UPSERT_PROJECT', data: res[0] });
            return res[0];
        },
        updateProject: async (id, data) => {
            data.updated_at = new Date().toISOString();
            const res = await request(`projects?id=eq.${id}`, 'PATCH', data);
            await syncToGoogleSheet({ action: 'UPSERT_PROJECT', data: res[0] });
            return res[0];
        },
        deleteProject: async (id) => {
            await request(`projects?id=eq.${id}`, 'DELETE');
            await syncToGoogleSheet({ action: 'DELETE_PROJECT', id });
        },

        // Logs
        getLogs: () => request('project_logs?select=*&order=log_date.desc,created_at.desc'),
        getLogsByProject: (projectId) => request(`project_logs?project_id=eq.${projectId}&select=*&order=log_date.desc,created_at.desc`),
        createLog: async (data) => {
            const res = await request('project_logs', 'POST', data);
            await syncToGoogleSheet({ action: 'UPSERT_LOG', data: res[0] });
            return res[0];
        },
        updateLog: async (id, data) => {
            data.edited_at = new Date().toISOString();
            const res = await request(`project_logs?id=eq.${id}`, 'PATCH', data);
            await syncToGoogleSheet({ action: 'UPSERT_LOG', data: res[0] });
            return res[0];
        },
        deleteLog: async (id) => {
            await request(`project_logs?id=eq.${id}`, 'DELETE');
            await syncToGoogleSheet({ action: 'DELETE_LOG', id });
        },
        syncFullSnapshot: (projects, logs) => syncToGoogleSheet({ action: 'FULL_SYNC', projects, logs })
    };
})();
