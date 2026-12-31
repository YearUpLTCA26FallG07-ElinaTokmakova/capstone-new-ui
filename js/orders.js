const Orders = {
    orders: [],

    async load() {
        if (!Auth.isLoggedIn()) return;
        const container = document.getElementById('orders-content');
        container.innerHTML = '<p class="cart-empty">Loading orders…</p>';
        try {
            this.orders = await apiRequest('/orders');
            this.render();
        } catch (err) {
            container.innerHTML = '';
            showError(err, 'Load orders failed.');
        }
    },

    render() {
        const container = document.getElementById('orders-content');

        if (!this.orders.length) {
            container.innerHTML = `
                <p class="cart-empty">You have no orders yet.</p>
                <p class="cart-empty"><button type="button" class="btn-text" data-nav="catalog">Continue shopping</button></p>`;
            return;
        }

        const sorted = [...this.orders].sort(
            (a, b) => new Date(b.date) - new Date(a.date) || b.orderId - a.orderId
        );

        container.innerHTML = sorted.map(order => {
            const date = order.date && !isNaN(new Date(order.date))
                ? new Date(order.date).toLocaleString()
                : (order.date || '');
            const shipping = Number(order.shippingAmount) || 0;
            return `
            <article class="order-card">
                <div class="order-row">
                    <h3>Order #${order.orderId}</h3>
                    <span>${escapeHtml(date)}</span>
                </div>
                <p class="order-meta">Ship to: ${escapeHtml(
                    [order.address, order.city, order.state, order.zip].filter(Boolean).join(', ')
                )}</p>
                <p class="order-meta">Shipping: ${shipping === 0 ? 'Free' : formatPrice(shipping)}</p>
            </article>`;
        }).join('');
    }
};
