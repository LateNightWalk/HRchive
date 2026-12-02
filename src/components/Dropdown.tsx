import {
  Children, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState,
  type ChangeEventHandler, type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import "./Dropdown.css";

type DropdownProps = {
  children: ReactNode;
  id?: string;
  name?: string;
  form?: string;
  value?: string;
  defaultValue?: string;
  required?: boolean;
  disabled?: boolean;
  menuMinWidth?: number;
  onChange?: ChangeEventHandler<HTMLSelectElement>;
  "aria-label"?: string;
  "aria-labelledby"?: string;
};

type Option = { value: string; label: string; disabled: boolean };
type Position = { top: number; left: number; width: number; maxHeight: number; upward: boolean };

function optionText(node: ReactNode): string {
  return Children.toArray(node).map((child) =>
    isValidElement<{ children?: ReactNode }>(child) ? optionText(child.props.children) : String(child),
  ).join("");
}

function readOptions(children: ReactNode): Option[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ value?: string; children?: ReactNode; disabled?: boolean }>(child)) return [];
    if (child.type !== "option") return readOptions(child.props.children);
    const label = optionText(child.props.children);
    return [{ value: child.props.value ?? label, label, disabled: Boolean(child.props.disabled) }];
  });
}

export default function Dropdown({ children, id, name, form, value, defaultValue, required, disabled, menuMinWidth = 0, onChange, ...aria }: DropdownProps) {
  const generatedId = useId();
  const triggerId = id ?? `${generatedId}-trigger`;
  const listId = `${generatedId}-list`;
  const options = readOptions(children);
  const [localValue, setLocalValue] = useState(defaultValue ?? options[0]?.value ?? "");
  const selectedValue = value ?? localValue;
  const selectedIndex = options.findIndex((option) => option.value === selectedValue);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [invalid, setInvalid] = useState(false);
  const [position, setPosition] = useState<Position | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const nativeRef = useRef<HTMLSelectElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const typeahead = useRef({ text: "", time: 0 });
  const enabled = options.flatMap((option, index) => option.disabled ? [] : [index]);

  const show = () => {
    if (disabled) return;
    setActiveIndex(enabled.includes(selectedIndex) ? selectedIndex : enabled[0] ?? 0);
    typeahead.current = { text: "", time: 0 };
    setPosition(null);
    setOpen(true);
  };

  const choose = (index: number) => {
    if (!options[index] || options[index].disabled || disabled) return;
    const select = nativeRef.current;
    if (select) {
      select.value = options[index].value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    setOpen(false);
    triggerRef.current?.focus();
  };

  useLayoutEffect(() => {
    if (!open) return;
    const reposition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const viewport = window.visualViewport;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportLeft = viewport?.offsetLeft ?? 0;
      const viewportHeight = viewport?.height ?? window.innerHeight;
      const viewportWidth = viewport?.width ?? window.innerWidth;
      const below = Math.max(0, viewportTop + viewportHeight - rect.bottom - 14);
      const above = Math.max(0, rect.top - viewportTop - 14);
      const desiredHeight = Math.min((menuRef.current?.scrollHeight ?? 272) + 2, 280);
      const upward = below < desiredHeight && above > below;
      const width = Math.min(Math.max(rect.width, menuMinWidth), viewportWidth - 16);
      setPosition({
        top: upward ? rect.top - 6 : rect.bottom + 6,
        left: Math.max(viewportLeft + 8, Math.min(rect.left, viewportLeft + viewportWidth - width - 8)),
        width,
        maxHeight: Math.min(280, upward ? above : below),
        upward,
      });
    };
    reposition();
    const observer = new ResizeObserver(reposition);
    if (triggerRef.current) observer.observe(triggerRef.current);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    window.visualViewport?.addEventListener("resize", reposition);
    window.visualViewport?.addEventListener("scroll", reposition);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
      window.visualViewport?.removeEventListener("resize", reposition);
      window.visualViewport?.removeEventListener("scroll", reposition);
    };
  }, [open, options.length, menuMinWidth]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);

  useEffect(() => {
    if (open) menuRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  useEffect(() => {
    const form = nativeRef.current?.form;
    const reset = () => {
      if (value === undefined) setLocalValue(defaultValue ?? options[0]?.value ?? "");
      setInvalid(false);
      setOpen(false);
    };
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [defaultValue, value, options[0]?.value]);

  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);

  return (
    <div className="doh-dropdown" ref={rootRef}>
      <select
        className="doh-dropdown-native"
        ref={nativeRef}
        name={name}
        form={form}
        value={selectedValue}
        required={required}
        disabled={disabled}
        aria-hidden="true"
        tabIndex={-1}
        onFocus={() => triggerRef.current?.focus()}
        onInvalid={(event) => {
          event.preventDefault();
          setInvalid(true);
          // Keep focus on the first invalid field when a form has several.
          const firstInvalid = nativeRef.current?.form?.querySelector(":invalid");
          if (!firstInvalid || firstInvalid === nativeRef.current) triggerRef.current?.focus();
        }}
        onChange={(event) => {
          if (value === undefined) setLocalValue(event.target.value);
          setInvalid(false);
          onChange?.(event);
        }}
      >{children}</select>
      <button
        {...aria}
        className="doh-dropdown-trigger"
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && enabled.includes(activeIndex) ? `${listId}-${activeIndex}` : undefined}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${generatedId}-error` : undefined}
        onClick={() => open ? setOpen(false) : show()}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!open) show();
            else if (enabled.length) {
              const next = (enabled.indexOf(activeIndex) + (event.key === "ArrowDown" ? 1 : -1) + enabled.length) % enabled.length;
              setActiveIndex(enabled[next]);
            }
          } else if (event.key === "Home" || event.key === "End") {
            event.preventDefault();
            if (!open) show();
            setActiveIndex(event.key === "Home" ? enabled[0] ?? 0 : enabled[enabled.length - 1] ?? 0);
          } else if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (open) choose(activeIndex);
            else show();
          } else if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          } else if (event.key === "Tab") {
            setOpen(false);
          } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
            event.preventDefault();
            const now = Date.now();
            const typed = (now - typeahead.current.time < 700 ? typeahead.current.text : "") + event.key.toLowerCase();
            typeahead.current = { text: typed, time: now };
            const index = options.findIndex((option) => !option.disabled && option.label.toLowerCase().startsWith(typed));
            if (index !== -1) {
              if (!open) show();
              typeahead.current = { text: typed, time: now };
              setActiveIndex(index);
            }
          }
        }}
      >
        <span className="doh-dropdown-value">{options[selectedIndex]?.label ?? ""}</span>
        <svg className="doh-dropdown-chevron" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {invalid && <span className="doh-dropdown-error" id={`${generatedId}-error`} role="alert">Please select an option.</span>}
      {open && createPortal(
        <ul
          className={`doh-dropdown-menu${position?.upward ? " opens-upward" : ""}${menuMinWidth ? " is-roomy" : ""}`}
          ref={menuRef}
          id={listId}
          role="listbox"
          aria-label={aria["aria-label"]}
          aria-labelledby={aria["aria-labelledby"] ?? (aria["aria-label"] ? undefined : triggerId)}
          style={position ? { top: position.top, left: position.left, width: position.width, maxHeight: position.maxHeight } : { visibility: "hidden" }}
        >
          {options.map((option, index) => (
            <li
              key={`${option.value}-${index}`}
              id={`${listId}-${index}`}
              data-index={index}
              role="option"
              aria-selected={selectedValue === option.value}
              aria-disabled={option.disabled || undefined}
              className={activeIndex === index && !option.disabled ? "is-active" : ""}
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={() => { if (!option.disabled) setActiveIndex(index); }}
              onClick={() => choose(index)}
            >
              <span>{option.label}</span>
              {selectedValue === option.value && <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /></svg>}
            </li>
          ))}
        </ul>, document.body,
      )}
    </div>
  );
}
