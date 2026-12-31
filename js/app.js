const VIEWS = ['catalog', 'cart', 'login', 'register', 'profile', 'orders', 'admin'];

function showView(name) {
    if (!VIEWS.includes(name)) name = 'catalog';

    let notice = null;
    if (['profile', 'orders', 'admin'].includes(name) && !Auth.isLoggedIn()) {
        name = 'login';
        notice = 'Please log in to view that page.';
    } else if (name === 'admin' && !Auth.isAdmin()) {
        name = 'catalog';
        notice = 'Only admins can view that page.';
    }

    document.querySelectorAll('.view').forEach(view => {
        view.hidden = view.dataset.view !== name;
    });
    clearMessage();
    window.scrollTo({ top: 0 });
    if (location.hash !== `#/${name}`) {
        history.pushState(null, '', `#/${name}`);
    }
    if (notice) showMessage(notice);
    if (name === 'cart') Cart.render();
    if (name === 'profile') Profile.load();
    if (name === 'orders') Orders.load();
    if (name === 'admin') Admin.load();
}

function viewFromHash() {
    return location.hash.replace('#/', '') || 'catalog';
}

// Price filters work in $10 increments: snap whatever was typed/stepped to the nearest 10
function snapPriceTo10(input) {
    if (input.value.trim() === '' || isNaN(Number(input.value))) return '';
    const snapped = Math.max(0, Math.round(Number(input.value) / 10) * 10);
    input.value = snapped;
    return String(snapped);
}

document.addEventListener('DOMContentLoaded', async () => {
    Auth.renderAccountArea();

    // Delegated so buttons rendered later (e.g. in the cart view) work too
    document.addEventListener('click', event => {
        const nav = event.target.closest('[data-nav]');
        if (nav) showView(nav.dataset.nav);
    });
    document.getElementById('cart-button')
        .addEventListener('click', () => showView('cart'));
    document.querySelectorAll('[data-focus-categories]').forEach(el => {
        el.addEventListener('click', () => {
            const target = document.getElementById('filter-category');
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            target.focus();
        });
    });

    window.addEventListener('hashchange', () => showView(viewFromHash()));

    Profile.init();
    Admin.init();

    // Catalog events (delegated)
    document.getElementById('filter-category').addEventListener('change', event => {
        Catalog.activeCategory = Number(event.target.value);
        Catalog.updateGenreVisibility();
        Catalog.search();
    });

    document.getElementById('filter-min-price').addEventListener('change', event => {
        Catalog.minPrice = snapPriceTo10(event.target);
        Catalog.search();
    });
    document.getElementById('filter-max-price').addEventListener('change', event => {
        Catalog.maxPrice = snapPriceTo10(event.target);
        Catalog.search();
    });
    document.getElementById('filter-subcategory').addEventListener('change', event => {
        Catalog.subCategory = event.target.value;
        Catalog.search();
    });
    document.getElementById('clear-filters').addEventListener('click', () => {
        document.getElementById('filter-category').value = '0';
        document.getElementById('filter-min-price').value = '';
        document.getElementById('filter-max-price').value = '';
        document.getElementById('filter-subcategory').value = '';
        Catalog.clearFilters();
    });

    document.getElementById('sort-select').addEventListener('change', event => {
        Catalog.sort = event.target.value;
        Catalog.render();
    });

    document.getElementById('product-grid').addEventListener('click', event => {
        const target = event.target.closest('[data-action]');
        if (!target) return;
        const id = Number(target.dataset.id);
        if (target.dataset.action === 'detail') Catalog.openDetail(id);
        if (target.dataset.action === 'add') Cart.addToCart(id);
    });

    // Infinite scroll: load the next batch when the sentinel after the grid
    // approaches the viewport (all products are already fetched and filtered)
    const sentinel = document.getElementById('infinite-sentinel');
    if (sentinel && 'IntersectionObserver' in window) {
        new IntersectionObserver(entries => {
            if (entries[0].isIntersecting) Catalog.loadMore();
        }, { rootMargin: '400px' }).observe(sentinel);
    }

    // Product modal
    document.getElementById('modal-close')
        .addEventListener('click', () => Catalog.closeDetail());
    document.getElementById('product-modal').addEventListener('click', event => {
        if (event.target.id === 'product-modal') Catalog.closeDetail();
    });
    document.getElementById('modal-add')
        .addEventListener('click', () => {
            if (!Catalog.currentProduct) return;
            Catalog.closeDetail();
            Cart.addToCart(Catalog.currentProduct.productId);
        });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') Catalog.closeDetail();
    });

    // Cart quantity steppers (delegated — rows are re-rendered)
    document.getElementById('cart-content').addEventListener('click', event => {
        const inc = event.target.closest('[data-cart-inc]');
        const dec = event.target.closest('[data-cart-dec]');
        const itemFor = id => Cart.items.find(i => i.product.productId === id);
        if (inc) {
            const item = itemFor(Number(inc.dataset.cartInc));
            if (item) Cart.updateQuantity(item.product.productId, item.quantity + 1);
        }
        if (dec) {
            const item = itemFor(Number(dec.dataset.cartDec));
            if (item) Cart.updateQuantity(item.product.productId, item.quantity - 1);
        }
    });

    // Auth forms
    document.getElementById('login-form').addEventListener('submit', async event => {
        event.preventDefault();
        try {
            await Auth.login(
                document.getElementById('login-username').value.trim(),
                document.getElementById('login-password').value
            );
            showView('catalog');
            showMessage('Logged in.', true);
        } catch (err) {
            showError(err, 'Login failed.');
        }
    });

    document.getElementById('register-form').addEventListener('submit', async event => {
        event.preventDefault();
        const username = document.getElementById('register-username').value.trim();
        const password = document.getElementById('register-password').value;
        const confirm = document.getElementById('register-confirm').value;
        if (password !== confirm) {
            showMessage('Passwords do not match.');
            return;
        }
        try {
            await Auth.register(username, password, confirm);
            showView('login');
            showMessage('Account created. Please log in.', true);
        } catch (err) {
            showError(err, 'Registration failed.');
        }
    });

    // Show the initial view first so showView() does not clear any
    // "could not load products" error shown while loading below.
    // The catalog itself is public — no login needed to browse it.
    showView(viewFromHash());
    await Catalog.loadPhotos();
    await Catalog.load();
    await Cart.load();
});
