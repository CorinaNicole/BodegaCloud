
import { Search } from "lucide-react";

function Input({
  label,
  type = "text",
  placeholder = "",
  value,
  onChange,
  error,
  icon: Icon,
  className = "",
  disabled = false,
  ...props
}) {
  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label className="mb-1.5 block text-xs font-medium text-text-primary">
          {label}
        </label>
      )}

      <div className="relative">
        {Icon && (
          <Icon
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
          />
        )}

        <input
          type={type}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          disabled={disabled}
          className={`
            w-full rounded-lg border bg-surface
            py-2.5 text-sm text-text-primary
            placeholder:text-text-secondary
            outline-none transition-colors
            focus:border-brand-500
            focus:ring-2 focus:ring-brand-100
            disabled:cursor-not-allowed
            disabled:bg-background
            ${Icon ? "pl-10 pr-3" : "px-3"}
            ${error ? "border-danger" : "border-border"}
          `}
          {...props}
        />
      </div>

      {error && (
        <p className="mt-1 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export default Input;
