import { useState } from 'react';
import { ArrowDown, ArrowUp, ImageIcon, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/common/PageHeader';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import MenuTabs from './MenuTabs';
import CategoryFormModal from './CategoryFormModal';
import useFetch from '../../hooks/useFetch';
import { categoryApi } from '../../api/menu.api';
import { imageUrl } from '../../utils/image';
import { getErrorMessage } from '../../utils/apiError';

export default function CategoriesPage() {
  const { data: categories, setData: setCategories, loading, error, reload } = useFetch(() => categoryApi.list(), []);
  const [formCategory, setFormCategory] = useState(undefined); // undefined closed, null add, object edit
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [reordering, setReordering] = useState(false);

  const upsert = (category) =>
    setCategories((list) => {
      const exists = list.some((c) => c._id === category._id);
      return exists ? list.map((c) => (c._id === category._id ? category : c)) : [...list, category];
    });

  const move = async (index, direction) => {
    const next = [...categories];
    const target = index + direction;
    [next[index], next[target]] = [next[target], next[index]];
    const previous = categories;
    setCategories(next); // optimistic
    setReordering(true);
    try {
      setCategories(await categoryApi.reorder(next.map((c) => c._id)));
    } catch (err) {
      setCategories(previous);
      toast.error(getErrorMessage(err));
    } finally {
      setReordering(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await categoryApi.remove(toDelete._id);
      setCategories((list) => list.filter((c) => c._id !== toDelete._id));
      toast.success('Category deleted');
      setToDelete(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  let body;
  if (loading && !categories) {
    body = <LoadingSkeleton rows={4} height={64} />;
  } else if (error) {
    body = <ErrorState error={error} onRetry={reload} />;
  } else if (!categories.length) {
    body = (
      <EmptyState
        icon={Tags}
        title="No categories yet"
        description="Group your menu into categories like Starters, Main Course and Desserts."
        action={
          <button type="button" className="btn btn-primary" onClick={() => setFormCategory(null)}>
            <Plus size={16} aria-hidden="true" /> Add Category
          </button>
        }
      />
    );
  } else {
    body = (
      <div className="table-responsive">
        <table className="table rm-table">
          <thead>
            <tr>
              <th scope="col" style={{ width: 64 }}><span className="visually-hidden">Order</span></th>
              <th scope="col">Category</th>
              <th scope="col">Products</th>
              <th scope="col">Status</th>
              <th scope="col" className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((category, index) => (
              <tr key={category._id}>
                <td>
                  <div className="rm-reorder">
                    <button
                      type="button"
                      onClick={() => move(index, -1)}
                      disabled={index === 0 || reordering}
                      aria-label={`Move ${category.name} up`}
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(index, 1)}
                      disabled={index === categories.length - 1 || reordering}
                      aria-label={`Move ${category.name} down`}
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>
                </td>
                <td>
                  <div className="d-flex align-items-center gap-3 min-w-0">
                    {category.imageUrl ? (
                      <img className="rm-thumb" src={imageUrl(category.imageUrl, { width: 96, height: 96 })} alt="" loading="lazy" />
                    ) : (
                      <span className="rm-thumb" aria-hidden="true"><ImageIcon size={18} /></span>
                    )}
                    <div className="min-w-0">
                      <div className="rm-cell-title">{category.name}</div>
                      {category.description && (
                        <div className="rm-text-muted rm-text-sm text-truncate" style={{ maxWidth: 360 }}>{category.description}</div>
                      )}
                    </div>
                  </div>
                </td>
                <td>{category.productCount}</td>
                <td>
                  <StatusBadge status={category.isActive ? 'active' : 'inactive'} label={category.isActive ? 'Visible' : 'Hidden'} />
                </td>
                <td>
                  <div className="d-flex justify-content-end gap-2">
                    <button type="button" className="btn btn-light btn-icon" onClick={() => setFormCategory(category)} aria-label={`Edit ${category.name}`}>
                      <Pencil size={16} />
                    </button>
                    <button type="button" className="btn btn-light btn-icon text-danger" onClick={() => setToDelete(category)} aria-label={`Delete ${category.name}`}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Menu Management"
        subtitle="Organise your digital menu. Customers see categories in this order."
        actions={
          categories?.length > 0 && (
            <button type="button" className="btn btn-primary" onClick={() => setFormCategory(null)}>
              <Plus size={16} aria-hidden="true" /> Add Category
            </button>
          )
        }
      />
      <MenuTabs />
      <div className="card rm-table-card">
        <div className={`card-body${categories?.length ? '' : ' p-4'}`}>{body}</div>
      </div>

      <CategoryFormModal
        show={formCategory !== undefined}
        category={formCategory || null}
        onClose={() => setFormCategory(undefined)}
        onSaved={upsert}
      />
      <ConfirmDialog
        show={Boolean(toDelete)}
        title="Delete category?"
        message={
          toDelete &&
          (toDelete.productCount > 0 ? (
            <>
              <strong>{toDelete.name}</strong> has {toDelete.productCount} product{toDelete.productCount === 1 ? '' : 's'}. Move or delete them first.
            </>
          ) : (
            <>
              <strong>{toDelete.name}</strong> will be permanently deleted.
            </>
          ))
        }
        confirmLabel={toDelete?.productCount > 0 ? 'Got it' : 'Delete category'}
        variant={toDelete?.productCount > 0 ? 'primary' : 'danger'}
        loading={deleting}
        onConfirm={toDelete?.productCount > 0 ? () => setToDelete(null) : handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
