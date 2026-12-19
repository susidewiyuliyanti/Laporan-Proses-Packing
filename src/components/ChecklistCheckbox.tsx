import React from 'react';
import { Check, Minus } from 'lucide-react';

interface ChecklistCheckboxProps {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  onChange: () => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
}

export const ChecklistCheckbox: React.FC<ChecklistCheckboxProps> = ({
  checked,
  indeterminate = false,
  disabled = false,
  onChange,
  ariaLabel,
  size = 'md',
}) => {
  const boxSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) {
          onChange();
        }
      }}
      className={`inline-flex items-center justify-center rounded border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 focus-visible:ring-offset-slate-900 ${boxSize} ${
        disabled ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'
      } ${
        checked
          ? 'border-blue-500 bg-blue-600 text-white hover:bg-blue-500 disabled:hover:bg-blue-600'
          : indeterminate
          ? 'border-amber-500 bg-amber-600 text-white hover:bg-amber-500 disabled:hover:bg-amber-600'
          : 'border-slate-600 bg-slate-950 text-transparent hover:border-slate-400 disabled:hover:border-slate-600'
      }`}
    >
      {checked ? (
        <Check className={size === 'sm' ? 'h-3 w-3 stroke-[2.75]' : 'h-3.5 w-3.5 stroke-[2.75]'} />
      ) : indeterminate ? (
        <Minus className={size === 'sm' ? 'h-3 w-3 stroke-[2.75]' : 'h-3.5 w-3.5 stroke-[2.75]'} />
      ) : null}
    </button>
  );
};
