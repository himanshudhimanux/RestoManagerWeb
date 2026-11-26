import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/common/PageHeader';
import FormInput from '../../components/common/FormInput';
import SwitchInput from '../../components/common/SwitchInput';
import LoadingButton from '../../components/common/LoadingButton';
import ImageUploader from '../../components/common/ImageUploader';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import FoodTypeBadge, { FOOD_TYPES } from '../../components/common/FoodTypeBadge';
import useFetch from '../../hooks/useFetch';
import { categoryApi, productApi } from '../../api/menu.api';
import { restaurantApi } from '../../api/restaurant.api';
import { GST_RATES } from '../settings/SectionSettings';
import { paiseToRupees, rupeesToPaise } from '../../utils/money';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';

let rowKey = 0;
const newKey = () => `row-${(rowKey += 1)}`;

function toForm(product, defaultGstRate) {
  return {
    categoryId: product?.categoryId || '',
    name: product?.name || '',
    description: product?.description || '',
    foodType: product?.foodType || 'veg',
    basePrice: product ? paiseToRupees(product.basePrice) : '',
    gstRate: String(product?.gstRate ?? defaultGstRate ?? 5),
    preparationTimeMinutes: product?.preparationTimeMinutes != null ? String(product.preparationTimeMinutes) : '',
    isAvailable: product?.isAvailable ?? true,
    isFeatured: product?.isFeatured ?? false,
    variants: (product?.variants || []).map((v) => ({ key: newKey(), _id: v._id, name: v.name, price: paiseToRupees(v.price) })),
    addOns: (product?.addOns || []).map((a) => ({
      key: newKey(),
      _id: a._id,
      name: a.name,
      price: paiseToRupees(a.price),
      isAvailable: a.isAvailable,
    })),
  };
}

function validateOptions(list, label, errors, field) {
  const seen = new Set();
  list.forEach((item, i) => {
    const name = item.name.trim();
    if (!name) errors[`${field}.${i}.name`] = `${label} name is required`;
    else if (name.length > 40) errors[`${field}.${i}.name`] = 'Max 40 characters';
    else if (seen.has(name.toLowerCase())) errors[`${field}.${i}.name`] = `Duplicate ${label.toLowerCase()}`;
    seen.add(name.toLowerCase());
    if (rupeesToPaise(item.price) === null) errors[`${field}.${i}.price`] = 'Enter a valid price';
  });
}

function validate(v) {
  const errors = {};
  const name = v.name.trim();
  if (name.length < 2) errors.name = 'Product name must be at least 2 characters';
  else if (name.length > 100) errors.name = 'Product name must be at most 100 characters';
  if (!v.categoryId) errors.categoryId = 'Choose a category';
  if (v.description.trim().length > 500) errors.description = 'Description must be at most 500 characters';
  if (rupeesToPaise(v.basePrice) === null) errors.basePrice = 'Enter a valid price, e.g. 240 or 240.50';
  if (v.variants.length === 1) errors.variants = 'Add at least two variants, or none';
  validateOptions(v.variants, 'Variant', errors, 'variants');
  validateOptions(v.addOns, 'Add-on', errors, 'addOns');
  if (v.preparationTimeMinutes !== '') {
    const prep = Number(v.preparationTimeMinutes);
    if (!Number.isInteger(prep) || prep < 0 || prep > 240) errors.preparationTimeMinutes = 'Enter 0–240 minutes';
  }
  return errors;
}

function toPayload(v) {
  return {
    categoryId: v.categoryId,
    name: v.name.trim(),
    description: v.description.trim(),
    foodType: v.foodType,
    basePrice: rupeesToPaise(v.basePrice),
    gstRate: Number(v.gstRate),
    preparationTimeMinutes: v.preparationTimeMinutes === '' ? null : Number(v.preparationTimeMinutes),
    isAvailable: v.isAvailable,
    isFeatured: v.isFeatured,
    variants: v.variants.map(({ _id, name, price }) => ({ ...(_id && { _id }), name: name.trim(), price: rupeesToPaise(price) })),
    addOns: v.addOns.map(({ _id, name, price, isAvailable }) => ({
      ...(_id && { _id }),
      name: name.trim(),
      price: rupeesToPaise(price),
      isAvailable,
    })),
  };
}

