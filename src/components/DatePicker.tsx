import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react"
import { createPortal } from "react-dom"
import "./DatePicker.css"

const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]
const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]

function dateAt(year: number, month: number, day: number) {
  const date = new Date(0)
  date.setHours(12, 0, 0, 0)
  date.setFullYear(year, month, day)
  return date
}
function todayInManila() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date())
  const part = (type: string) =>
    Number(parts.find((item) => item.type === type)?.value)
  return dateAt(part("year"), part("month") - 1, part("day"))
}
function parseDate(text: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim())
  if (!match) return null
  const [, day, month, year] = match.map(Number)
  const date = dateAt(year, month - 1, day)
  return year >= 1 &&
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? date
    : null
}
function isoDate(date: Date) {
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}
function displayDate(date: Date) {
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getFullYear()).padStart(4, "0")}`
}
function moveMonth(date: Date, amount: number) {
  const first = dateAt(date.getFullYear(), date.getMonth() + amount, 1)
  const last = dateAt(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return dateAt(
    first.getFullYear(),
    first.getMonth(),
    Math.min(date.getDate(), last),
  )
}

export default function DatePicker({
  name,
  label,
  placeholder = "dd/mm/yyyy",
  required = false,
  wide = false,
  defaultValue = "",
  onValueChange,
}: {
  name: string
  label: string
  placeholder?: string
  required?: boolean
  wide?: boolean
  defaultValue?: string
  onValueChange?: (value: string) => void
}) {
  const id = useId()
  const [text, setText] = useState(() => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(defaultValue)
    return match ? `${match[3]}/${match[2]}/${match[1]}` : ""
  })
  const [open, setOpen] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const [activeDate, setActiveDate] = useState(todayInManila)
  const [view, setView] = useState<"days" | "months" | "years">("days")
  const [yearStart, setYearStart] = useState(2001)
  const [choice, setChoice] = useState(0)
  const [position, setPosition] = useState<{
    top: number
    left: number
    maxHeight: number
    upward: boolean
  } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const fieldRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const selected = parseDate(text)
  const positioned = position !== null
  const today = todayInManila()
  const year = activeDate.getFullYear()
  const month = activeDate.getMonth()
  const heading =
    view === "years"
      ? `${yearStart} – ${Math.min(yearStart + 11, 9999)}`
      : view === "months"
        ? String(year)
        : `${months[month]} ${year}`

  useEffect(() => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(defaultValue)
    if (match) setText(`${match[3]}/${match[2]}/${match[1]}`)
  }, [defaultValue])

  useLayoutEffect(() => {
    inputRef.current?.setCustomValidity(
      text.trim() && !parseDate(text)
        ? "Enter a valid date in dd/mm/yyyy format."
        : "",
    )
  }, [text])

  useEffect(() => {
    const form = inputRef.current?.form
    const reset = () => {
      setText("")
      setInvalid(false)
      setOpen(false)
    }
    form?.addEventListener("reset", reset)
    return () => form?.removeEventListener("reset", reset)
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    const reposition = () => {
      const rect = fieldRef.current?.getBoundingClientRect()
      if (!rect) return
      const viewport = window.visualViewport
      const top = viewport?.offsetTop ?? 0
      const left = viewport?.offsetLeft ?? 0
      const height = viewport?.height ?? window.innerHeight
      const width = viewport?.width ?? window.innerWidth
      const below = Math.max(0, top + height - rect.bottom - 14)
      const above = Math.max(0, rect.top - top - 14)
      const upward =
        below < (panelRef.current?.scrollHeight ?? 320) && above > below
      setPosition({
        top: upward ? rect.top - 6 : rect.bottom + 6,
        left: Math.max(
          left + 8,
          Math.min(rect.left, left + width - Math.min(280, width - 16) - 8),
        ),
        maxHeight: upward ? above : below,
        upward,
      })
    }
    reposition()
    const observer = new ResizeObserver(reposition)
    if (fieldRef.current) observer.observe(fieldRef.current)
    window.addEventListener("resize", reposition)
    window.addEventListener("scroll", reposition, true)
    window.visualViewport?.addEventListener("resize", reposition)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", reposition)
      window.removeEventListener("scroll", reposition, true)
      window.visualViewport?.removeEventListener("resize", reposition)
    }
  }, [open, view])

  useEffect(() => {
    if (!open) return
    const dismiss = (event: Event) => {
      const target = event.target as Node
      if (
        !rootRef.current?.contains(target) &&
        !panelRef.current?.contains(target)
      )
        setOpen(false)
    }
    document.addEventListener("pointerdown", dismiss)
    document.addEventListener("focusin", dismiss)
    return () => {
      document.removeEventListener("pointerdown", dismiss)
      document.removeEventListener("focusin", dismiss)
    }
  }, [open])

  useEffect(() => {
    if (!open || !positioned) return
    const selector =
      view === "days"
        ? `[data-date="${isoDate(activeDate)}"]`
        : `[data-choice="${choice}"]`
    panelRef.current
      ?.querySelector<HTMLButtonElement>(selector)
      ?.focus({ preventScroll: true })
  }, [open, activeDate, view, choice, positioned])

  const show = (opener: HTMLElement) => {
    openerRef.current = opener
    setActiveDate(selected ?? todayInManila())
    setView("days")
    setPosition(null)
    setOpen(true)
  }
  const close = () => {
    setOpen(false)
    openerRef.current?.focus()
  }
  const selectDate = (date: Date | null) => {
    setText(date ? displayDate(date) : "")
    onValueChange?.(date ? isoDate(date) : "")
    setInvalid(false)
    setOpen(false)
    inputRef.current?.focus()
  }
  const setDate = (date: Date) => {
    if (date.getFullYear() >= 1 && date.getFullYear() <= 9999)
      setActiveDate(date)
  }
  const navigate = (amount: number) => {
    if (view === "days") setDate(moveMonth(activeDate, amount))
    else if (view === "months") setDate(moveMonth(activeDate, amount * 12))
    else {
      const next = Math.max(1, Math.min(9988, yearStart + amount * 12))
      setYearStart(next)
      setChoice(Math.max(next, Math.min(next + 11, choice)))
    }
  }
  const handleDayKey = (
    event: KeyboardEvent<HTMLButtonElement>,
    date: Date,
  ) => {
    let next: Date | null = null
    if (event.key === "ArrowLeft")
      next = dateAt(date.getFullYear(), date.getMonth(), date.getDate() - 1)
    if (event.key === "ArrowRight")
      next = dateAt(date.getFullYear(), date.getMonth(), date.getDate() + 1)
    if (event.key === "ArrowUp")
      next = dateAt(date.getFullYear(), date.getMonth(), date.getDate() - 7)
    if (event.key === "ArrowDown")
      next = dateAt(date.getFullYear(), date.getMonth(), date.getDate() + 7)
    if (event.key === "Home")
      next = dateAt(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() - date.getDay(),
      )
    if (event.key === "End")
      next = dateAt(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() + 6 - date.getDay(),
      )
    if (event.key === "PageUp" || event.key === "PageDown")
      next = moveMonth(
        date,
        (event.key === "PageUp" ? -1 : 1) * (event.shiftKey ? 12 : 1),
      )
    if (next) {
      event.preventDefault()
      setDate(next)
    }
  }
  const first = dateAt(year, month, 1)
  const days = Array.from({ length: 42 }, (_, index) =>
    dateAt(year, month, index - first.getDay() + 1),
  )
  const choices =
    view === "months"
      ? months.map((text, value) => ({ text, value }))
      : Array.from({ length: Math.min(12, 10000 - yearStart) }, (_, index) => ({
          text: String(yearStart + index),
          value: yearStart + index,
        }))

  return (
    <div className={`select-field${wide ? " wide" : ""}`} ref={rootRef}>
      <label className="date-picker-label" htmlFor={`${id}-input`}>
        {label}
      </label>
      <div className="date-picker-field" ref={fieldRef}>
        <input
          className="date-picker-input"
          id={`${id}-input`}
          ref={inputRef}
          type="text"
          inputMode="numeric"
          placeholder={placeholder}
          value={text}
          required={required}
          autoComplete="off"
          maxLength={10}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-error` : undefined}
          onChange={(event) => {
            setText(event.target.value)
            const parsed = parseDate(event.target.value)
            onValueChange?.(parsed ? isoDate(parsed) : "")
            setInvalid(false)
          }}
          onBlur={() => {
            if (text && !parseDate(text)) setInvalid(true)
          }}
          onInvalid={() => setInvalid(true)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault()
              show(event.currentTarget)
            }
          }}
        />
        <input
          type="hidden"
          name={name}
          value={selected ? isoDate(selected) : ""}
        />
        <button
          className="date-picker-trigger"
          type="button"
          aria-label={`Choose ${label.replace(/\*/g, "")}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? `${id}-dialog` : undefined}
          onClick={(event) => (open ? close() : show(event.currentTarget))}
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M8 2v4M16 2v4M3 10h18" />
            <rect width="18" height="18" x="3" y="4" rx="2" />
            <path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" />
          </svg>
        </button>
        {invalid && (
          <span className="date-picker-error" id={`${id}-error`} role="alert">
            {text
              ? "Enter a valid date (dd/mm/yyyy)."
              : "Please select or enter a date."}
          </span>
        )}
      </div>
      {open &&
        createPortal(
          <div
            className={`date-picker-panel${
              position?.upward ? " opens-upward" : ""
            }`}
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Choose ${label.replace(/\*/g, "")}`}
            id={`${id}-dialog`}
            style={
              position
                ? {
                    top: position.top,
                    left: position.left,
                    maxHeight: position.maxHeight,
                  }
                : { visibility: "hidden" }
            }
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault()
                event.stopPropagation()
                close()
              }
              if (event.key === "Tab") {
                const controls = Array.from(
                  panelRef.current?.querySelectorAll<HTMLElement>(
                    'button:not(:disabled):not([tabindex="-1"])',
                  ) ?? [],
                )
                const index = controls.indexOf(
                  document.activeElement as HTMLElement,
                )
                if (event.shiftKey && index === 0) {
                  event.preventDefault()
                  controls[controls.length - 1]?.focus()
                } else if (!event.shiftKey && index === controls.length - 1) {
                  event.preventDefault()
                  controls[0]?.focus()
                }
              }
            }}
          >
            <div className="date-picker-header">
              <button
                className="date-picker-period"
                type="button"
                id={`${id}-heading`}
                aria-label={
                  view === "days"
                    ? `${heading}, choose year and month`
                    : heading
                }
                onClick={() => {
                  if (view === "years") {
                    setView("days")
                    return
                  }
                  const start = Math.floor((year - 1) / 12) * 12 + 1
                  setYearStart(start)
                  setChoice(year)
                  setView("years")
                }}
              >
                {heading}
                <svg
                  aria-hidden="true"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {[-1, 1].map((amount) => (
                <button
                  className="date-picker-nav"
                  key={amount}
                  type="button"
                  aria-label={`${amount < 0 ? "Previous" : "Next"} ${
                    view === "days"
                      ? "month"
                      : view === "months"
                        ? "year"
                        : "years"
                  }`}
                  onClick={() => navigate(amount)}
                >
                  <svg
                    aria-hidden="true"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={amount < 0 ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
                  </svg>
                </button>
              ))}
            </div>
            <div
              className="date-picker-announcement"
              role="status"
              aria-live="polite"
            >
              {heading}
            </div>
            {view === "days" ? (
              <table
                className="date-picker-grid"
                role="grid"
                aria-labelledby={`${id}-heading`}
              >
                <thead>
                  <tr>
                    {weekdays.map((day) => (
                      <th key={day} scope="col" abbr={day}>
                        {day.slice(0, 2)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 6 }, (_, week) => (
                    <tr key={week}>
                      {days.slice(week * 7, week * 7 + 7).map((date) => {
                        const iso = isoDate(date)
                        const isSelected = Boolean(
                          selected && iso === isoDate(selected),
                        )
                        return (
                          <td
                            key={iso}
                            role="gridcell"
                            aria-selected={isSelected}
                          >
                            <button
                              type="button"
                              data-date={iso}
                              className={`${
                                date.getMonth() !== month ? "is-outside " : ""
                              }${isSelected ? "is-selected" : ""}`}
                              tabIndex={iso === isoDate(activeDate) ? 0 : -1}
                              disabled={
                                date.getFullYear() < 1 ||
                                date.getFullYear() > 9999
                              }
                              aria-label={date.toLocaleDateString("en-PH", {
                                weekday: "long",
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                              })}
                              aria-current={
                                iso === isoDate(today) ? "date" : undefined
                              }
                              onClick={() => selectDate(date)}
                              onKeyDown={(event) => handleDayKey(event, date)}
                            >
                              {date.getDate()}
                            </button>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div
                className="date-picker-choices"
                role="group"
                aria-labelledby={`${id}-heading`}
              >
                {choices.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    data-choice={item.value}
                    tabIndex={choice === item.value ? 0 : -1}
                    aria-label={item.text}
                    onKeyDown={(event) => {
                      const offsets: Record<string, number> = {
                        ArrowLeft: -1,
                        ArrowRight: 1,
                        ArrowUp: -3,
                        ArrowDown: 3,
                      }
                      if (
                        event.key in offsets ||
                        event.key === "Home" ||
                        event.key === "End"
                      ) {
                        event.preventDefault()
                        const current = choices.findIndex(
                          (option) => option.value === item.value,
                        )
                        const next =
                          event.key === "Home"
                            ? 0
                            : event.key === "End"
                              ? choices.length - 1
                              : Math.max(
                                  0,
                                  Math.min(
                                    choices.length - 1,
                                    current + offsets[event.key],
                                  ),
                                )
                        setChoice(choices[next].value)
                      }
                    }}
                    onClick={() => {
                      if (view === "years") {
                        setDate(dateAt(item.value, month, 1))
                        setChoice(month)
                        setView("months")
                      } else {
                        setDate(dateAt(year, item.value, 1))
                        setView("days")
                      }
                    }}
                  >
                    {view === "months" ? item.text.slice(0, 3) : item.text}
                  </button>
                ))}
              </div>
            )}
            <div className="date-picker-footer">
              <button type="button" onClick={() => selectDate(null)}>
                Clear
              </button>
              <button type="button" onClick={() => selectDate(todayInManila())}>
                Today
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
