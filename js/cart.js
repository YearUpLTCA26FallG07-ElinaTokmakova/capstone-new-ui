const Cart = {
    items: [],
    total: 0,

    setCart(data) {
        this.items = data && data.items ? Object.values(data.items) : [];
        this.total = data ? Number(data.total) || 0 : 0;
        this.renderHeaderCount();
        this.render();
    },

    async load() {
        if (!Auth.isLoggedIn()) {
            this.setCart({ items: {}, total: 0 });
            return;
        }
        try {
            this.setCart(await apiRequest('/cart'));
        } catch (err) {
            showError(err, 'Load cart failed.');
        }
    },

    async addToCart(productId) {
        if (!Auth.isLoggedIn()) {
            showView('login');
            showMessage('Please log in to add items to your cart.');
            return;
        }
        try {
            this.setCart(await apiRequest(`/cart/products/${productId}`, { method: 'POST' }));
            showMessage('Added to cart.', true);
            // Pulse the (sticky) cart button so the change is visible mid-scroll
            const cartButton = document.getElementById('cart-button');
            cartButton.classList.remove('bump');
            void cartButton.offsetWidth; // restart the animation
            cartButton.classList.add('bump');
            setTimeout(() => cartButton.classList.remove('bump'), 450);
        } catch (err) {
            showError(err, 'Add to cart failed.');
        }
    },

    async updateQuantity(productId, quantity) {
        if (quantity < 1) return;
        try {
            this.setCart(await apiRequest(`/cart/products/${productId}`, {
                method: 'PUT',
                body: { quantity }
            }));
        } catch (err) {
            showError(err, 'Update cart failed.');
        }
    },

    shippingFor(subtotal) {
        // Mirrors Order.checkForFreeShipping() on the backend
        return subtotal >= 100 ? 0 : 7.99;
    },

    async checkout() {
        if (!Auth.isLoggedIn()) {
            showView('login');
            showMessage('Please log in to check out.');
            return;
        }
        if (!this.items.length) return;

        try {
            // The shipping address comes from the profile (OrderService.checkout)
            let profile = null;
            try {
                profile = await apiRequest('/profile');
            } catch (err) {
                if (err.status !== 404) throw err;
            }
            const hasAddress = profile
                && ['address', 'city', 'state', 'zip']
                    .every(f => (profile[f] || '').trim());
            if (!hasAddress) {
                showView('profile');
                showMessage('Add your shipping address to your profile before checkout.');
                return;
            }

            const order = await apiRequest('/orders', { method: 'POST' });
            await this.load(); // checkout emptied the cart on the server
            showView('orders');
            showMessage(`Order #${order.orderId} placed. Thank you!`, true);
        } catch (err) {
            showError(err, 'Checkout failed.');
        }
    },

    async clearCart() {
        try {
            this.setCart(await apiRequest('/cart', { method: 'DELETE' }));
            showMessage('Cart cleared.', true);
        } catch (err) {
            showError(err, 'Clear cart failed.');
        }
    },

    renderHeaderCount() {
        const badge = document.getElementById('cart-count');
        const count = this.items.reduce((sum, item) => sum + item.quantity, 0);
        badge.textContent = count;
        badge.hidden = count === 0;
    },

    render() {
        const container = document.getElementById('cart-content');
        if (!container) return;

        if (!Auth.isLoggedIn()) {
            container.innerHTML = `
                <p class="cart-empty">Please log in to view your cart.</p>
                <p class="cart-empty"><button type="button" class="btn-primary" data-nav="login">Login</button></p>`;
            return;
        }

        if (!this.items.length) {
            container.innerHTML = `
                <p class="cart-empty">Your cart is empty.</p>
                <p class="cart-empty"><button type="button" class="btn-text" data-nav="catalog">Continue shopping</button></p>`;
            return;
        }

        const rows = this.items.map(item => {
            const p = item.product;
            return `
            <div class="cart-row">
                <div class="cart-thumb">
                    <img src="${escapeHtml(Catalog.imageSrc(p))}" alt="${escapeHtml(p.name)}"
                         onerror="this.onerror=null;this.src='images/products/no-image.jpg'">
                </div>
                <div>
                    <p class="cart-item-name">${escapeHtml(p.name)}</p>
                    <p class="cart-item-meta">${escapeHtml(p.subCategory || '')}</p>
                </div>
                <span class="cart-item-price">${formatPrice(p.price)}</span>
                <div style="display:flex;gap:18px;align-items:center;">
                    <span class="stepper">
                        <button type="button" data-cart-dec="${p.productId}" aria-label="Decrease quantity" ${item.quantity <= 1 ? 'disabled' : ''}>&minus;</button>
                        <span class="qty">${item.quantity}</span>
                        <button type="button" data-cart-inc="${p.productId}" aria-label="Increase quantity">+</button>
                    </span>
                    <span class="cart-line-total">${formatPrice(item.lineTotal)}</span>
                </div>
            </div>`;
        }).join('');

        const shipping = this.shippingFor(this.total);
        container.innerHTML = `
            ${rows}
            <div class="cart-footer">
                <button type="button" class="btn-text" id="clear-cart">Clear cart</button>
                <p class="cart-subtotal">Subtotal&nbsp;&nbsp;${formatPrice(this.total)}</p>
            </div>
            <div class="cart-checkout">
                <p class="cart-note">Shipping ${shipping === 0
                    ? 'is free on orders of $100 or more.'
                    : `is ${formatPrice(shipping)} (free on orders of $100 or more).`}<br>
                Total&nbsp;&nbsp;${formatPrice(this.total + shipping)}</p>
                <button type="button" class="btn-primary" id="checkout-button">Checkout</button>
            </div>
            <p class="cart-note">Quantity can be changed with + / &minus;. Use “Clear cart” to remove everything.</p>`;

        document.getElementById('clear-cart')
            .addEventListener('click', () => this.clearCart());
        document.getElementById('checkout-button')
            .addEventListener('click', () => this.checkout());
    }
};
