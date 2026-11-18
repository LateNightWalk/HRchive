import { useRef, useState } from "react";

type SearchInputProps = {
  className?: string;
  placeholder: string;
  value?: string;
  onValueChange?: (value: string) => void;
};

export default function SearchInput({
  className = "",
  placeholder,
  value,
  onValueChange,
}: SearchInputProps) {
  const [localValue, setLocalValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const query = value ?? localValue;
  const updateQuery = (next: string) => {
    if (value === undefined) setLocalValue(next);
    onValueChange?.(next);
  };

  return (
    <div
      className={`search-field ${className}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) inputRef.current?.focus();
      }}
    >
      <svg className="icon search-field-icon" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
      <input
        ref={inputRef}
        type="text"
        aria-label={placeholder}
        placeholder={placeholder}
        value={query}
        onChange={(event) => updateQuery(event.target.value)}
      />
      {query.length > 0 && (
        <button
          className="search-field-clear"
          type="button"
          aria-label="Clear search"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            updateQuery("");
            inputRef.current?.focus();
          }}
        >
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m18 6-12 12M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}
