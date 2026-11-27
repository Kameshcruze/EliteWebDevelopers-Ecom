import React from 'react';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
}

export function ToggleSwitch({ checked, onChange, ariaLabel, disabled = false }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -my-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <span
        className="relative inline-flex items-center w-[44px] h-[26px] rounded-full transition-colors duration-150"
        style={{
          backgroundColor: checked ? 'var(--primary)' : '#9C988D',
        }}
      >
        <span
          className="inline-block w-[20px] h-[20px] rounded-full bg-white transition-transform duration-150"
          style={{
            transform: checked ? 'translateX(21px)' : 'translateX(3px)',
          }}
        />
      </span>
    </button>
  );
}
