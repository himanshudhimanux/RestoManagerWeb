import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ImageIcon, Pencil, Plus, Star, Tags, Trash2, UtensilsCrossed } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/common/PageHeader';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import FoodTypeBadge, { FOOD_TYPES } from '../../components/common/FoodTypeBadge';
import MenuTabs from './MenuTabs';
import useFetch from '../../hooks/useFetch';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { categoryApi, productApi } from '../../api/menu.api';
import { productDisplayPrice } from '../../utils/money';
import { imageUrl } from '../../utils/image';
import { getErrorMessage } from '../../utils/apiError';

const PAGE_SIZE = 20;

export default function ProductsPage() {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ categoryId: '', foodType: '', availability: '' });
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search.trim(), 350);

  const categoriesState = useFetch(() => categoryApi.list(), []);
  const { data, setData, loading, error, reload } = useFetch(
    () =>
      productApi.list({
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch || undefined,
        categoryId: filters.categoryId || undefined,
        foodType: filters.foodType || undefined,
        availability: filters.availability || undefined,
      }),
    [page, debouncedSearch, filters],
  );

  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toggling, setToggling] = useState(null);

  // Back to the first page whenever the filters change.
  useEffect(() => setPage(1), [debouncedSearch, filters]);

  const categories = categoriesState.data || [];
  const hasFilters = Boolean(debouncedSearch || filters.categoryId || filters.foodType || filters.availability);
  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));

  const replaceProduct = (product) =>
    setData((d) => ({ ...d, products: d.products.map((p) => (p._id === product._id ? product : p)) }));

  const toggleAvailability = async (product) => {
    setToggling(product._id);
    replaceProduct({ ...product, isAvailable: !product.isAvailable }); // optimistic
    try {
      replaceProduct(await productApi.update(product._id, { isAvailable: !product.isAvailable }));
      toast.success(`${product.name} marked ${product.isAvailable ? 'unavailable' : 'available'}`);
    } catch (err) {
      replaceProduct(product);
      toast.error(getErrorMessage(err));
    } finally {
      setToggling(null);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await productApi.remove(toDelete._id);
      toast.success('Product deleted');
      setToDelete(null);
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const addButton = (
    <Link to="/admin/menu/products/new" className="btn btn-primary">
      <Plus size={16} aria-hidden="true" /> Add Product
    </Link>
  );

  let body;
  if ((loading && !data) || (categoriesState.loading && !categoriesState.data)) {
    body = <div className="p-3"><LoadingSkeleton rows={5} height={56} /></div>;
  } else if (error || categoriesState.error) {
    body = <ErrorState error={error || categoriesState.error} onRetry={() => { reload(); categoriesState.reload(); }} />;
  } else if (!categories.length) {
    body = (
      <EmptyState
        icon={Tags}
        title="Create a category first"
        description="Products belong to a category, such as Starters or Main Course."
        action={<Link to="/admin/menu/categories" className="btn btn-primary">Go to Categories</Link>}
      />
    );
  } else if (!data.products.length) {
    body = hasFilters ? (
      <EmptyState icon={UtensilsCrossed} title="No products match your filters" description="Try a different search or filter." />
    ) : (
      <EmptyState
        icon={UtensilsCrossed}
        title="No products added yet."
        description="Add your first food item to start building your digital menu."
        action={addButton}
      />
    );
  } else {
    body = (
      <>
        <div className="table-responsive">
          <table className="table rm-table">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Category</th>
                <th scope="col">Type</th>
                <th scope="col">Price</th>
                <th scope="col">Available</th>
                <th scope="col" className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.products.map((product) => (
                <tr key={product._id}>
                  <td>
                    <div className="d-flex align-items-center gap-3">
                      {product.imageUrl ? (
                        <img className="rm-thumb" src={imageUrl(product.imageUrl, { width: 96, height: 96 })} alt="" loading="lazy" />
                      ) : (
                        <span className="rm-thumb" aria-hidden="true"><ImageIcon size={18} /></span>
                      )}
                      <div className="min-w-0">
                        <div className="rm-cell-title d-flex align-items-center gap-1">
                          <Link to={`/admin/menu/products/${product._id}/edit`} className="text-reset">{product.name}</Link>
                          {product.isFeatured && (
                            <Star size={14} fill="var(--rm-warning)" color="var(--rm-warning)" aria-label="Featured" />
                          )}
                        </div>
                        {(product.variants.length > 0 || product.addOns.length > 0) && (
                          <div className="rm-text-muted rm-text-sm">
                            {[
                              product.variants.length && `${product.variants.length} variants`,
                              product.addOns.length && `${product.addOns.length} add-ons`,
                            ].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>{product.category?.name || <span className="rm-text-muted">—</span>}</td>
                  <td><FoodTypeBadge type={product.foodType} showLabel /></td>
                  <td className="text-nowrap">{productDisplayPrice(product)}</td>
                  <td>
                    <div className="form-check form-switch rm-switch mb-0">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        role="switch"
                        checked={product.isAvailable}
                        disabled={toggling === product._id}
                        onChange={() => toggleAvailability(product)}
                        aria-label={`${product.name} available`}
                      />
                    </div>
                  </td>
                  <td>
                    <div className="d-flex justify-content-end gap-2">
                      <Link to={`/admin/menu/products/${product._id}/edit`} className="btn btn-light btn-icon" aria-label={`Edit ${product.name}`}>
                        <Pencil size={16} />
                      </Link>
                      <button type="button" className="btn btn-light btn-icon text-danger" onClick={() => setToDelete(product)} aria-label={`Delete ${product.name}`}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-3 pb-3">
          <Pagination meta={data.meta} onChange={setPage} />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Menu Management"
        subtitle="Add dishes, set prices and control what customers can order."
        actions={categories.length > 0 && addButton}
      />
      <MenuTabs />

      {categories.length > 0 && (
        <div className="rm-toolbar">
          <SearchInput value={search} onChange={setSearch} placeholder="Search products" label="Search products" />
          <select className="form-select" value={filters.categoryId} onChange={setFilter('categoryId')} aria-label="Filter by category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
          <select className="form-select" value={filters.foodType} onChange={setFilter('foodType')} aria-label="Filter by food type">
            <option value="">All types</option>
            {FOOD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <select className="form-select" value={filters.availability} onChange={setFilter('availability')} aria-label="Filter by availability">
            <option value="">Any availability</option>
            <option value="available">Available</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
      )}

      <div className="card rm-table-card">
        <div className="card-body">{body}</div>
      </div>

      <ConfirmDialog
        show={Boolean(toDelete)}
        title="Delete product?"
        message={toDelete && <><strong>{toDelete.name}</strong> will be removed from your menu. Past orders are not affected.</>}
        confirmLabel="Delete product"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
