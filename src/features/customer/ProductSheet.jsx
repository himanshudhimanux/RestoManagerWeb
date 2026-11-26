import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import BottomSheet from './components/BottomSheet';
import FoodTypeBadge from '../../components/common/FoodTypeBadge';
import QuantitySelector from '../../components/common/QuantitySelector';
import { useCustomer } from './CustomerContext';
import { formatINR } from '../../utils/money';
import { imageUrl } from '../../utils/image';

/** Product details with variant / add-on choice, quantity and note (DESIGN.md §12). */
export default function ProductSheet({ product, onClose }) {
  const { addToCart } = useCustomer();
  const [variantId, setVariantId] = useState(null);
  const [addOnIds, setAddOnIds] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState('');

  useEffect(() => {
    if (!product) return;
    setVariantId(product.variants[0]?._id || null);
    setAddOnIds([]);
    setQuantity(1);
    setInstructions('');
  }, [product]);

  if (!product) return null;

  const variant = product.variants.find((v) => v._id === variantId) || null;
  const addOns = product.addOns.filter((a) => addOnIds.includes(a._id));
  const unitPrice = (variant ? variant.price : product.basePrice) + addOns.reduce((s, a) => s + a.price, 0);

  const toggleAddOn = (id) => setAddOnIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const handleAdd = () => {
    addToCart({
      productId: product._id,
      name: product.name,
      foodType: product.foodType,
      imageUrl: product.imageUrl,
      variant: variant && { _id: variant._id, name: variant.name, price: variant.price },
      addOns: addOns.map((a) => ({ _id: a._id, name: a.name, price: a.price })),
      unitPrice,
      quantity,
      instructions: instructions.trim(),
    });
    toast.success(`${product.name} added to cart`, { id: 'cart-add' });
    onClose();
  };

  return (
    <BottomSheet
      show={Boolean(product)}
      onClose={onClose}
      title={product.name}
      footer={
        <div className="d-flex gap-3 align-items-center">
          <QuantitySelector value={quantity} onChange={setQuantity} min={1} label={`${product.name} quantity`} />
          <button type="button" className="btn btn-primary btn-lg flex-grow-1" onClick={handleAdd}>
            Add to Cart · {formatINR(unitPrice * quantity)}
          </button>
        </div>
      }
    >
      {product.imageUrl && (
        <img className="rm-sheet-image" src={imageUrl(product.imageUrl, { width: 720, height: 540 })} alt={product.name} />
      )}
      <div className="p-3 p-sm-4">
        <div className="d-flex align-items-start gap-2 mb-1">
          <span className="mt-1"><FoodTypeBadge type={product.foodType} /></span>
          <h3 className="rm-section-title mb-0">{product.name}</h3>
        </div>
        <div className="fw-semibold mb-2">{formatINR(variant ? variant.price : product.basePrice)}</div>
        {product.description && <p className="rm-text-muted mb-0">{product.description}</p>}

        {product.variants.length > 0 && (
          <fieldset className="rm-choice-group">
            <legend>Choose one <span className="rm-badge rm-badge-neutral ms-1">Required</span></legend>
            {product.variants.map((v) => (
              <label key={v._id} className="rm-choice">
                <input type="radio" name="variant" checked={variantId === v._id} onChange={() => setVariantId(v._id)} />
                <span className="flex-grow-1">{v.name}</span>
                <span>{formatINR(v.price)}</span>
              </label>
            ))}
          </fieldset>
        )}

        {product.addOns.length > 0 && (
          <fieldset className="rm-choice-group">
            <legend>Add-ons <span className="rm-text-muted rm-text-sm fw-normal">(optional)</span></legend>
            {product.addOns.map((a) => (
              <label key={a._id} className="rm-choice">
                <input type="checkbox" checked={addOnIds.includes(a._id)} onChange={() => toggleAddOn(a._id)} />
                <span className="flex-grow-1">{a.name}</span>
                <span>+{formatINR(a.price)}</span>
              </label>
            ))}
          </fieldset>
        )}

        <div className="mt-4">
          <label className="form-label" htmlFor="item-note">Special instructions <span className="rm-text-muted fw-normal">(optional)</span></label>
          <textarea
            id="item-note"
            className="form-control"
            rows={2}
            maxLength={200}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="e.g. Less spicy, no onion"
          />
        </div>
      </div>
    </BottomSheet>
  );
}
