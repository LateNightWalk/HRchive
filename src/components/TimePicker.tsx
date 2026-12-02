import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./TimePicker.css";

export default function TimePicker({ name, label, defaultValue = "" }: { name: string; label: string; defaultValue?: string }) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const nativeRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState(0);
  const [period, setPeriod] = useState("AM");
  const updateTime = (nextHour: number, nextMinute: number, nextPeriod: string) => {
    setHour(nextHour);
    setMinute(nextMinute);
    setPeriod(nextPeriod);
    setValue(`${String(nextHour % 12 + (nextPeriod === "PM" ? 12 : 0)).padStart(2, "0")}:${String(nextMinute).padStart(2, "0")}`);
    setInvalid(false);
  };
  const [position, setPosition] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const dismiss = () => { setOpen(false); triggerRef.current?.focus(); };
  const show = () => {
    const [h, m] = (value || "08:00").split(":").map(Number);
    setHour(h % 12 || 12); setMinute(m); setPeriod(h >= 12 ? "PM" : "AM");
    setPosition(null); setOpen(true);
  };
  useEffect(() => {
    const form = nativeRef.current?.form;
    const reset = () => { setValue(defaultValue); setInvalid(false); setOpen(false); };
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [defaultValue]);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(280, window.innerWidth - 16);
      const height = Math.min(310, window.innerHeight - 16);
      const below = window.innerHeight - rect.bottom - 8;
      const top = below >= height || below >= rect.top - 8 ? rect.bottom + 6 : Math.max(8, rect.top - height - 6);
      setPosition({ top, left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)), width, maxHeight: Math.max(80, Math.min(height, window.innerHeight - top - 8)) });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node) && !panelRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); dismiss(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);
  useEffect(() => {
    if (!open || !position) return;
    panelRef.current?.querySelectorAll<HTMLElement>(".time-picker-options").forEach((column) => {
      const selected = column.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (selected) column.scrollTop = selected.offsetTop - column.offsetTop - column.clientHeight / 2 + selected.clientHeight / 2;
    });
    panelRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }, [open, Boolean(position)]);
  const display = value ? (() => { const [h, m] = value.split(":").map(Number); return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`; })() : "Select time";

  return <div className="select-field" ref={rootRef}>
    <span id={`${id}-label`}>{label}</span>
    <div className="time-picker-field">
      <input ref={nativeRef} className="time-picker-native" name={name} value={value} onChange={() => {}} required tabIndex={-1} aria-hidden="true" onInvalid={(event) => { event.preventDefault(); setInvalid(true); const firstInvalid = nativeRef.current?.form?.querySelector(":invalid"); if (!firstInvalid || firstInvalid === nativeRef.current) { triggerRef.current?.focus(); show(); } }} />
      <button ref={triggerRef} type="button" className={`time-picker-button${invalid ? " is-invalid" : ""}`} aria-labelledby={`${id}-label ${id}-value`} aria-expanded={open} aria-controls={`${id}-panel`} aria-haspopup="dialog" onClick={() => open ? dismiss() : show()}>
        <span id={`${id}-value`} className={!value ? "time-picker-placeholder" : ""}>{display}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
      </button>
      {invalid && <small className="time-picker-error" role="alert">Please select a time.</small>}
    </div>
    {open && createPortal(<div ref={panelRef} id={`${id}-panel`} className="time-picker-panel" role="dialog" aria-labelledby={`${id}-label`} style={position ?? { visibility: "hidden" }} onBlur={(event) => { if (event.relatedTarget && !panelRef.current?.contains(event.relatedTarget) && !rootRef.current?.contains(event.relatedTarget)) setOpen(false); }}>
      <div className="time-picker-heading">{label.replace("*", "")}</div>
      <div className="time-picker-columns">
        {[
          { title: "Hour", values: Array.from({ length: 12 }, (_, i) => i + 1), selected: hour, choose: (v: string | number) => updateTime(Number(v), minute, period) },
          { title: "Minute", values: Array.from({ length: 60 }, (_, i) => i), selected: minute, choose: (v: string | number) => updateTime(hour, Number(v), period) },
          { title: "Period", values: ["AM", "PM"], selected: period, choose: (v: string | number) => updateTime(hour, minute, String(v)) },
        ].map((column) => <div key={column.title}><div className="time-picker-column-label">{column.title}</div><div className="time-picker-options" role="group" aria-label={column.title}>{column.values.map((item) => <button type="button" key={item} aria-pressed={item === column.selected} onClick={() => column.choose(item)}>{typeof item === "number" ? String(item).padStart(2, "0") : item}</button>)}</div></div>)}
      </div>
      <div className="time-picker-footer"><button type="button" onClick={() => { setValue(""); dismiss(); }}>Clear</button><button type="button" className="time-picker-apply" onClick={() => { setValue(`${String(hour % 12 + (period === "PM" ? 12 : 0)).padStart(2, "0")}:${String(minute).padStart(2, "0")}`); setInvalid(false); dismiss(); }}>Apply</button></div>
    </div>, document.body)}
  </div>;
}
