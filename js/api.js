function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

function formatPrice(value) {
    const price = Number(value) || 0;
    return Number.isInteger(price) ? `$${price}` : `$${price.toFixed(2)}`;
}

async function apiRequest(path, { method = 'GET', body } = {}) {
    // Only send Content-Type when there is a body: sending it on bodyless
    // GETs (e.g. the public catalog) forces a CORS preflight for no reason.
    const headers = { ...Auth.getHeaders() };
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const response = await fetch(config.baseUrl + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        // Spring error bodies often carry only a generic `error` phrase, so fall
        // back to a readable message per status when no detail is provided.
        const statusMessages = {
            400: 'That request was not valid. Please check your input.',
            401: 'Please log in.',
            403: 'You do not have permission to do that.',
            404: 'Not found.',
            409: 'That conflicts with existing data.'
        };
        const message = (data && (data.message || data.detail))
            || statusMessages[response.status]
            || (data && data.error)
            || `Request failed (${response.status})`;
        const err = new Error(message);
        err.status = response.status;
        throw err;
    }

    // The request succeeded, so an error banner from a previous failed
    // attempt (e.g. min price > max price, now fixed) no longer applies.
    // Success messages are left alone.
    const banner = document.getElementById('message-banner');
    if (banner && !banner.hidden && !banner.classList.contains('success')) {
        clearMessage();
    }

    return data;
}

let messageTimer = null;

function showMessage(text, isSuccess = false) {
    clearTimeout(messageTimer);
    const banner = document.getElementById('message-banner');
    banner.textContent = text;
    banner.classList.toggle('success', isSuccess);
    banner.hidden = false;
    // Success toasts fade out on their own; errors stay until fixed/superseded
    if (isSuccess) {
        messageTimer = setTimeout(clearMessage, 4000);
    }
}

function clearMessage() {
    clearTimeout(messageTimer);
    const banner = document.getElementById('message-banner');
    banner.textContent = '';
    banner.classList.remove('success');
    banner.hidden = true;
}

function showError(err, fallback) {
    showMessage((err && err.message) || fallback);
}
