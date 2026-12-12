
import { Minus, Plus } from 'lucide-react';

function QuantitySelector({
  quantity,
  onQuantityChange,
  min = 1,
  max = 10
}) {

  // Decrease quantity
  function decreaseQuantity() {

    if (quantity > min) {
      onQuantityChange(quantity - 1);
    }

  }

  // Increase quantity
  function increaseQuantity() {

    if (quantity < max) {
      onQuantityChange(quantity + 1);
    }

  }

  return (
    <div>

      <label className="block text-sm font-bold text-slate-800 mb-3">
        Select Quantity
      </label>

      <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">

        {/* Decrease Quantity */}
        <button
          type="button"
          onClick={decreaseQuantity}
          disabled={quantity <= min}
          aria-label="Decrease quantity"
          className="w-12 h-12 flex items-center justify-center text-slate-700 hover:bg-blue-50 hover:text-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <Minus size={20} />
        </button>

        {/* Current Quantity */}
        <span
          aria-live="polite"
          aria-label={`Quantity: ${quantity}`}
          className="min-w-14 h-12 flex items-center justify-center text-lg font-bold text-slate-900 border-x border-slate-200"
        >
          {quantity}
        </span>

        {/* Increase Quantity */}
        <button
          type="button"
          onClick={increaseQuantity}
          disabled={quantity >= max}
          aria-label="Increase quantity"
          className="w-12 h-12 flex items-center justify-center text-slate-700 hover:bg-blue-50 hover:text-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <Plus size={20} />
        </button>

      </div>

      <p className="text-xs text-slate-500 mt-2">
        Maximum {max} units per selection
      </p>

    </div>
  );
}

export default QuantitySelector;
