const Catalog = {
    categories: [],
    products: [],
    allProducts: [],
    photos: null,
    activeCategory: 0,
    minPrice: '',
    maxPrice: '',
    subCategory: '',
    sort: 'featured',
    batchSize: 9,
    renderedCount: 0,
    currentProduct: null,

    async loadPhotos() {
        try {
            this.photos = await (await fetch('images/products/photos.json')).json();
        } catch {
            this.photos = [];
        }
    },

    imageSrc(product) {
        const file = product.imageUrl || 'no-image.jpg';
        if (/^(https?:)?\/\//.test(file) || file.startsWith('/')) return file;
        if (this.photos && !this.photos.includes(file)) return 'images/products/no-image.jpg';
        return `images/products/${file}`;
    },

    async load() {
        try {
            const [products, categories] = await Promise.all([
                apiRequest('/products'),
                apiRequest('/categories').catch(() => [])
            ]);
            // Unfiltered copy drives category counts and the genre list;
            // the grid itself is filled by search() with server-side filters.
            this.allProducts = products;
            this.categories = categories;
            this.renderCategories();
            this.renderSubCategories();
            await this.search();
        } catch (err) {
            showError(err, 'Loading products failed.');
            document.getElementById('product-grid').innerHTML =
                `<p class="grid-empty">Could not load products. Make sure the API is running at ${escapeHtml(config.baseUrl)}.</p>`;
        }
    },

    // GET /products?cat=&minPrice=&maxPrice=&subCategory= (see ProductsController)
    async search() {
        if (this.minPrice !== '' && this.maxPrice !== ''
            && Number(this.minPrice) > Number(this.maxPrice)) {
            showMessage('Min price cannot be higher than max price.');
            return;
        }
        const params = new URLSearchParams();
        if (this.activeCategory) params.set('cat', this.activeCategory);
        if (this.minPrice !== '') params.set('minPrice', this.minPrice);
        if (this.maxPrice !== '') params.set('maxPrice', this.maxPrice);
        if (this.subCategory) params.set('subCategory', this.subCategory);

        try {
            this.products = await apiRequest(`/products?${params}`);
            this.render();
        } catch (err) {
            showError(err, 'Searching products failed.');
        }
    },

    clearFilters() {
        this.activeCategory = 0;
        this.minPrice = '';
        this.maxPrice = '';
        this.subCategory = '';
        this.renderCategories();
        this.search();
    },

    accessoryCategoryIds() {
        return new Set(
            this.categories
                .filter(c => /accessor/i.test(c.name))
                .map(c => c.categoryId)
        );
    },

    // Music categories (Vinyl Records, CDs) are the non-accessories ones:
    // their subCategory is a genre, accessories' subCategory is a color.
    isMusicCategory(categoryId) {
        if (!categoryId) return false;
        const accessories = this.accessoryCategoryIds();
        return this.categories.some(
            c => c.categoryId === categoryId && !accessories.has(categoryId)
        );
    },

    // Genre filter is only shown for Vinyl/CDs; hiding it clears the genre.
    updateGenreVisibility() {
        const wrap = document.getElementById('genre-filter');
        if (!wrap) return;
        const show = this.isMusicCategory(this.activeCategory);
        wrap.hidden = !show;
        if (!show) {
            this.subCategory = '';
            const select = document.getElementById('filter-subcategory');
            if (select) select.value = '';
        }
    },

    renderSubCategories() {
        const select = document.getElementById('filter-subcategory');
        if (!select) return;
        const accessoryIds = this.accessoryCategoryIds();
        const musicProducts = accessoryIds.size
            ? this.allProducts.filter(p => !accessoryIds.has(p.categoryId))
            : this.allProducts;
        const genres = [...new Set(
            musicProducts.map(p => p.subCategory).filter(Boolean)
        )].sort((a, b) => a.localeCompare(b));
        const current = this.subCategory;
        select.innerHTML = '<option value="">All genres</option>' +
            genres.map(g =>
                `<option value="${escapeHtml(g)}"${g === current ? ' selected' : ''}>${escapeHtml(g)}</option>`
            ).join('');
    },

    visibleProducts() {
        let list = [...this.products];

        switch (this.sort) {
            case 'price-asc': list.sort((a, b) => a.price - b.price); break;
            case 'price-desc': list.sort((a, b) => b.price - a.price); break;
            case 'name': list.sort((a, b) => a.name.localeCompare(b.name)); break;
            default: list.sort((a, b) => Number(b.featured) - Number(a.featured)); break;
        }
        return list;
    },

    renderCategories() {
        const select = document.getElementById('filter-category');
        if (!select) return;
        const countFor = id => this.allProducts.filter(p => p.categoryId === id).length;

        select.innerHTML =
            `<option value="0"${this.activeCategory === 0 ? ' selected' : ''}>All categories (${this.allProducts.length})</option>` +
            this.categories.map(category =>
                `<option value="${category.categoryId}"${category.categoryId === this.activeCategory ? ' selected' : ''}>` +
                `${escapeHtml(category.name)} (${countFor(category.categoryId)})</option>`
            ).join('');
        this.updateGenreVisibility();
    },

    productCard(product) {
        return `
            <article class="card">
                <p class="card-label">${product.featured ? 'Best seller' : ''}</p>
                <button type="button" class="card-image" data-action="detail" data-id="${product.productId}" aria-label="View ${escapeHtml(product.name)}">
                    <img src="${escapeHtml(this.imageSrc(product))}" alt="${escapeHtml(product.name)}" loading="lazy"
                         onerror="this.onerror=null;this.src='images/products/no-image.jpg'">
                </button>
                <div class="card-row">
                    <h3>${escapeHtml(product.name)}</h3>
                    <span class="card-price">${formatPrice(product.price)}</span>
                </div>
                <button type="button" class="add-link" data-action="add" data-id="${product.productId}" ${product.stock <= 0 ? 'disabled' : ''}>
                    ${product.stock <= 0 ? 'Out of stock' : 'Add to cart'}
                </button>
            </article>`;
    },

    // First batch only; Catalog.loadMore() appends the rest as the user scrolls
    render() {
        const list = this.visibleProducts();
        this.renderedCount = Math.min(this.batchSize, list.length);
        const grid = document.getElementById('product-grid');

        grid.innerHTML = list.length
            ? list.slice(0, this.renderedCount).map(p => this.productCard(p)).join('')
            : '<p class="grid-empty">No products found.</p>';
    },

    // Infinite scroll: append the next batch (called by an IntersectionObserver)
    loadMore() {
        const list = this.visibleProducts();
        if (this.renderedCount >= list.length) return;

        const next = list.slice(this.renderedCount, this.renderedCount + this.batchSize);
        document.getElementById('product-grid')
            .insertAdjacentHTML('beforeend', next.map(p => this.productCard(p)).join(''));
        this.renderedCount += next.length;

        // Page still shorter than the viewport? Keep loading instead of waiting
        // for a scroll event that may never change the sentinel's intersection.
        const sentinel = document.getElementById('infinite-sentinel');
        if (sentinel && this.renderedCount < list.length
            && sentinel.getBoundingClientRect().top < window.innerHeight + 400) {
            this.loadMore();
        }
    },

    async openDetail(productId) {
        let product = this.products.find(p => p.productId === productId);
        try {
            product = await apiRequest(`/products/${productId}`);
        } catch {
            // fall back to the copy already shown in the grid
        }
        if (!product) return;
        this.currentProduct = product;

        document.getElementById('modal-label').textContent = product.featured ? 'Best seller' : '';
        document.getElementById('modal-name').textContent = product.name;
        document.getElementById('modal-price').textContent = formatPrice(product.price);
        document.getElementById('modal-description').textContent = product.description || '';
        document.getElementById('modal-meta').textContent =
            [product.subCategory, product.stock > 0 ? `${product.stock} in stock` : 'Out of stock']
                .filter(Boolean).join(' · ');
        const img = document.getElementById('modal-img');
        img.src = this.imageSrc(product);
        img.alt = product.name;
        const addButton = document.getElementById('modal-add');
        addButton.disabled = product.stock <= 0;
        addButton.textContent = product.stock <= 0 ? 'Out of stock' : 'Add to cart';

        document.getElementById('product-modal').hidden = false;
    },

    closeDetail() {
        document.getElementById('product-modal').hidden = true;
        this.currentProduct = null;
    }
};
