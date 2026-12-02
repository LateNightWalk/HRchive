import { useId, useRef, useState } from "react";
import "./SuffixInput.css";

const suffixes = ["Jr.", "Sr.", "II", "III", "IV", "V"];

export default function SuffixInput() {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState(false);
  const [active, setActive] = useState(-1);
  const options = filter ? suffixes.filter((suffix) => suffix.toLowerCase().startsWith(value.trim().toLowerCase())) : suffixes;
  const visible = open && options.length > 0;
  const choose = (suffix: string) => {
    setValue(suffix);
    setOpen(false);
    setActive(-1);
    inputRef.current?.focus();
  };

  return <div className="select-field">
    <span id={`${id}-label`}>Suffix</span>
    <div className="suffix-combobox" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) { setOpen(false); setActive(-1); }
    }}>
      <input ref={inputRef} name="name_extension" role="combobox" aria-labelledby={`${id}-label`} aria-expanded={visible} aria-controls={`${id}-options`} aria-autocomplete="list" aria-activedescendant={visible && active >= 0 ? `${id}-option-${active}` : undefined}
        value={value} autoComplete="off" placeholder="Type or select suffix"
        onFocus={() => { setOpen(true); setFilter(false); }}
        onChange={(event) => { setValue(event.target.value); setFilter(true); setOpen(true); setActive(-1); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            if (options.length) setActive((index) => event.key === "ArrowDown" ? (index + 1) % options.length : (index <= 0 ? options.length - 1 : index - 1));
          } else if (event.key === "Enter" && visible && active >= 0) {
            event.preventDefault(); choose(options[active]);
          } else if (event.key === "Escape") { event.preventDefault(); setOpen(false); setActive(-1); }
          else if (event.key === "Tab") { setOpen(false); setActive(-1); }
        }} />
      <button className="suffix-toggle" type="button" aria-label={visible ? "Hide suffix options" : "Show suffix options"} aria-expanded={visible} aria-controls={`${id}-options`}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => { const next = !visible; inputRef.current?.focus(); setFilter(false); setActive(-1); setOpen(next); }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: visible ? "rotate(180deg)" : undefined }}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      <ul id={`${id}-options`} role="listbox" aria-labelledby={`${id}-label`} className="suffix-options" hidden={!visible}>
        {options.map((suffix, index) => <li key={suffix} id={`${id}-option-${index}`} role="option" aria-selected={value === suffix} className={active === index ? "is-active" : ""} onMouseDown={(event) => event.preventDefault()} onMouseMove={() => setActive(index)} onClick={() => choose(suffix)}>
          {suffix}
          {value === suffix && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>}
        </li>)}
      </ul>
    </div>
  </div>;
}
