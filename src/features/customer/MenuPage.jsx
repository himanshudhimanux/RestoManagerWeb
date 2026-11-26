import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { SearchX, UtensilsCrossed, X } from 'lucide-react';
import CustomerHeader from './components/CustomerHeader';
import CartBar from './components/CartBar';
import ProductSheet from './ProductSheet';
import { useCustomer, lineKey } from './CustomerContext';
import FoodTypeBadge from '../../components/common/FoodTypeBadge';
import QuantitySelector from '../../components/common/QuantitySelector';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import useFetch from '../../hooks/useFetch';
import { customerApi } from '../../api/customer.api';
import { formatINR } from '../../utils/money';
import { imageUrl } from '../../utils/image';

const RECOMMENDED_ID = 'recommended';
const isCustomisable = (p) => p.variants.length > 0 || p.addOns.length > 0;

function priceLabel(product) {
  if (product.variants.length) return formatINR(Math.min(...product.variants.map((v) => v.price)));
  return formatINR(product.basePrice);
}

function ProductCard({ product, onOpen }) {
  const { cart, addToCart, setQuantity } = useCustomer();
  const customisable = isCustomisable(product);
  const simpleKey = lineKey({ productId: product._id, variant: null, addOns: [], instructions: '' });
  const simpleLine = !customisable ? cart.find((l) => l.key === simpleKey) : null;
  const inCartCount = cart.filter((l) => l.productId === product._id).reduce((n, l) => n + l.quantity, 0);

  const quickAdd = () => {
    if (customisable) {
      onOpen(product);
      return;
    }
    addToCart({
      productId: product._id,
      name: product.name,
      foodType: product.foodType,
      imageUrl: product.imageUrl,
      variant: null,
      addOns: [],
      unitPrice: product.basePrice,
      quantity: 1,
      instructions: '',
    });
    toast.success(`${product.name} added`, { id: 'cart-add' });
  };

  let action;
  if (!product.isAvailable) action = <span className="rm-sold-out">Sold out</span>;
  else if (simpleLine) action = <QuantitySelector value={simpleLine.quantity} onChange={(q) => setQuantity(simpleKey, q)} size="sm" label={`${product.name} quantity`} />;
  else action = <button type="button" className="rm-add-btn" onClick={quickAdd} aria-label={`Add ${product.name}`}>ADD</button>;

  return (
    <article className={`rm-food-card${product.isAvailable ? '' : ' is-unavailable'}`}>
      <button type="button" className="rm-food-card-main" onClick={() => product.isAvailable && onOpen(product)} disabled={!product.isAvailable}>
        <FoodTypeBadge type={product.foodType} />
        <h3 className="rm-food-name">{product.name}</h3>
        <div className="rm-food-price">
          {product.variants.length > 0 && <span className="rm-text-muted fw-normal">from </span>}
          {priceLabel(product)}
        </div>
        {product.description && <p className="rm-food-desc">{product.description}</p>}
        {customisable && product.isAvailable && (
          <span className="rm-text-sm rm-text-muted">
            Customisable{inCartCount > 0 ? ` · ${inCartCount} in cart` : ''}
          </span>
        )}
      </button>
      <div className={`rm-food-media${product.imageUrl ? '' : ' no-image'}`}>
        {product.imageUrl && (
          <img src={imageUrl(product.imageUrl, { width: 240, height: 240 })} alt="" loading="lazy" width="120" height="120" />
        )}
        <div className="rm-food-action">{action}</div>
      </div>
    </article>
  );
}

