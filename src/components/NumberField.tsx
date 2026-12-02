import { useId, useRef } from "react";
import "./NumberField.css";

export default function NumberField({ name, label, defaultValue, placeholder }: {
  name: string; label: string; defaultValue: string | number; placeholder?: string;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const adjust = (increase: boolean) => {
    const input = inputRef.current;
    if (!input) return;
    input.setCustomValidity("");
    if (increase) input.stepUp(); else input.stepDown();
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.focus();
  };
  return <div className="select-field number-field-control">
    <span id={`${id}-label`}>{label}</span>
    <div className="weight-input-wrapper number-field">
      <input ref={inputRef} name={name} type="number" min="0" step="1" defaultValue={defaultValue} placeholder={placeholder} aria-labelledby={`${id}-label`} />
      <div className="weight-stepper">
        {[true, false].map((increase) => <button key={String(increase)} type="button" aria-label={`${increase ? "Increase" : "Decrease"} ${label.toLowerCase()}`} onMouseDown={(event) => event.preventDefault()} onClick={() => adjust(increase)}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={increase ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} /></svg>
        </button>)}
      </div>
    </div>
  </div>;
}