/** Editable list of name + price rows (variants / add-ons). */
function OptionRows({ field, label, rows, errors, onChange, withAvailability = false }) {
  const update = (key, patch) => onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const remove = (key) => onChange(rows.filter((r) => r.key !== key));

  return (
    <div className="d-flex flex-column gap-2">
      {rows.map((row, i) => (
        <div key={row.key} className={`rm-option-row${withAvailability ? ' with-toggle' : ''}`}>
          <div>
            <input
              className={`form-control${errors[`${field}.${i}.name`] ? ' is-invalid' : ''}`}
              value={row.name}
              onChange={(e) => update(row.key, { name: e.target.value })}
              placeholder={`${label} name`}
              aria-label={`${label} ${i + 1} name`}
              maxLength={40}
            />
            {errors[`${field}.${i}.name`] && <div className="invalid-feedback d-block">{errors[`${field}.${i}.name`]}</div>}
          </div>
          <div>
            <div className="input-group">
              <span className="input-group-text">₹</span>
              <input
                className={`form-control${errors[`${field}.${i}.price`] ? ' is-invalid' : ''}`}
                value={row.price}
                onChange={(e) => update(row.key, { price: e.target.value })}
                inputMode="decimal"
                placeholder="0"
                aria-label={`${label} ${i + 1} price`}
              />
            </div>
            {errors[`${field}.${i}.price`] && <div className="invalid-feedback d-block">{errors[`${field}.${i}.price`]}</div>}
          </div>
          {withAvailability && (
            <div className="form-check form-switch rm-switch rm-option-toggle mb-0 mt-2" title="Available">
              <input
                className="form-check-input"
                type="checkbox"
                role="switch"
                checked={row.isAvailable}
                onChange={(e) => update(row.key, { isAvailable: e.target.checked })}
                aria-label={`${label} ${i + 1} available`}
              />
            </div>
          )}
          <button type="button" className="btn btn-light btn-icon text-danger" onClick={() => remove(row.key)} aria-label={`Remove ${label.toLowerCase()} ${i + 1}`}>
            <Trash2 size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

export default function ProductFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const formKey = id || 'new';
  const navigate = useNavigate();
  // Which route (product id or "new") the form was last filled for. After
  // creating a product the route changes to /:id/edit on the same component.
  const initialisedFor = useRef(null);

  const { data, loading, error, reload } = useFetch(
    () =>
      Promise.all([
        categoryApi.list(),
        restaurantApi.getCurrent(),
        isEdit ? productApi.get(id) : Promise.resolve(null),
      ]).then(([categories, current, product]) => ({ categories, settings: current.settings, product, forKey: formKey })),
    [id],
  );

  const [values, setValues] = useState(null);
  const [product, setProduct] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data || data.forKey !== formKey || initialisedFor.current === formKey) return;
    initialisedFor.current = formKey;
    setSaving(false);
    setErrors({});
    setProduct(data.product);
    const form = toForm(data.product, data.settings.tax.defaultGstRate);
    if (!data.product && data.categories.length === 1) form.categoryId = data.categories[0]._id;
    setValues(form);
  }, [data, formKey]);

  if (loading && !values) return <LoadingSkeleton rows={8} height={56} />;
  if (error) return <div className="card"><div className="card-body"><ErrorState error={error} onRetry={reload} /></div></div>;
  if (!values) return null;

  const set = (patch) => setValues((v) => ({ ...v, ...patch }));
  const handleChange = (e) => {
    set({ [e.target.name]: e.target.value });
    if (errors[e.target.name]) setErrors((errs) => ({ ...errs, [e.target.name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const validation = validate(values);
    setErrors(validation);
    if (Object.keys(validation).length) {
      toast.error('Please fix the highlighted fields');
      return;
    }

    setSaving(true);
    try {
      if (isEdit) {
        await productApi.update(id, toPayload(values));
        toast.success('Product saved');
        navigate('/admin/menu/products');
      } else {
        const created = await productApi.create(toPayload(values));
        toast.success('Product added. You can add a photo now.');
        navigate(`/admin/menu/products/${created._id}/edit`, { replace: true });
      }
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
      setSaving(false);
    }
  };

  const { categories, settings } = data;
  const hasVariants = values.variants.length > 0;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Link to="/admin/menu/products" className="d-inline-flex align-items-center gap-1 rm-text-muted mb-2">
        <ArrowLeft size={15} aria-hidden="true" /> Back to products
      </Link>
      <PageHeader title={isEdit ? `Edit ${product?.name || 'product'}` : 'Add product'} />

      <div className="row g-4">
        <div className="col-12 col-xl-8">
          <section className="card rm-form-section">
            <div className="card-body">
              <h2 className="rm-card-title mb-3">Basic details</h2>
              <div className="row g-3">
                <div className="col-12 col-md-7">
                  <FormInput label="Product name" name="name" value={values.name} onChange={handleChange} error={errors.name} maxLength={100} placeholder="e.g. Paneer Tikka" className="" required />
                </div>
                <div className="col-12 col-md-5">
                  <FormInput as="select" label="Category" name="categoryId" value={values.categoryId} onChange={handleChange} error={errors.categoryId} className="" required>
                    <option value="">Choose a category</option>
                    {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </FormInput>
                </div>
                <div className="col-12">
                  <FormInput
                    as="textarea"
                    label="Description"
                    name="description"
                    value={values.description}
                    onChange={handleChange}
                    error={errors.description}
                    maxLength={500}
                    hint={`${values.description.length}/500 · A short, appetising description helps customers decide.`}
                    className=""
                  />
                </div>
                <div className="col-12">
                  <fieldset>
                    <legend className="form-label">Food type</legend>
                    <div className="rm-food-choice">
                      {FOOD_TYPES.map((type) => (
                        <div key={type.value}>
                          <input
                            type="radio"
                            className="visually-hidden"
                            id={`food-${type.value}`}
                            name="foodType"
                            value={type.value}
                            checked={values.foodType === type.value}
                            onChange={handleChange}
                          />
                          <label htmlFor={`food-${type.value}`}>
                            <FoodTypeBadge type={type.value} /> {type.label}
                          </label>
                        </div>
                      ))}
                    </div>
                  </fieldset>
                </div>
              </div>
            </div>
          </section>

          <section className="card rm-form-section">
            <div className="card-body">
              <h2 className="rm-card-title mb-3">Pricing</h2>
              <div className="row g-3">
                <div className="col-12 col-sm-6 col-md-4">
                  <FormInput
                    label="Base price"
                    name="basePrice"
                    prefix="₹"
                    inputMode="decimal"
                    value={values.basePrice}
                    onChange={handleChange}
                    error={errors.basePrice}
                    placeholder="0"
                    hint={hasVariants ? 'Not used when variants are set.' : null}
                    className=""
                    required
                  />
                </div>
                <div className="col-12 col-sm-6 col-md-4">
                  <FormInput
                    as="select"
                    label="GST rate"
                    name="gstRate"
                    value={values.gstRate}
                    onChange={handleChange}
                    error={errors.gstRate}
                    hint={`Restaurant default: ${settings.tax.defaultGstRate}%`}
                    className=""
                  >
                    {GST_RATES.map((rate) => <option key={rate} value={rate}>{rate}%</option>)}
                  </FormInput>
                </div>
              </div>
            </div>
          </section>

          <section className="card rm-form-section">
            <div className="card-body">
              <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
                <div>
                  <h2 className="rm-card-title mb-1">Variants</h2>
                  <p className="rm-text-muted rm-text-sm mb-0">
                    e.g. Half / Full. Customers choose one, and its price replaces the base price.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-light btn-sm"
                  onClick={() => set({ variants: [...values.variants, { key: newKey(), name: '', price: '' }] })}
                  disabled={values.variants.length >= 10}
                >
                  <Plus size={15} aria-hidden="true" /> Add variant
                </button>
              </div>
              {errors.variants && <div className="text-danger rm-text-sm mb-2" role="alert">{errors.variants}</div>}
              {hasVariants ? (
                <OptionRows field="variants" label="Variant" rows={values.variants} errors={errors} onChange={(variants) => set({ variants })} />
              ) : (
                <p className="rm-text-muted mb-0">No variants. The base price is used.</p>
              )}
            </div>
          </section>

          <section className="card rm-form-section">
            <div className="card-body">
              <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
                <div>
                  <h2 className="rm-card-title mb-1">Add-ons</h2>
                  <p className="rm-text-muted rm-text-sm mb-0">Optional extras such as extra cheese. Their price is added to the item.</p>
                </div>
                <button
                  type="button"
                  className="btn btn-light btn-sm"
                  onClick={() => set({ addOns: [...values.addOns, { key: newKey(), name: '', price: '', isAvailable: true }] })}
                  disabled={values.addOns.length >= 20}
                >
                  <Plus size={15} aria-hidden="true" /> Add add-on
                </button>
              </div>
              {errors.addOns && <div className="text-danger rm-text-sm mb-2" role="alert">{errors.addOns}</div>}
              {values.addOns.length ? (
                <>
                  <OptionRows field="addOns" label="Add-on" rows={values.addOns} errors={errors} onChange={(addOns) => set({ addOns })} withAvailability />
                  <p className="rm-text-muted rm-text-sm mt-2 mb-0">Use the switch to temporarily hide an add-on.</p>
                </>
              ) : (
                <p className="rm-text-muted mb-0">No add-ons.</p>
              )}
            </div>
          </section>
        </div>

        <div className="col-12 col-xl-4">
          <section className="card rm-form-section">
            <div className="card-body">
              <ImageUploader
                label="Food photo"
                value={product?.imageUrl}
                aspect="4 / 3"
                disabled={!product}
                disabledMessage="Save the product first to add a photo"
                hint="A clear, well-lit photo. JPG, PNG or WebP up to 2 MB."
                onUpload={async (file) => setProduct(await productApi.uploadImage(product._id, file))}
                onRemove={async () => setProduct(await productApi.removeImage(product._id))}
              />
            </div>
          </section>

          <section className="card rm-form-section">
            <div className="card-body">
              <h2 className="rm-card-title mb-3">Availability</h2>
              <SwitchInput
                label="Available to order"
                description="Turn off when the item runs out."
                checked={values.isAvailable}
                onChange={(isAvailable) => set({ isAvailable })}
              />
              <SwitchInput
                label="Featured"
                description="Highlighted at the top of the menu."
                checked={values.isFeatured}
                onChange={(isFeatured) => set({ isFeatured })}
              />
              <FormInput
                label="Preparation time (minutes)"
                name="preparationTimeMinutes"
                type="number"
                inputMode="numeric"
                min="0"
                max="240"
                value={values.preparationTimeMinutes}
                onChange={handleChange}
                error={errors.preparationTimeMinutes}
                hint="Optional. Helps the kitchen spot delayed orders."
                className="mb-0"
              />
            </div>
          </section>
        </div>
      </div>

      <div className="rm-sticky-actions">
        <Link to="/admin/menu/products" className="btn btn-light">Cancel</Link>
        <LoadingButton type="submit" loading={saving} loadingText="Saving...">
          {isEdit ? 'Save changes' : 'Add product'}
        </LoadingButton>
      </div>
    </form>
  );
}
