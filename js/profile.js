const PROFILE_FIELDS = ['firstName', 'lastName', 'phone', 'email', 'address', 'city', 'state', 'zip'];

const Profile = {
    data: null,

    field(name) {
        return document.getElementById(`profile-${name}`);
    },

    fill(profile) {
        this.data = profile;
        for (const name of PROFILE_FIELDS) {
            this.field(name).value = profile[name] || '';
        }
    },

    readForm() {
        const body = {};
        for (const name of PROFILE_FIELDS) {
            body[name] = this.field(name).value.trim();
        }
        return body;
    },

    async load() {
        if (!Auth.isLoggedIn()) return;
        try {
            this.fill(await apiRequest('/profile'));
        } catch (err) {
            if (err.status === 404) {
                // Registration normally creates the profile row; recreate it if missing
                try {
                    this.fill(await apiRequest('/profile', { method: 'POST', body: {} }));
                } catch (createErr) {
                    showError(createErr, 'Load profile failed.');
                }
            } else {
                showError(err, 'Load profile failed.');
            }
        }
    },

    async save() {
        const body = this.readForm();
        try {
            let saved;
            try {
                saved = await apiRequest('/profile', { method: 'PUT', body });
            } catch (err) {
                if (err.status !== 404) throw err;
                saved = await apiRequest('/profile', { method: 'POST', body });
            }
            this.fill(saved);
            showMessage('Profile updated.', true);
        } catch (err) {
            showError(err, 'Save profile failed.');
        }
    },

    async deleteProfile(button) {
        // Two-step confirm: first click arms the button, second click deletes
        if (!button.dataset.armed) {
            button.dataset.armed = 'true';
            button.textContent = 'Click again to delete your profile';
            setTimeout(() => {
                delete button.dataset.armed;
                button.textContent = 'Delete profile';
            }, 5000);
            return;
        }
        try {
            await apiRequest('/profile', { method: 'DELETE' });
            delete button.dataset.armed;
            button.textContent = 'Delete profile';
            // Recreate an empty profile so the account stays usable (checkout needs one)
            try {
                this.fill(await apiRequest('/profile', { method: 'POST', body: {} }));
            } catch {
                this.fill({});
            }
            showMessage('Profile deleted. A new empty profile was created for your account.', true);
        } catch (err) {
            delete button.dataset.armed;
            button.textContent = 'Delete profile';
            showError(err, 'Delete profile failed.');
        }
    },

    init() {
        document.getElementById('profile-form').addEventListener('submit', event => {
            event.preventDefault();
            this.save();
        });
        document.getElementById('delete-profile')
            .addEventListener('click', event => this.deleteProfile(event.currentTarget));
    }
};