export default function MenuPage() {
  const { session } = useCustomer();
  const { data, loading, error, reload } = useFetch(() => customerApi.menu(), []);
  const [selected, setSelected] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState(null);
  const sectionRefs = useRef({});
  const tabsRef = useRef(null);

  const sections = useMemo(() => {
    if (!data) return [];
    const featured = data.categories.flatMap((c) => c.products).filter((p) => p.isFeatured && p.isAvailable);
    const list = featured.length ? [{ _id: RECOMMENDED_ID, name: 'Recommended', products: featured }] : [];
    return [...list, ...data.categories];
  }, [data]);

  const searchResults = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term || !data) return null;
    return data.categories
      .flatMap((c) => c.products)
      .filter((p) => p.name.toLowerCase().includes(term) || (p.description || '').toLowerCase().includes(term));
  }, [query, data]);

  // Highlight the category tab of the section in view.
  useEffect(() => {
    if (!sections.length || searchResults) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.dataset.section);
      },
      { rootMargin: '-120px 0px -60% 0px' },
    );
    Object.values(sectionRefs.current).forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [sections, searchResults]);

  // Keep the active tab scrolled into view.
  useEffect(() => {
    tabsRef.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [activeId]);

  const jumpTo = (id) => {
    setActiveId(id);
    sectionRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const pricingNote = data && (() => {
    const notes = [];
    if (data.pricing.gstEnabled && !data.pricing.pricesIncludeGst) notes.push('Prices exclude GST');
    if (data.pricing.serviceChargeEnabled && data.pricing.serviceChargeRateBasisPoints > 0) {
      notes.push(`${data.pricing.serviceChargeRateBasisPoints / 100}% service charge applies`);
    }
    return notes.join(' · ');
  })();

  return (
    <>
      <CustomerHeader restaurant={session.restaurant} table={session.table} onSearch={() => setSearchOpen((v) => !v)} />

      {searchOpen && (
        <div className="rm-cust-search">
          <input
            type="search"
            className="form-control"
            placeholder="Search dishes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            aria-label="Search dishes"
          />
          <button type="button" className="rm-cust-icon-btn" onClick={() => { setQuery(''); setSearchOpen(false); }} aria-label="Close search">
            <X size={18} />
          </button>
        </div>
      )}

      {loading && !data && <div className="p-3"><LoadingSkeleton rows={6} height={110} /></div>}
      {error && <ErrorState error={error} onRetry={reload} />}

      {data && !data.categories.length && (
        <EmptyState icon={UtensilsCrossed} title="The menu is being prepared" description="Please check back in a moment or ask a staff member." />
      )}

      {data && data.categories.length > 0 && (
        <>
          {!searchResults && session.restaurant.coverImageUrl && (
            <img className="rm-cust-cover" src={imageUrl(session.restaurant.coverImageUrl, { width: 900, height: 360 })} alt="" />
          )}

          {!searchResults && (
            <nav className="rm-cat-tabs" aria-label="Menu categories" ref={tabsRef}>
              {sections.map((s) => (
                <button
                  key={s._id}
                  type="button"
                  className={`rm-cat-tab${activeId === s._id ? ' active' : ''}`}
                  onClick={() => jumpTo(s._id)}
                >
                  {s.name}
                </button>
              ))}
            </nav>
          )}

          <main className="rm-cust-main">
            {pricingNote && !searchResults && <p className="rm-text-sm rm-text-muted px-3 pt-3 mb-0">{pricingNote}</p>}

            {searchResults ? (
              searchResults.length ? (
                <section className="rm-menu-section">
                  <h2 className="rm-menu-heading">{searchResults.length} result{searchResults.length === 1 ? '' : 's'}</h2>
                  {searchResults.map((p) => <ProductCard key={p._id} product={p} onOpen={setSelected} />)}
                </section>
              ) : (
                <EmptyState icon={SearchX} title="No dishes found" description={`Nothing matches "${query.trim()}".`} />
              )
            ) : (
              sections.map((section) => (
                <section
                  key={section._id}
                  className="rm-menu-section"
                  data-section={section._id}
                  ref={(el) => { sectionRefs.current[section._id] = el; }}
                >
                  <h2 className="rm-menu-heading">{section.name}</h2>
                  {section.description && <p className="rm-text-muted rm-text-sm px-3 mb-2">{section.description}</p>}
                  {section.products.map((p) => <ProductCard key={`${section._id}-${p._id}`} product={p} onOpen={setSelected} />)}
                </section>
              ))
            )}
          </main>
        </>
      )}

      <CartBar />
      <ProductSheet product={selected} onClose={() => setSelected(null)} />
    </>
  );
}
