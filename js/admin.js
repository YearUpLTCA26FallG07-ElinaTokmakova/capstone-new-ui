const Admin = {
    editingProductId: null,
    editingCategoryId: null,

    productField(name) {
        return document.getElementById(`admin-product-${name}`);
    },

    categoryField(name) {
        return document.getElementById(`admin-category-${name}`);
    },

    async load() {
        if (!Auth.isAdmin()) return;
        await Catalog.load();
        this.renderProductFormMode();
        this.renderCategoryFormMode();
        this.renderProducts();
        this.renderCategories();
    },

    fillCategorySelect(selectedId) {
        const select = this.productField('category');
        select.innerHTML = Catalog.categories.map(c =>
            `<option value="${c.categoryId}"${c.categoryId === Number(selectedId) ? ' selected' : ''}>${escapeHtml(c.name)}</option>`
        ).join('');
    },

    renderProducts() {
        const container = document.getElementById('admin-products');
        const products = Catalog.allProducts.length ? Catalog.allProducts : Catalog.products;
        const categoryName = id => {
            const c = Catalog.categories.find(c => c.categoryId === id);
            return c ? c.name : `#${id}`;
        };

        if (!products.length) {
            container.innerHTML = '<p class="grid-empty">No products yet. Add one above.</p>';
            return;
        }

        container.innerHTML = products.map(p => `
            <div class="admin-row">
                <div class="admin-thumb">
                    <img src="${escapeHtml(Catalog.imageSrc(p))}" alt="${escapeHtml(p.name)}"
                         onerror="this.onerror=null;this.src='images/products/no-image.jpg'">
                </div>
                <div class="admin-row-info">
                    <p class="cart-item-name">${escapeHtml(p.name)}${p.featured ? ' · Best seller' : ''}</p>
                    <p class="cart-item-meta">${escapeHtml(categoryName(p.categoryId))} · ${escapeHtml(p.subCategory || '')} · ${formatPrice(p.price)} · ${p.stock} in stock</p>
                </div>
                <button type="button" class="btn-text" data-admin-edit-product="${p.productId}">Edit</button>
                <button type="button" class="btn-danger-small" data-admin-delete-product="${p.productId}">Delete</button>
            </div>`).join('');
    },

    renderCategories() {
        const container = document.getElementById('admin-categories');
        this.fillCategorySelect(this.productField('category').value || undefined);

        if (!Catalog.categories.length) {
            container.innerHTML = '<p class="grid-empty">No categories yet. Add one above.</p>';
            return;
        }

        container.innerHTML = Catalog.categories.map(c => `
            <div class="admin-row">
                <div class="admin-row-info">
                    <p class="cart-item-name">${escapeHtml(c.name)}</p>
                    <p class="cart-item-meta">${escapeHtml(c.description || '')}</p>
                </div>
                <button type="button" class="btn-text" data-admin-edit-category="${c.categoryId}">Edit</button>
                <button type="button" class="btn-danger-small" data-admin-delete-category="${c.categoryId}">Delete</button>
            </div>`).join('');
    },

    renderProductFormMode() {
        const editing = this.editingProductId !== null;
        document.getElementById('admin-product-title').textContent = editing ? 'Edit product' : 'Add product';
        document.getElementById('admin-product-submit').textContent = editing ? 'Save product' : 'Add product';
        document.getElementById('admin-product-cancel').hidden = !editing;
        if (!this.productField('category').options.length) this.fillCategorySelect();
    },

    renderCategoryFormMode() {
        const editing = this.editingCategoryId !== null;
        document.getElementById('admin-category-title').textContent = editing ? 'Edit category' : 'Add category';
        document.getElementById('admin-category-submit').textContent = editing ? 'Save category' : 'Add category';
        document.getElementById('admin-category-cancel').hidden = !editing;
    },

    resetProductForm() {
        this.editingProductId = null;
        document.getElementById('admin-product-form').reset();
        this.fillCategorySelect();
        this.renderProductFormMode();
    },

    resetCategoryForm() {
        this.editingCategoryId = null;
        document.getElementById('admin-category-form').reset();
        this.renderCategoryFormMode();
    },

    editProduct(productId) {
        const p = Catalog.allProducts.find(p => p.productId === productId)
            || Catalog.products.find(p => p.productId === productId);
        if (!p) return;
        this.editingProductId = productId;
        this.fillCategorySelect(p.categoryId);
        this.productField('name').value = p.name || '';
        this.productField('price').value = p.price ?? '';
        this.productField('subCategory').value = p.subCategory || '';
        this.productField('stock').value = p.stock ?? 0;
        this.productField('imageUrl').value = p.imageUrl || '';
        this.productField('description').value = p.description || '';
        this.productField('featured').checked = !!p.featured;
        this.renderProductFormMode();
        this.productField('name').focus();
    },

    editCategory(categoryId) {
        const c = Catalog.categories.find(c => c.categoryId === categoryId);
        if (!c) return;
        this.editingCategoryId = categoryId;
        this.categoryField('name').value = c.name || '';
        this.categoryField('description').value = c.description || '';
        this.renderCategoryFormMode();
        this.categoryField('name').focus();
    },

    async saveProduct() {
        const body = {
            name: this.productField('name').value.trim(),
            price: Number(this.productField('price').value),
            categoryId: Number(this.productField('category').value),
            subCategory: this.productField('subCategory').value.trim(),
            stock: Number(this.productField('stock').value || 0),
            imageUrl: this.productField('imageUrl').value.trim(),
            description: this.productField('description').value.trim(),
            featured: this.productField('featured').checked
        };
        try {
            if (this.editingProductId !== null) {
                await apiRequest(`/products/${this.editingProductId}`, { method: 'PUT', body });
                showMessage('Product updated.', true);
            } else {
                await apiRequest('/products', { method: 'POST', body });
                showMessage('Product added.', true);
            }
            this.resetProductForm();
            await this.load();
        } catch (err) {
            showError(err, 'Save product failed.');
        }
    },

    async saveCategory() {
        const body = {
            name: this.categoryField('name').value.trim(),
            description: this.categoryField('description').value.trim()
        };
        try {
            if (this.editingCategoryId !== null) {
                await apiRequest(`/categories/${this.editingCategoryId}`, { method: 'PUT', body });
                showMessage('Category updated.', true);
            } else {
                await apiRequest('/categories', { method: 'POST', body });
                showMessage('Category added.', true);
            }
            this.resetCategoryForm();
            await this.load();
        } catch (err) {
            showError(err, 'Save category failed.');
        }
    },

    async deleteProduct(productId) {
        if (!window.confirm('Delete this product?')) return;
        try {
            await apiRequest(`/products/${productId}`, { method: 'DELETE' });
            if (this.editingProductId === productId) this.resetProductForm();
            showMessage('Product deleted.', true);
            await this.load();
        } catch (err) {
            showError(err, 'Delete product failed.');
        }
    },

    async deleteCategory(categoryId) {
        if (!window.confirm('Delete this category? Products in it may be affected.')) return;
        try {
            await apiRequest(`/categories/${categoryId}`, { method: 'DELETE' });
            if (this.editingCategoryId === categoryId) this.resetCategoryForm();
            showMessage('Category deleted.', true);
            await this.load();
        } catch (err) {
            showError(err, 'Delete category failed.');
        }
    },

    init() {
        document.getElementById('admin-product-form').addEventListener('submit', event => {
            event.preventDefault();
            this.saveProduct();
        });
        document.getElementById('admin-product-cancel')
            .addEventListener('click', () => this.resetProductForm());
        document.getElementById('admin-category-form').addEventListener('submit', event => {
            event.preventDefault();
            this.saveCategory();
        });
        document.getElementById('admin-category-cancel')
            .addEventListener('click', () => this.resetCategoryForm());

        document.getElementById('admin-products').addEventListener('click', event => {
            const edit = event.target.closest('[data-admin-edit-product]');
            const del = event.target.closest('[data-admin-delete-product]');
            if (edit) this.editProduct(Number(edit.dataset.adminEditProduct));
            if (del) this.deleteProduct(Number(del.dataset.adminDeleteProduct));
        });
        document.getElementById('admin-categories').addEventListener('click', event => {
            const edit = event.target.closest('[data-admin-edit-category]');
            const del = event.target.closest('[data-admin-delete-category]');
            if (edit) this.editCategory(Number(edit.dataset.adminEditCategory));
            if (del) this.deleteCategory(Number(del.dataset.adminDeleteCategory));
        });
    }
};
