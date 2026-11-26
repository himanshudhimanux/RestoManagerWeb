export const FOOD_TYPES = [
  { value: 'veg', label: 'Veg' },
  { value: 'non_veg', label: 'Non-Veg' },
  { value: 'egg', label: 'Egg' },
];

const LABELS = Object.fromEntries(FOOD_TYPES.map((t) => [t.value, t.label]));

/**
 * Indian food-type mark: square outline with a filled dot
 * (green = veg, red = non-veg, yellow = egg). Always has an accessible label.
 */
export default function FoodTypeBadge({ type, showLabel = false }) {
  const label = LABELS[type] || type;
  return (
    <span className="rm-food-type" title={label}>
      <span className={`rm-food-mark rm-food-${type}`} role="img" aria-label={label}>
        <span />
      </span>
      {showLabel && <span>{label}</span>}
    </span>
  );
}
