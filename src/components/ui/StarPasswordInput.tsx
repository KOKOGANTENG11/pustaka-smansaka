import React, { useRef } from 'react';

interface StarPasswordInputProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  numericOnly?: boolean;
  centered?: boolean;
  autoFocus?: boolean;
  required?: boolean;
  className?: string;
}

/**
 * Custom password/PIN input that displays literal asterisk stars (****)
 * instead of browser bullet dots and avoids triggering browser password-save popups.
 */
export const StarPasswordInput: React.FC<StarPasswordInputProps> = ({
  id,
  ariaLabel,
  value,
  onChange,
  placeholder = '****',
  maxLength = 32,
  numericOnly = false,
  centered = false,
  autoFocus = false,
  required = false,
  className = '',
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const maskedDisplay = '*'.repeat(value.length);

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className={`relative w-full overflow-hidden rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B1120] focus-within:ring-2 focus-within:ring-[#2563EB]/25 focus-within:border-[#2563EB] dark:focus-within:ring-[#3B82F6]/30 dark:focus-within:border-[#3B82F6] transition-all cursor-text ${className}`}
    >
      {/* Visual Layer showing literal **** stars */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 flex items-center px-3 font-mono tracking-widest select-none overflow-hidden whitespace-nowrap ${
          centered ? 'justify-center text-base font-bold' : 'justify-start text-sm font-semibold'
        }`}
      >
        {value ? (
          <span className="text-slate-900 dark:text-slate-100">{maskedDisplay}</span>
        ) : (
          <span className="text-slate-400 dark:text-slate-500 font-sans font-normal tracking-normal text-xs">
            {placeholder}
          </span>
        )}
      </div>

      {/* Real Input Layer (transparent text so native keyboard, cursor, and paste work cleanly) */}
      <input
        id={id}
        ref={inputRef}
        type="text"
        name="cashier_pin_custom"
        aria-label={ariaLabel || placeholder}
        inputMode={numericOnly ? 'numeric' : 'text'}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        data-lpignore="true"
        data-form-type="other"
        maxLength={maxLength}
        value={value}
        autoFocus={autoFocus}
        required={required}
        onChange={(e) => {
          const next = numericOnly ? e.target.value.replace(/\D/g, '') : e.target.value;
          onChange(next);
        }}
        className={`relative z-10 w-full bg-transparent px-3 py-2 font-mono tracking-widest text-transparent selection:text-transparent caret-[#2563EB] focus:outline-none selection:bg-[#2563EB]/20 ${
          centered ? 'text-center text-base font-bold' : 'text-left text-sm font-semibold'
        }`}
      />
    </div>
  );
};
