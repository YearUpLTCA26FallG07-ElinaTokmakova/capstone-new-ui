const Auth = {
    user: {},

    load() {
        try {
            this.user = JSON.parse(localStorage.getItem('user')) || {};
        } catch {
            this.user = {};
        }
    },

    save(data) {
        // authorities is a set on the backend, so it may hold several roles
        const roles = data.user && data.user.authorities
            ? [...data.user.authorities]
                .map(a => (typeof a === 'string' ? a : a.name))
                .filter(Boolean)
            : [];
        this.user = {
            token: data.token,
            userId: data.user ? data.user.id : undefined,
            username: data.user ? data.user.username : undefined,
            roles,
            role: roles[0] || 'USER'
        };
        localStorage.setItem('user', JSON.stringify(this.user));
    },

    isLoggedIn() {
        return !!this.user.token;
    },

    isAdmin() {
        const roles = [...(this.user.roles || []), this.user.role].filter(Boolean);
        return roles.some(r => r.includes('ADMIN'));
    },

    getHeaders() {
        return this.isLoggedIn()
            ? { 'Authorization': `Bearer ${this.user.token}` }
            : {};
    },

    async login(username, password) {
        const data = await apiRequest('/login', {
            method: 'POST',
            body: { username, password }
        });
        this.save(data);
        this.renderAccountArea();
        await Cart.load();
        return data;
    },

    async register(username, password, confirmPassword) {
        return apiRequest('/register', {
            method: 'POST',
            body: { username, password, confirmPassword, role: 'USER' }
        });
    },

    logout() {
        this.user = {};
        localStorage.removeItem('user');
        Cart.setCart({ items: {}, total: 0 });
        this.renderAccountArea();
    },

    renderAccountArea() {
        const area = document.getElementById('account-area');
        if (!area) return;

        if (this.isLoggedIn()) {
            area.innerHTML =
                `<span class="account-actions">` +
                `<button type="button" class="account-link" data-nav="profile">Profile</button>` +
                `<button type="button" class="account-link" data-nav="orders">Orders</button>` +
                (this.isAdmin()
                    ? `<button type="button" class="account-link" data-nav="admin">Admin</button>`
                    : '') +
                `<button type="button" class="account-link" id="logout-button" aria-label="Log out">` +
                `${escapeHtml(this.user.username)} · Logout</button></span>`;
            document.getElementById('logout-button')
                .addEventListener('click', () => { this.logout(); showView('catalog'); });
        } else {
            area.innerHTML =
                `<button type="button" class="icon-btn" id="account-button" aria-label="Login">` +
                `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">` +
                `<circle cx="12" cy="8" r="4"></circle><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"></path></svg></button>`;
            document.getElementById('account-button')
                .addEventListener('click', () => showView('login'));
        }
    }
};

Auth.load();
