import { supabase } from "../lib/supabaseClient"
import { AuditLogProvider, useAuditLog } from "../backend/AuditLogContext"
import {
  ChangeEvent,
  FormEvent,
  ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { Toaster, toast } from "react-hot-toast"
import { useEnums } from "../backend/EnumsContext"
import {
  useTable,
  tableFeatures,
  // rowSelectionFeature,
  // columnSizingFeature,
  // columnResizingFeature,
  type ColumnDef,
} from "@tanstack/react-table"
import DashboardOverview from "../components/DashboardOverview"
import DashboardMetrics from "../components/DashboardMetrics"
import {
  matchesEmployeeFilter,
  employeeFilterLabels,
  type EmployeeFilter,
} from "../components/employeeFilters"
import SearchInput from "../components/SearchInput"
import Dropdown from "../components/Dropdown"
import DatePicker from "../components/DatePicker"
import {
  useEmployees,
  type Employee,
  EmployeesProvider,
} from "@/backend/EmployeesContext"
import {
  useProfiles,
  type Profile,
  ProfilesProvider,
} from "@/backend/ProfilesContext"
import { TypesProvider, useShiftTypes } from "@/backend/ShiftTypesContext"
import {
  SchedulesProvider,
  useShiftAssignments,
} from "@/backend/ShiftAssignmentsContext"
import {
  useOffices,
  type Office,
  OfficesProvider,
} from "@/backend/OfficesContext"
import {
  usePositions,
  type Position,
  PositionsProvider,
} from "@/backend/PositionsContext"
import { fileStorage, type StoredFile } from "../backend/FileStorage"

const A = "/assets"

type Page = "dashboard" | "employees" | "documents" | "schedule" | "history" | "settings" | "admin" | "password"

type ScheduleTab = // "calendar" | "shifts" | "assign" | "requests" | "history" | "report"; Deprecated requests tab

"calendar" | "shifts" | "assign" | "history" | "report"

type RecordsTab = "employees" | "offices" | "positions"

type Tone = "mint" | "blue" | "purple" | "yellow" | "red" | "gray"

// type ShiftName = "Morning" | "Afternoon" | "Night";

type Stat = [label: string, value: string, icon: string, kind: string]

// type ShiftType = {
//   id: number;
//   name: string;
//   start: string;
//   end: string;
//   breakTime: string;
//   hours: string;
//   tone: Tone;
//   active: boolean;
// };
// type Assignment = {
//   name: string;
//   id: string;
//   date: string;
//   shift: ShiftName;
// };

const text = (v: FormDataEntryValue | null): string | null => {
  const s = typeof v === "string" ? v.trim() : ""
  return s === "" ? null : s
}

const num = (v: FormDataEntryValue | null): number | null => {
  const s = text(v)
  if (s === null) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

const date = text

// const bool = (v: FormDataEntryValue | null): boolean => v === "on";

const formatStatusLabel = (value: string) =>
  String(value ?? "")

    .trim()

    .replace(/[_-]+/g, " ")

    .toLowerCase()

    .replace(/\b\w/g, (letter) => letter.toUpperCase())

const navItems: { page: Page; label: string; icon: string }[] = [
  { page: "dashboard", label: "Dashboard", icon: "sidebar/house.svg" },
  { page: "admin", label: "Admin", icon: "sidebar/shield-user.svg" },
  {
    page: "employees",
    label: "Employee Records",
    icon: "sidebar/users-round.svg",
  },
  { page: "documents", label: "Documents", icon: "sidebar/files.svg" },
  { page: "schedule", label: "Schedules", icon: "sidebar/calendar-days.svg" },
  { page: "history", label: "Activity History", icon: "sidebar/history.svg" },
  { page: "settings", label: "Settings", icon: "sidebar/settings.svg" },
]

const recordStats: Stat[] = [
  ["Total Employees", "123", "dashboard/users-round.svg", ""],
  ["Active Employees", "123", "dashboard/user-round-check.svg", ""],
  ["Documents", "123", "dashboard/files.svg", ""],
  ["Unverified Documents", "—", "dashboard/file-warning.svg", "warning"],
  ["Employees on Leave", "9", "dashboard/user-round-minus.svg", ""],
  ["Missing Documents", "9", "dashboard/file-warning.svg", ""],
]

// const scheduleStats: Stat[] = [
//   ["Total Employees", "123", "sidebar/users-round.svg", ""],
//   ["Scheduled This Week", "123", "sidebar/calendar-days.svg", ""],
//   [
//     "Unfilled Shifts",
//     "123",
//     "schedule-management/calendar-clock.svg",
//     "warning",
//   ],
//   [
//     "Employees on Leave",
//     "9",
//     "schedule-management/user-round-minus-warning.svg",
//     "warning",
//   ],
// ];

const scheduleTabs: { id: ScheduleTab; label: string; icon: string }[] = [
  {
    id: "calendar",
    label: "Schedule Calendar",
    icon: "sidebar/calendar-days.svg",
  },
  { id: "shifts", label: "Shift Types", icon: "schedule-management/clock.svg" },
  {
    id: "assign",
    label: "Assign Shifts",
    icon: "dashboard/user-round-check.svg",
  },
  // { id: "history", label: "Schedule History", icon: "sidebar/history.svg" },
  {
    id: "report",
    label: "Schedule Report",
    icon: "schedule-management/chart-no-axes-column.svg",
  },
]

const recordsTabs: { id: RecordsTab; label: string; icon: string }[] = [
  { id: "employees", label: "Employees", icon: "11617.svg" },
  { id: "offices", label: "Offices", icon: "team-svgrepo-com.svg" },
  { id: "positions", label: "Positions", icon: "ac5b0.svg" },
]

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

// const dayShifts: [string, Tone][] = [
//   ["Morning", "mint"],
//   ["Afternoon", "blue"],
//   ["Night", "purple"],
//   ["Rest Day", "yellow"],
//   ["Leave", "red"],
// ];

const tones: Tone[] = ["mint", "blue", "purple", "yellow", "red", "gray"]

const toneColors: Record<Tone, string> = {
  mint: "#22c55e",
  blue: "#3b82f6",
  purple: "#a855f7",
  yellow: "#eab308",
  red: "#ef4444",
  gray: "#6b7280",
}

const formatShiftTime = (value: string) => {
  const [hour = "00", minute = "00"] = value.split(":")
  const date = new Date()
  date.setHours(Number(hour), Number(minute), 0, 0)
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  })
}

// const initialShifts: ShiftType[] = [
//   {
//     id: 1,
//     name: "Morning Shift",
//     start: "6:00 AM",
//     end: "2:00 PM",
//     breakTime: "1 hour",
//     hours: "8 hours",
//     tone: "mint",
//     active: true,
//   },
//   {
//     id: 2,
//     name: "Afternoon Shift",
//     start: "2:00 PM",
//     end: "10:00 PM",
//     breakTime: "1 hour",
//     hours: "8 hours",
//     tone: "blue",
//     active: true,
//   },
//   {
//     id: 3,
//     name: "Night Shift",
//     start: "10:00 PM",
//     end: "6:00 AM",
//     breakTime: "1 hour",
//     hours: "8 hours",
//     tone: "purple",
//     active: true,
//   },
//   {
//     id: 4,
//     name: "Rotating Shift",
//     start: "8:00 AM",
//     end: "4:00 PM",
//     breakTime: "1 hour",
//     hours: "8 hours",
//     tone: "yellow",
//     active: true,
//   },
//   {
//     id: 5,
//     name: "On-Call",
//     start: "12:00 AM",
//     end: "11:59 PM",
//     breakTime: "–",
//     hours: "24 hours",
//     tone: "red",
//     active: true,
//   },
//   {
//     id: 6,
//     name: "Training Shift",
//     start: "9:00 AM",
//     end: "5:00 PM",
//     breakTime: "1 hour",
//     hours: "8 hours",
//     tone: "gray",
//     active: false,
//   },
// ];
// const shiftTimes: Record<string, string> = {
//   Morning: "6:00 AM – 2:00 PM",
//   Afternoon: "2:00 PM – 10:00 PM",
//   Night: "10:00 PM – 6:00 AM",
// };
// const shiftLegend = [
//   ["Morning Shift", "6:00 AM – 2:00 PM", "green"],
//   ["Afternoon Shift", "2:00 PM – 10:00 PM", "blue"],
//   ["Night Shift", "10:00 PM – 6:00 AM", "purple"],
//   ["Rest Day", "", "gray"],
//   ["Leave", "", "red"],
// ];
// const initialAssignments: Assignment[] = [
//   {
//     name: "Juan Dela Cruz",
//     id: "EMP-2025-1049",
//     date: "Apr 23, 2025",
//     shift: "Morning",
//   },
//   {
//     name: "Maria Santos",
//     id: "EMP-2025-1050",
//     date: "Apr 23, 2025",
//     shift: "Afternoon",
//   },
//   {
//     name: "Carlos Reyes",
//     id: "EMP-2025-1051",
//     date: "Apr 23, 2025",
//     shift: "Night",
//   },
// ];
// const dailyShifts = ["Morning", "Afternoon", "Night"] as const;
// const shiftTone: Record<ShiftName, Tone> = {
//   Morning: "mint",
//   Afternoon: "blue",
//   Night: "purple",
// };
// const shiftIcons: Record<ShiftName, string> = {
//   Morning: "888b0.svg",
//   Afternoon: "5517c.svg",
//   Night: "531b6.svg",
// };

const departmentColors = [
  "#22c55e",
  "#3b82f6",
  "#a855f7",
  "#86efac",
  "#eab308",
  "#f97316",
]

// const monthCells = Array.from({ length: 35 }, (_, i) => {
//   const day = i - 1;
//   if (day < 1) return { day, label: day + 31, inactive: true };
//   if (day > 30) return { day, label: day - 30, inactive: true };
//   return { day, label: day, inactive: false };
// });

type DocumentTab = "all" | "archived" | "missing" | "types"

type DocumentCategory = "pre_employment" | "personnel_file" | "tax_benefits" | "clearance" | "other"

const documentCategoryLabels: Record<DocumentCategory, string> = {
  pre_employment: "Pre-employment",
  personnel_file: "Personnel file",
  tax_benefits: "Tax & benefits",
  clearance: "Clearance",
  other: "Other",
}

type DocumentTypeRow = {
  id: string
  code: string
  name: string
  category: DocumentCategory
  is_required: boolean
  has_expiry: boolean
}

type MissingDocumentRow = {
  employee_id: string
  agency_employee_no: string
  code: string
  name: string
  is_required: boolean
}

type DocumentRow = {
  id: string
  employee_id: string
  document_type_id: string
  file_path: string | null
  file_sha256: string | null
  issued_on: string | null
  expires_on: string | null
  is_verified: boolean
  remarks: string | null
  created_at: string
  archived_at: string | null
  archived_by: string | null
  name: string
  employee: string
  department: string
  type: string
  url?: string
}

const documentTabs: { id: DocumentTab; label: string; icon: string }[] = [
  { id: "all", label: "All Documents", icon: "add-employee/file-text.svg" },
  {
    id: "missing",
    label: "Missing Documents",
    icon: "dashboard/file-warning.svg",
  },
  {
    id: "archived",
    label: "Archived",
    icon: "document-management/archive.svg",
  },
  {
    id: "types",
    label: "Document Types",
    icon: "document-management/archive.svg",
  },
]

function Icon({ file, alt = "" }: { file: string; alt?: string }) {
  return <img className="icon" src={`${A}/${file}`} alt={alt} />
}
function Header({ isAdmin }: { isAdmin: boolean }) {
  return (
    <>
      <div className="topbar">
        <div className="topbar-content">
          <Icon file="7343e.svg" />
          <p className="topbar-label">XYZ Government Agency</p>
        </div>
      </div>
      <header className="header">
        <div className="header-content">
          <div className="agency-info">
            <img
              className="agency-logo"
              src={`${A}/018a4.png`}
              alt="XYZ Government Agency seal"
            />
            <div className="agency-text">
              <p className="agency-label">Republic of the Philippines</p>
              <p className="agency-name">XYZ Government Agency</p>
              <p className="agency-subtitle">Department of Health</p>
            </div>
          </div>
          <div className="header-info">
            <span className="header-badge">
              {isAdmin ? "Administrator" : "HR User"}
            </span>
            <p className="muted-text">Secure HR Workspace</p>
          </div>
        </div>
      </header>
    </>
  )
}
function Sidebar({
  page,
  setPage,
  isAdmin,
  search,
  onSearch,
}: {
  page: Page
  setPage: (page: Page) => void
  isAdmin: boolean
  search: string
  onSearch: (value: string) => void
}) {
  return (
    <aside className="sidebar">
      <SearchInput
        className="side-search"
        placeholder="Search employee..."
        value={search}
        onValueChange={onSearch}
      />
      <nav aria-label="Employee portal">
        {navItems
          .filter((item) => item.page !== "admin" || isAdmin)
          .map((item) => (
            <button
              key={item.page}
              className={page === item.page ? "active" : ""}
              onClick={() => setPage(item.page)}
            >
              <Icon file={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
      </nav>
      <a className="logout" href="#" onClick={onLogout}>
        <Icon file="sidebar/log-out.svg" /> Log Out
      </a>
    </aside>
  )
}
async function onLogout(event: React.MouseEvent) {
  event.preventDefault()
  // for backend
  // signOut clears the session through the custom authStorage in supabaseClient.ts
  // verify both localStorage and sessionStorage tokens are removed on logout
  const { error } = await supabase.auth.signOut()
  if (error) console.error(error)
}
function Footer({ request = false }: { request?: boolean }) {
  return (
    <footer className={`footer ${request ? "footer-request" : ""}`}>
      <div className="footer-content">
        <div className="footer-columns">
          <div className="footer-info">
            <div className="footer-info-header">
              <img alt="" className="footer-logo" src={`${A}/018a4.png`} />
              <div className="flex flex-col gap-0.5">
                <p className="footer-title">XYZ Government Agency</p>
                <p className="footer-subtitle">
                  Department of Health - ABC City
                </p>
              </div>
            </div>
            <p className="footer-description">
              {request
                ? "XYZ Government Agency is a specialized facility, serving patients and staff in the surrounding areas."
                : "XYZ Government Agency provides specialized care and support services. This portal is for authorized Human Resource staff only."}
            </p>
          </div>
          <div className="footer-systems">
            <div className="footer-system">
              <p className="footer-system-title">HRchive</p>
              <p className="footer-system-description">
                The agency's digital records and document archiving system,
                designed to manage and preserve employee records and important
                HR documents.
              </p>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <div className="footer-text">
            <p>
              © 2025 XYZ Government Agency. All administrative actions are
              logged and subject to audit.
            </p>
            <p className="font-semi">
              ABC, XYZ, Philippines, 1234 • 099 555 5555 • ABC@ttrc.doh.gov.ph
            </p>
          </div>
          <div className="access-label">
            <img alt="" className="size-3.5" src={`${A}/5e1f2.svg`} />
            <p>Restricted Access</p>
          </div>
        </div>
      </div>
    </footer>
  )
}
function StatCards({
  stats = recordStats,
  interactive = false,
  onStatClick,
}: {
  stats?: Stat[]
  interactive?: boolean
  onStatClick?: (label: string) => void
}) {
  return (
    <div className="stats">
      {stats.map(([label, value, icon, kind]) => {
        const Card = interactive ? "button" : "div"
        return (
          <Card
            className={`stat-card${interactive ? " stat-card-button" : ""}`}
            data-stat={label}
            key={label}
            onClick={interactive ? () => onStatClick?.(label) : undefined}
            {...(interactive ? { type: "button" as const } : {})}
          >
            <span className={`stat-icon ${kind}`}>
              <Icon file={icon} />
            </span>
            <span className="stat-copy">
              <small>{label}</small>
              <strong className={kind}>{value}</strong>
            </span>
          </Card>
        )
      })}
    </div>
  )
}
function ProfileList({
  selected,
  setSelected,
  search,
  setSearch,
}: {
  selected: string | null
  setSelected: (id: string) => void
  search: string
  setSearch: (value: string) => void
}) {
  const { profiles, loading, error, refresh } = useProfiles()
  const [pendingAction, setPendingAction] = useState<{
    mode: "approve" | "deactivate" | "reject" | "remove"
    row: Profile
  } | null>(null)
  const confirmDialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (
      pendingAction &&
      confirmDialogRef.current &&
      !confirmDialogRef.current.open
    )
      confirmDialogRef.current.showModal()
  }, [pendingAction])
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return profiles
    return profiles.filter((profile) =>
      `${profile.agency_employee_no} ${profile.full_name} ${profile.office} ${profile.email}`
        .toLowerCase()
        .includes(query),
    )
  }, [search, profiles])
  // Tanstack variables
  const features = tableFeatures({})
  // for backend
  // runAction updates profiles.status ("approved" | "rejected") by id, or deletes the row for "remove"
  // it calls refresh() after saving; the dialog only collects confirmation
  const runAction = async (
    mode: "approve" | "deactivate" | "reject" | "remove",
    row: Profile,
  ) => {
    const labels = {
      approve: { success: "Approved Successfully", error: "Approval failed" },
      deactivate: {
        success: "Deactivated Successfully",
        error: "Deactivation failed",
      },
      reject: { success: "Rejected Successfully", error: "Rejection failed" },
      remove: { success: "Removed Successfully", error: "Removal failed" },
    }
    const status = mode === "approve" ? "approved" : "rejected"
    const request = (async () => {
      const { error } =
        mode === "remove"
          ? await supabase.from("profiles").delete().eq("id", row.id)
          : await supabase.from("profiles").update({ status }).eq("id", row.id)
      if (error) throw error
      await refresh()
    })()
    toast.promise(request, {
      loading: "Loading...",
      success: labels[mode].success,
      error: (err) => `${labels[mode].error}: ${err.message}`,
    })
  }
  const handleApprove = (row: Profile) =>
    setPendingAction({
      mode: row.status.toLowerCase() === "approved" ? "deactivate" : "approve",
      row,
    })
  const handleReject = (row: Profile) =>
    setPendingAction({ mode: "reject", row })
  const handleRemove = (row: Profile) =>
    setPendingAction({ mode: "remove", row })
  const columns: Array<ColumnDef<typeof features, Profile>> = [
    {
      accessorKey: "full_name",
      header: "Employee",
      cell: (info) => (
        <PersonLine
          name={String(info.getValue() ?? "-")}
          id={String(info.row.original.agency_employee_no ?? "-")}
        />
      ),
    },
    {
      accessorKey: "office",
      header: "Office",
      cell: (info) => info.getValue(),
    },
    {
      accessorKey: "email",
      header: "Email",
      cell: (info) => info.getValue(),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: (info) => {
        const value = String(info.getValue() ?? "")
        return (
          <span className={`request-status capitalize ${value.toLowerCase()}`}>
            {value}
          </span>
        )
      },
    },
    {
      accessorKey: "role",
      header: "Role",
      cell: (info) => (
        <span className="role-tag">{String(info.getValue() ?? "-")}</span>
      ),
    },
    {
      accessorKey: "created_at",
      header: "Created at",
      cell: (info) =>
        new Date(String(info.getValue())).toLocaleDateString("en-PH", {
          year: "numeric",
          month: "short",
          day: "numeric",
        }),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const status = row.original.status.toLowerCase()
        return (
          <div className="admin-actions">
            {status === "pending" && (
              <button
                className="admin-btn admin-btn-warn"
                onClick={() => handleReject(row.original)}
                type="button"
              >
                Reject
              </button>
            )}
            <button
              className={`admin-btn ${
                status === "approved" ? "admin-btn-warn" : "admin-btn-approve"
              }`}
              onClick={() => handleApprove(row.original)}
              type="button"
            >
              {status === "approved"
                ? "Deactivate"
                : status === "rejected"
                  ? "Activate"
                  : "Approve"}
            </button>
            <button
              className="admin-btn admin-btn-danger"
              onClick={() => handleRemove(row.original)}
              type="button"
            >
              Remove
            </button>
          </div>
        )
      },
    },
  ]
  const table = useTable({
    key: "admin-table",
    features,
    columns,
    data: filtered,
  })
  return (
    <section className="card data-card sched-pane admin-card">
      <div className="data-title-row">
        <PanelTitle
          title="User Profiles"
          subtitle="View and manage portal accounts and their access."
        />
        <SearchInput
          className="table-search"
          value={search}
          onValueChange={setSearch}
          placeholder="Search profiles..."
        />
      </div>
      <div className="table-wrap admin-table">
        <table>
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th key={header.id}>
                    {header.isPlaceholder ? null : (
                      <table.FlexRender header={header} />
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className={selected === row.original.id ? "selected" : ""}
                onClick={() => setSelected(row.original.id)}
              >
                {row.getAllCells().map((cell) => (
                  <td key={cell.id}>
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {loading && <p className="empty">Loading profiles…</p>}
        {error && (
          <p role="alert" className="empty">
            {error}
          </p>
        )}
        {!loading && !error && filtered.length === 0 && (
          <p className="empty">No profiles match your search.</p>
        )}
      </div>
      <TablePagination
        label={`Showing ${filtered.length} of ${profiles.length} profiles`}
        pages={1}
      />
      <dialog
        className="shift-delete-dialog"
        ref={confirmDialogRef}
        aria-labelledby="admin-confirm-title"
        aria-describedby="admin-confirm-description"
        onClose={() => setPendingAction(null)}
      >
        <div
          className={`shift-delete-icon${
            pendingAction?.mode === "approve" ? " admin-confirm-icon" : ""
          }`}
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {pendingAction?.mode === "approve" ? (
              <path d="m5 12 4 4L19 6" />
            ) : pendingAction?.mode === "deactivate" ? (
              <path d="M8 12h8M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" />
            ) : pendingAction?.mode === "reject" ? (
              <path d="M18 6 6 18M6 6l12 12" />
            ) : (
              <path d="M3 6h18M19 6l-1 14H6L5 6M9 6V4h6v2M10 11v5M14 11v5" />
            )}
          </svg>
        </div>
        <h2 id="admin-confirm-title">
          {pendingAction?.mode === "remove"
            ? "Remove account?"
            : pendingAction?.mode === "reject"
              ? "Reject request?"
              : pendingAction?.mode === "deactivate"
                ? "Deactivate account?"
                : pendingAction?.row.status.toLowerCase() === "rejected"
                  ? "Activate account?"
                  : "Approve request?"}
        </h2>
        <p id="admin-confirm-description">
          {!pendingAction
            ? "Choose an action."
            : pendingAction.mode === "remove"
              ? `Remove account with email, ${pendingAction.row.email}, of employee, ${pendingAction.row.full_name}? This cannot be undone.`
              : pendingAction.mode === "reject"
                ? `Reject request with email, ${pendingAction.row.email}, of employee, ${pendingAction.row.full_name}?`
                : pendingAction.mode === "deactivate"
                  ? `Deactivate account with email, ${pendingAction.row.email}, of employee, ${pendingAction.row.full_name}?`
                  : pendingAction.row.status.toLowerCase() === "rejected"
                    ? `Activate account with email, ${pendingAction.row.email}, of employee, ${pendingAction.row.full_name}?`
                    : `Approve request with email, ${pendingAction.row.email}, of employee, ${pendingAction.row.full_name}?`}
        </p>
        <div className="shift-delete-actions">
          <button
            type="button"
            autoFocus
            onClick={() => confirmDialogRef.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            className={
              pendingAction?.mode === "approve"
                ? "admin-confirm-submit"
                : "shift-delete-confirm"
            }
            onClick={() => {
              if (!pendingAction) return
              const action = pendingAction
              confirmDialogRef.current?.close()
              void runAction(action.mode, action.row)
            }}
          >
            {pendingAction?.mode === "remove"
              ? "Remove"
              : pendingAction?.mode === "reject"
                ? "Reject"
                : pendingAction?.mode === "deactivate"
                  ? "Deactivate"
                  : pendingAction?.row.status.toLowerCase() === "rejected"
                    ? "Activate"
                    : "Approve"}
          </button>
        </div>
      </dialog>
    </section>
  )
}
type OfficeNode = Office & { children: OfficeNode[] }
// remove this once the offices table is implemented
const MOCK_OFFICES: Office[] = [
  {
    id: "1",
    code: "OD",
    name: "Office of the Director",
    parent_office_code: null,
    parent_office_name: null,
    head_employee: "Dr. A. Reyes",
    address: "TRC Main",
    created_at: "2025-01-01",
    updated_at: "2025-05-01",
    is_active: true,
  },
  {
    id: "2",
    code: "ADM",
    name: "Administrative Division",
    parent_office_code: "OD",
    parent_office_name: "Office of the Director",
    head_employee: "M. Santos",
    address: "TRC Main",
    created_at: "2025-01-02",
    updated_at: "2025-05-02",
    is_active: true,
  },
  {
    id: "3",
    code: "HR",
    name: "Human Resources Section",
    parent_office_code: "ADM",
    parent_office_name: "Administrative Division",
    head_employee: "L. Fernandez",
    address: "TRC Main",
    created_at: "2025-01-03",
    updated_at: "2025-05-03",
    is_active: true,
  },
  {
    id: "4",
    code: "REC",
    name: "Records Section",
    parent_office_code: "ADM",
    parent_office_name: "Administrative Division",
    head_employee: "J. Dela Cruz",
    address: "TRC Main",
    created_at: "2025-01-04",
    updated_at: "2025-05-04",
    is_active: true,
  },
  {
    id: "5",
    code: "MED",
    name: "Medical Services Division",
    parent_office_code: "OD",
    parent_office_name: "Office of the Director",
    head_employee: "Dr. R. Villanueva",
    address: "TRC Clinic",
    created_at: "2025-01-05",
    updated_at: "2025-05-05",
    is_active: true,
  },
  {
    id: "6",
    code: "NUR",
    name: "Nursing Section",
    parent_office_code: "MED",
    parent_office_name: "Medical Services Division",
    head_employee: "A. Ramos",
    address: "TRC Clinic",
    created_at: "2025-01-06",
    updated_at: "2025-05-06",
    is_active: true,
  },
  {
    id: "7",
    code: "PHA",
    name: "Pharmacy Section",
    parent_office_code: "MED",
    parent_office_name: "Medical Services Division",
    head_employee: "C. Villanueva",
    address: "TRC Clinic",
    created_at: "2025-01-07",
    updated_at: "2025-05-07",
    is_active: false,
  },
  {
    id: "8",
    code: "FIN",
    name: "Finance Division",
    parent_office_code: "OD",
    parent_office_name: "Office of the Director",
    head_employee: "R. Tamorio",
    address: "TRC Main",
    created_at: "2025-01-08",
    updated_at: "2025-05-08",
    is_active: true,
  },
  {
    id: "9",
    code: "FAC",
    name: "Facilities & Maintenance",
    parent_office_code: "OD",
    parent_office_name: "Office of the Director",
    head_employee: "P. Reyes",
    address: "TRC Main",
    created_at: "2025-01-09",
    updated_at: "2025-05-09",
    is_active: true,
  },
]
function buildOfficeTree(offices: Office[]): OfficeNode[] {
  const nodes = new Map<string, OfficeNode>()
  const kids = new Map<string, OfficeNode[]>()
  offices.forEach((o) => nodes.set(String(o.code), { ...o, children: [] }))
  offices.forEach((o) => {
    const code = String(o.code)
    const parent = o.parent_office_code ? String(o.parent_office_code) : ""
    const key =
      !parent || parent === code || !nodes.has(parent) ? "__root__" : parent
    kids.set(key, [...(kids.get(key) ?? []), nodes.get(code)!])
  })
  const attach = (list: OfficeNode[], seen = new Set<string>()) => {
    list.forEach((n) => {
      if (seen.has(String(n.code))) return // cycle guard
      seen.add(String(n.code))
      n.children = kids.get(String(n.code)) ?? []
      attach(n.children, seen)
    })
  }
  const roots = kids.get("__root__") ?? []
  attach(roots)
  return roots
}
function filterOfficeTree(nodes: OfficeNode[], query: string): OfficeNode[] {
  return nodes.flatMap((node) => {
    const matches = `${node.code} ${node.name}`.toLowerCase().includes(query)
    if (matches) return [node]
    const children = filterOfficeTree(node.children, query)
    return children.length ? [{ ...node, children }] : []
  })
}
function collectParentCodes(nodes: OfficeNode[]): string[] {
  return nodes.flatMap((node) =>
    node.children.length
      ? [String(node.code), ...collectParentCodes(node.children)]
      : [],
  )
}
function OfficeTreeNode({
  node,
  expanded,
  onToggle,
  selected,
  onSelect,
  forceOpen,
}: {
  node: OfficeNode
  expanded: Set<string>
  onToggle: (code: string) => void
  selected: string | null
  onSelect: (id: string) => void
  forceOpen: boolean
}) {
  const hasChildren = node.children.length > 0
  const code = String(node.code)
  const manualOpen = expanded.has(code)
  const open = forceOpen || manualOpen
  // When the user opens a branch, scroll so its children are visible
  const childrenRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(manualOpen)
  useEffect(() => {
    if (manualOpen && !wasOpen.current) {
      childrenRef.current?.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      })
    }
    wasOpen.current = manualOpen
  }, [manualOpen])
  return (
    <div className="office-node">
      <div
        className={`employee-row office-node-row ${
          selected === node.id ? "selected" : ""
        }`}
      >
        {hasChildren ? (
          <button
            type="button"
            className={`office-toggle ${open ? "open" : ""}`}
            aria-expanded={open}
            aria-label={open ? `Collapse ${node.name}` : `Expand ${node.name}`}
            title={open ? "Collapse sub-offices" : "Expand sub-offices"}
            onClick={() => onToggle(code)}
          >
            ›
          </button>
        ) : (
          <span className="office-toggle-spacer" />
        )}
        <button
          type="button"
          className="office-node-main"
          title="View department details"
          onClick={() => onSelect(node.id)}
        >
          <span className="employee-copy">
            <small>{node.code}</small>
            <strong>{node.name}</strong>
            <span>
              {hasChildren
                ? `${node.children.length} sub-office${
                    node.children.length > 1 ? "s" : ""
                  }`
                : (node.parent_office_name ?? "—")}
            </span>
          </span>
          <span className={`status ${node.is_active ? "" : "inactive"}`}>
            {node.is_active ? "Active" : "Inactive"}
          </span>
        </button>
        <button
          type="button"
          className="office-view-btn"
          title="View details"
          onClick={() => onSelect(node.id)}
        >
          Details ›
        </button>
      </div>
      {hasChildren && open && (
        <div className="office-children" ref={childrenRef}>
          {node.children.map((child) => (
            <OfficeTreeNode
              key={String(child.code)}
              node={child}
              expanded={expanded}
              onToggle={onToggle}
              selected={selected}
              onSelect={onSelect}
              forceOpen={forceOpen}
            />
          ))}
        </div>
      )}
    </div>
  )
}
function OfficeList({
  selected,
  setSelected,
  search,
  setSearch,
  expanded,
  onToggle,
  onSetExpanded,
  onAdd,
}: {
  selected: string | null
  setSelected: (id: string) => void
  search: string
  setSearch: (value: string) => void
  expanded: Set<string>
  onToggle: (code: string) => void
  onSetExpanded: (next: Set<string>) => void
  onAdd: () => void
}) {
  const { offices } = useOffices()
  const live = offices ?? []
  const source = live.length ? live : MOCK_OFFICES
  const query = search.trim().toLowerCase()
  const tree = useMemo(() => buildOfficeTree(source), [source])
  const visible = useMemo(
    () => (query ? filterOfficeTree(tree, query) : tree),
    [tree, query],
  )
  const forceOpen = query !== ""
  return (
    <section className="employee-list office-list card">
      <div className="list-filters office-filters">
        <SearchInput
          value={search}
          onValueChange={setSearch}
          placeholder="Search by name or code..."
        />
        <div className="office-actions">
          <button
            type="button"
            className="office-expand-all"
            onClick={() => onSetExpanded(new Set(collectParentCodes(tree)))}
          >
            Expand all
          </button>
          <button
            type="button"
            className="office-expand-all"
            onClick={() => onSetExpanded(new Set())}
          >
            Collapse all
          </button>
          <button
            type="button"
            className="office-expand-all office-add-btn"
            onClick={onAdd}
          >
            + Add Office
          </button>
        </div>
      </div>
      <p className="office-hint">
        Click <b>›</b> to expand or collapse sub-offices · Click a department
        name or <b>Details</b> to view its details
      </p>
      <div className="employee-rows">
        {visible.map((node) => (
          <OfficeTreeNode
            key={String(node.code)}
            node={node}
            expanded={expanded}
            onToggle={onToggle}
            selected={selected}
            onSelect={setSelected}
            forceOpen={forceOpen}
          />
        ))}
        {visible.length === 0 && (
          <p className="empty">No offices match your search.</p>
        )}
      </div>
    </section>
  )
}
function OfficeDetails({
  office,
  onBack,
}: {
  office: Office
  onBack: () => void
}) {
  const { offices, refresh, defaultAddress } = useOffices()
  const { employees } = useEmployees()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [parentOfficeId, setParentOfficeId] = useState("")
  const [headEmployeeId, setHeadEmployeeId] = useState("")
  const [isActive, setIsActive] = useState(office.is_active ? "true" : "false")
  const formId = "office-edit-form"
  const formatOfficeDate = (value: string) => {
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime())
      ? "—"
      : parsed.toLocaleString("en-PH", {
          timeZone: "Asia/Manila",
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })
  }
  const officeList = offices
  // office cant be its own parent or child of one of its own sub office
  const blocked = new Set<string>([String(office.code)])
  let grew = true
  while (grew) {
    grew = false
    for (const item of officeList) {
      const parent = item.parent_office_code
        ? String(item.parent_office_code)
        : ""
      if (parent && blocked.has(parent) && !blocked.has(String(item.code))) {
        blocked.add(String(item.code))
        grew = true
      }
    }
  }
  const parentOptions = officeList.filter(
    (item) => !blocked.has(String(item.code)),
  )
  const info = [
    ["656b4.svg", "Parent Office", office.parent_office_name ?? "-"],
    ["40bd9.svg", "Head", office.head_employee ?? "-"],
    ["40bd9.svg", "Address", office.address?.trim() || defaultAddress || "-"],
    ["8f4bb.svg", "Created at", formatOfficeDate(office.created_at)],
    ["8bd69.svg", "Last updated at", formatOfficeDate(office.updated_at)],
    ["5c01a.svg", "Status", office.is_active ? "Active" : "Inactive"],
  ]
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    form.set("is_active", isActive)
    setError(null)
    setSaving(true)
    const { data, error: updateError } = await supabase
      .from("offices")
      .update({
        name: text(form.get("name")),
        parent_office_id: text(form.get("parent_office_id")),
        head_employee_id: text(form.get("head_employee_id")),
        address: text(form.get("address")),
        is_active: form.get("is_active") === "true",
      })
      .eq("id", office.id)
      .select("id")
    setSaving(false)
    if (updateError) {
      console.error(updateError.code, updateError.message)
      setError(updateError.message)
      return
    }
    if (!data?.length) {
      setError(
        "Nothing was updated. You may not have permission, or the record no longer exists.",
      )
      return
    }
    await refresh()
    setEditing(false)
  }
  async function beginEdit() {
    setError(null)
    const { data, error: loadError } = await supabase
      .from("offices")
      .select("parent_office_id, head_employee_id")
      .eq("id", office.id)
      .single()
    if (loadError) {
      setError(loadError.message)
      return
    }
    setParentOfficeId(data.parent_office_id ?? "")
    setHeadEmployeeId(data.head_employee_id ?? "")
    setEditing(true)
  }
  return (
    <aside className="detail-card card">
      <form id={formId} hidden onSubmit={save} />
      <div className="detail-person">
        <div>
          <small>{office.code}</small>
          <strong>
            {office.name} <em>{office.is_active ? "Active" : "Inactive"}</em>
          </strong>
          <span>Last updated at · {formatOfficeDate(office.updated_at)}</span>
        </div>
        <div className="detail-actions">
          {editing ? (
            <>
              <button
                className="back-button"
                disabled={saving}
                onClick={() => {
                  setEditing(false)
                  setError(null)
                }}
                type="button"
              >
                Cancel
              </button>
              <button
                className="back-button primary"
                disabled={saving}
                form={formId}
                type="submit"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </>
          ) : (
            <>
              <button className="back-button" onClick={onBack} type="button">
                ‹ Back to list
              </button>
              <button className="back-button" onClick={beginEdit} type="button">
                Edit
              </button>
            </>
          )}
        </div>
      </div>
      <div className="detail-info">
        {editing ? (
          <>
            <div>
              <Icon file="8f4bb.svg" />
              <b>Name</b>
              <input
                aria-label="Office name"
                defaultValue={office.name}
                form={formId}
                name="name"
                placeholder="Enter office name"
                required
              />
            </div>
            <div>
              <Icon file="656b4.svg" />
              <b>Parent Office</b>
              <Dropdown
                aria-label="Parent office"
                value={parentOfficeId}
                onChange={(event) => setParentOfficeId(event.target.value)}
                name="parent_office_id"
                form={formId}
              >
                <option value="">None (top-level office)</option>
                {parentOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.code})
                  </option>
                ))}
              </Dropdown>
            </div>
            <div>
              <Icon file="40bd9.svg" />
              <b>Head</b>
              <Dropdown
                aria-label="Office head"
                value={headEmployeeId}
                onChange={(event) => setHeadEmployeeId(event.target.value)}
                name="head_employee_id"
                form={formId}
              >
                <option value="">None</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.name} ({employee.agency_employee_no})
                  </option>
                ))}
              </Dropdown>
            </div>
            <div>
              <Icon file="40bd9.svg" />
              <b>Address</b>
              <input
                aria-label="Address"
                defaultValue={office.address ?? ""}
                form={formId}
                name="address"
                placeholder="Enter address"
              />
            </div>
            <div>
              <Icon file="5c01a.svg" />
              <b>Status</b>
              <Dropdown
                aria-label="Status"
                value={isActive}
                onChange={(event) => setIsActive(event.target.value)}
                name="is_active"
              >
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </Dropdown>
            </div>
            {info.slice(3, 5).map(([icon, label, value]) => (
              <div key={label}>
                <Icon file={icon} />
                <b>{label}</b>
                <span>{value}</span>
              </div>
            ))}
            {error && (
              <p role="alert" className="edit-error">
                {error}
              </p>
            )}
          </>
        ) : (
          <>
            {info.map(([icon, label, value]) => (
              <div key={label}>
                <Icon file={icon} />
                <b>{label}</b>
                <span>{value}</span>
              </div>
            ))}
            {error && (
              <p role="alert" className="edit-error">
                {error}
              </p>
            )}
          </>
        )}
      </div>
      <OfficePositions officeId={office.id} />
    </aside>
  )
}
function OfficePositions({ officeId }: { officeId: string }) {
  const { positions, loading, error } = usePositions()
  const officePositions = positions
    .filter((position) => position.office_id === officeId)
    .sort(
      (a, b) =>
        Number(b.is_active) - Number(a.is_active) ||
        a.title.localeCompare(b.title),
    )
  return (
    <>
      <div className="linked-title">
        Positions under this office <b>{officePositions.length}</b>
      </div>
      <div className="documents office-positions">
        {loading && <p className="empty">Loading positions…</p>}
        {error && (
          <p className="empty" role="alert">
            {error}
          </p>
        )}
        {!loading &&
          !error &&
          officePositions.map((position) => (
            <div key={position.id}>
              <span className="doc-icon">
                <Icon file="employee-details/briefcase-business.svg" />
              </span>
              <span>
                <strong>{position.title}</strong>
                <small>
                  Item No. {position.item_number ?? "—"} · Salary Grade{" "}
                  {position.salary_grade ?? "—"}
                </small>
              </span>
              <span
                className={`status ${position.is_active ? "" : "inactive"}`}
              >
                {position.is_active ? "Active" : "Inactive"}
              </span>
            </div>
          ))}
        {!loading && !error && officePositions.length === 0 && (
          <p className="empty">No positions are assigned to this office.</p>
        )}
      </div>
    </>
  )
}
function AddOffice({ onClose }: { onClose: () => void }) {
  const { offices, refresh } = useOffices()
  const { employees } = useEmployees()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const live = offices ?? []
  const officeList = live.length ? live : MOCK_OFFICES
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const code = text(form.get("code"))?.toUpperCase()
    const name = text(form.get("name"))
    setError(null)
    if (!code || !name) {
      setError("Office code and name are required.")
      return
    }
    if (
      officeList.some(
        (item) => String(item.code).toLowerCase() === code.toLowerCase(),
      )
    ) {
      setError(`Office code ${code} already exists.`)
      return
    }
    setSaving(true)
    const { error: insertError } = await supabase.from("offices").insert({
      code,
      name,
      parent_office_id: text(form.get("parent_office_id")),
      head_employee_id: text(form.get("head_employee_id")),
      address: text(form.get("address")),
      is_active: form.get("is_active") === "true",
    })
    setSaving(false)
    if (insertError) {
      console.error(insertError.code, insertError.message)
      setError(insertError.message)
      return
    }
    await refresh()
    onClose()
  }
  return (
    <form className="employee-form card office-add-form" onSubmit={submit}>
      <FormSection title="Add Office" icon="team-svgrepo-com.svg">
        <Field name="code" label="Office Code*" placeholder="e.g. HR" />
        <label>
          <span>Parent Office</span>
          <Dropdown name="parent_office_id" defaultValue="">
            <option value="">None (top-level office)</option>
            {officeList.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.code})
              </option>
            ))}
          </Dropdown>
        </label>
        <label>
          <span>Status*</span>
          <Dropdown name="is_active" defaultValue="true" required>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Dropdown>
        </label>
        <Field
          name="name"
          label="Office Name*"
          placeholder="Enter office name"
          wide
        />
        <label className="wide">
          <span>Office Head</span>
          <Dropdown name="head_employee_id" defaultValue="">
            <option value="">None</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.name} ({employee.agency_employee_no})
              </option>
            ))}
          </Dropdown>
        </label>
        <Field
          name="address"
          label="Address"
          placeholder="Enter address"
          wide
        />
      </FormSection>
      <div className="form-actions">
        <button disabled={saving} onClick={onClose} type="button">
          Cancel
        </button>
        <button className="primary" disabled={saving} type="submit">
          <Icon file="229e1.svg" /> {saving ? "Saving..." : "Save Office"}
        </button>
      </div>
      {error && (
        <div role="alert" className="text-sm text-red-600">
          {error}
        </div>
      )}
    </form>
  )
}
const departmentOptions = [
  "All Departments",
  "Medical Services",
  "Administrative",
]
function DepartmentFilter({
  value,
  onChange,
  options = departmentOptions,
}: {
  value: string
  onChange: (value: string) => void
  options?: string[]
}) {
  return (
    <Dropdown
      aria-label="Department"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </Dropdown>
  )
}
function EmployeeAvatar({
  employee,
  large = false,
}: {
  employee: Employee
  large?: boolean
}) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    if (!employee.photo_path) {
      setUrl(null)
      return
    }
    supabase.storage
      .from("employee-documents")
      .createSignedUrl(employee.photo_path, 3600)
      .then(({ data }) => {
        if (active) setUrl(data?.signedUrl ?? null)
      })
    return () => {
      active = false
    }
  }, [employee.photo_path])
  return (
    <span className={`avatar${large ? " large" : ""}`}>
      {url ? (
        <img
          className="size-full rounded-full object-cover"
          src={url}
          alt={`${employee.name} profile`}
        />
      ) : (
        <Icon file="employee-records/user-round.svg" />
      )}
    </span>
  )
}
function EmployeeList({
  selected,
  setSelected,
  search,
  setSearch,
  onAdd,
  initialFilter = "all",
  initialDepartment = "All Departments",
  onClearFilter,
}: {
  selected: string | null
  setSelected: (id: string) => void
  search: string
  setSearch: (value: string) => void
  onAdd: () => void
  initialFilter?: EmployeeFilter
  initialDepartment?: string
  onClearFilter?: () => void
}) {
  const { employees, loading, error } = useEmployees()
  const [documentCounts, setDocumentCounts] = useState<Record<string, number>>(
    {},
  )
  const [documentLabels, setDocumentLabels] =
    useState<Record<string, string[]>>({})
  const [documentsLoading, setDocumentsLoading] = useState(true)
  const loadDocumentCounts = async () => {
    const [documentsResult, typesResult] = await Promise.all([
      supabase
        .from("employee_documents")
        .select("employee_id, document_type_id, file_path")
        .is("archived_at", null)
        .is("archived_by", null),
      supabase.from("document_types").select("id, name"),
    ])
    if (documentsResult.error || typesResult.error) {
      setDocumentsLoading(false)
      return
    }
    const counts: Record<string, number> = {}
    const types = new Map(
      (typesResult.data ?? []).map((type) => [type.id, type.name]),
    )
    const labels: Record<string, string[]> = {}
    for (const row of documentsResult.data ?? []) {
      counts[row.employee_id] = (counts[row.employee_id] ?? 0) + 1
      const label =
        row.file_path
          ?.split("/")
          .pop()
          ?.replace(/^[0-9a-f-]+_[a-f0-9]{12}_/, "") ??
        types.get(row.document_type_id) ??
        "Document"
      ;(labels[row.employee_id] ??= []).push(label)
    }
    setDocumentCounts(counts)
    setDocumentLabels(labels)
    setDocumentsLoading(false)
  }
  useEffect(() => {
    void loadDocumentCounts()
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void loadDocumentCounts()
    }
    window.addEventListener("focus", refreshWhenVisible)
    document.addEventListener("visibilitychange", refreshWhenVisible)
    return () => {
      window.removeEventListener("focus", refreshWhenVisible)
      document.removeEventListener("visibilitychange", refreshWhenVisible)
    }
  }, [])
  const [recordFilter, setRecordFilter] =
    useState<EmployeeFilter>(initialFilter)
  const [department, setDepartment] = useState(initialDepartment)
  // for backend
  // department choices come from the already-loaded employees (useEmployees -> employees table)
  // no new Supabase query is needed for this filter
  const departmentChoices = [
    "All Departments",
    ...Array.from(
      new Set([
        ...employees.map((employee) => employee.office_name).filter(Boolean),
        ...(department !== "All Departments" ? [department] : []),
      ]),
    ).sort(),
  ]
  const rowsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const rows = rowsRef.current
    if (!rows) return
    const alignScrollbar = () => {
      rows.style.setProperty(
        "--employee-scrollbar-width",
        `${rows.offsetWidth - rows.clientWidth}px`,
      )
    }
    const observer = new ResizeObserver(alignScrollbar)
    observer.observe(rows)
    alignScrollbar()
    return () => observer.disconnect()
  }, [])
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return employees.filter(
      (employee) =>
        matchesEmployeeFilter(employee, recordFilter) &&
        (department === "All Departments" ||
          employee.office_name === department) &&
        `${employee.agency_employee_no} ${employee.name} ${employee.office_name}`
          .toLowerCase()
          .includes(query),
    )
  }, [search, employees, department, recordFilter])
  return (
    <section className="employee-list employee-record-list card">
      {recordFilter !== "all" && (
        <div className="dash-metric-notice">
          <span>
            {employeeFilterLabels[recordFilter]} · {filtered.length} records
          </span>
          <button
            type="button"
            className="dash-link"
            onClick={() => {
              setRecordFilter("all")
              onClearFilter?.()
            }}
          >
            Show all employees
          </button>
        </div>
      )}
      <div className="list-filters office-filters">
        <SearchInput
          value={search}
          onValueChange={setSearch}
          placeholder="Search by name, ID, or department..."
        />
        <div className="office-actions">
          <DepartmentFilter
            value={department}
            onChange={setDepartment}
            options={departmentChoices}
          />
          <button
            type="button"
            className="office-expand-all office-add-btn"
            onClick={onAdd}
          >
            + Add Employee
          </button>
        </div>
      </div>
      <div className="employee-rows" ref={rowsRef}>
        {loading && <p className="empty">Loading employees…</p>}
        {error && (
          <p role="alert" className="empty">
            {error}
          </p>
        )}
        {filtered.map((employee) => (
          <button
            key={employee.id}
            className={`employee-row ${
              selected === employee.id ? "selected" : ""
            }`}
            onClick={() => setSelected(employee.id)}
            type="button"
          >
            <EmployeeAvatar employee={employee} />
            <span className="employee-copy">
              <small>{employee.agency_employee_no}</small>
              <strong>{employee.name}</strong>
              <span>
                {employee.office_name} · {employee.position}
              </span>
              <small>
                {documentsLoading
                  ? "Loading attached documents…"
                  : documentCounts[employee.id]
                    ? `Attached: ${(documentLabels[employee.id] ?? []).slice(0, 3).join(", ")}${
                        documentCounts[employee.id] > 3
                          ? ` +${documentCounts[employee.id] - 3} more`
                          : ""
                      }`
                    : "No attached documents"}
              </small>
            </span>
            <span className="status">{formatStatusLabel(employee.status)}</span>
            <b className="chevron">›</b>
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="empty">No employees match your search.</p>
        )}
      </div>
    </section>
  )
}

function AttachedDocuments({
  employeeId,
  owner,
}: {
  employeeId: string
  owner: string
}) {
  const [docs, setDocs] = useState<DocumentRow[]>([])

  const [error, setError] = useState("")

  const load = async () => {
    const { data, error: queryError } = await supabase
      .from("employee_documents")
      .select("*")
      .eq("employee_id", employeeId)
      .is("archived_at", null)
      .is("archived_by", null)
      .order("created_at", { ascending: false })

    if (queryError) {
      setError(queryError.message)
      return
    }

    const rows = await Promise.all(
      (data ?? []).map(async (doc: any) => {
        const path = doc.file_path as string | null

        const signed = path
          ? await supabase.storage
              .from("employee-documents")
              .createSignedUrl(path, 300)
          : null

        return {
          ...doc,
          name:
            path
              ?.split("/")
              .pop()
              ?.replace(/^[0-9a-f-]+_[a-f0-9]{12}_/, "") ?? "Document record",
          employee: owner,
          department: "",
          type: "",
          url: signed?.data?.signedUrl,
        } as DocumentRow
      }),
    )

    setDocs(rows)
  }

  useEffect(() => {
    void load()
  }, [employeeId])

  const archive = async (doc: DocumentRow) => {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setError("Unable to identify the current user.")
      return
    }

    const { error: updateError } = await supabase
      .from("employee_documents")
      .update({ archived_at: new Date().toISOString(), archived_by: user.id })

      .eq("id", doc.id)
      .is("archived_at", null)
      .is("archived_by", null)

    if (updateError) setError(updateError.message)
    else await load()
  }

  return (
    <>
      <div className="linked-title">
        Attached Documents <b>{docs.length}</b>
      </div>
      <div className="documents">
        {docs.map((doc) => (
          <div key={doc.id}>
            <span className="doc-icon">
              <Icon file="add-employee/file-text.svg" />
            </span>
            <span>
              <strong>{doc.name}</strong>
              <small>
                Uploaded on {new Date(doc.created_at).toLocaleDateString()}
              </small>
            </span>
            <button
              onClick={() =>
                doc.url && window.open(doc.url, "_blank", "noopener,noreferrer")
              }
              type="button"
              disabled={!doc.url}
            >
              <Icon file="employee-details/eye.svg" /> View
            </button>
            <button onClick={() => void archive(doc)} type="button">
              <Icon file="employee-details/trash-2.svg" /> Remove
            </button>
          </div>
        ))}
        {error && (
          <p role="alert" className="edit-error">
            {error}
          </p>
        )}
        {!docs.length && !error && (
          <p className="empty">No attached documents.</p>
        )}
      </div>
    </>
  )
}

function EmployeeDetails({
  employee,
  onBack,
  onEdit,
}: {
  employee: Employee
  onBack: () => void
  onEdit: () => void
}) {
  const { refresh } = useEmployees()
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [removeRequested, setRemoveRequested] = useState(false)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const removeDialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    let active = true

    if (!employee.photo_path) {
      setPhotoUrl(null)
      return
    }

    supabase.storage
      .from("employee-documents")
      .createSignedUrl(employee.photo_path, 3600)
      .then(({ data }) => {
        if (active) setPhotoUrl(data?.signedUrl ?? null)
      })

    return () => {
      active = false
    }
  }, [employee.photo_path])

  useEffect(() => {
    if (
      removeRequested &&
      removeDialogRef.current &&
      !removeDialogRef.current.open
    )
      removeDialogRef.current.showModal()
  }, [removeRequested])

  // for backend
  // deletes from employees by id
  // employee_directory is a view, so the write goes to employees

  async function remove() {
    setError(null)
    setRemoving(true)
    const { data, error: deleteError } = await supabase
      .from("employees")
      .delete()
      .eq("id", employee.id)
      .select("id")
    setRemoving(false)

    if (deleteError) {
      console.error(deleteError.code, deleteError.message)
      setError(deleteError.message)
      return
    }

    if (!data?.length) {
      setError(
        "Nothing was removed. You may not have permission, or the record no longer exists.",
      )
      return
    }

    await refresh()
    removeDialogRef.current?.close()
    onBack()
  }

  const detailValue = (value: string | number | boolean | null | undefined) =>
    value === null || value === undefined || value === "" ? "—" : String(value)
  type DetailField = readonly [string, string, string | number | boolean | null | undefined]

  const groups: { title: string; fields: DetailField[] }[] = [
    {
      title: "Personal Information",
      fields: [
        [
          "employee-details/badge-check.svg",
          "Agency Employee No.",
          employee.agency_employee_no,
        ],

        [
          "employee-details/badge-check.svg",
          "Full Name",
          [
            employee.first_name,
            employee.middle_name,
            employee.surname,
            employee.name_extension,
          ]
            .filter(Boolean)
            .join(" "),
        ],
        ["employee-details/badge-check.svg", "Birth Date", employee.birth_date],
        [
          "employee-details/building-2.svg",
          "Birth Place",
          employee.birth_place,
        ],
        ["employee-details/badge-check.svg", "Sex", employee.sex],
        [
          "employee-details/badge-check.svg",
          "Civil Status",
          employee.civil_status,
        ],
        [
          "employee-details/badge-check.svg",
          "Other Civil Status",
          employee.civil_status_other,
        ],
        ["employee-details/badge-check.svg", "Height (m)", employee.height_m],
        ["employee-details/badge-check.svg", "Weight (kg)", employee.weight_kg],
        ["employee-details/badge-check.svg", "Blood Type", employee.blood_type],
      ],
    },
    {
      title: "Contact Information",
      fields: [
        ["employee-details/phone.svg", "Telephone No.", employee.telephone_no],
        ["employee-details/phone.svg", "Mobile No.", employee.mobile_no],
        ["employee-details/mail.svg", "Email", employee.email],
      ],
    },

    {
      title: "Government Identifiers",
      fields: [
        [
          "employee-details/badge-check.svg",
          "GSIS ID No.",
          employee.gsis_id_no,
        ],
        [
          "employee-details/badge-check.svg",
          "Pag-IBIG ID No.",
          employee.pagibig_id_no,
        ],
        [
          "employee-details/badge-check.svg",
          "PhilHealth No.",
          employee.philhealth_no,
        ],
        ["employee-details/badge-check.svg", "SSS No.", employee.sss_no],
        ["employee-details/badge-check.svg", "TIN", employee.tin],
        ["employee-details/badge-check.svg", "UMID No.", employee.umid_no],
        [
          "employee-details/badge-check.svg",
          "PhilSys No.",
          employee.philsys_no,
        ],
      ],
    },

    {
      title: "Citizenship",
      fields: [
        [
          "employee-details/badge-check.svg",
          "Citizenship",
          employee.citizenship,
        ],
        [
          "employee-details/badge-check.svg",
          "Dual Citizen",
          employee.is_dual_citizen ? "Yes" : "No",
        ],
        [
          "employee-details/badge-check.svg",
          "Citizenship Basis",
          employee.dual_citizenship_basis,
        ],
        [
          "employee-details/badge-check.svg",
          "Citizenship Country",
          employee.dual_citizenship_country,
        ],
      ],
    },

    {
      title: "Employment and Assignment",
      fields: [
        ["employee-details/building-2.svg", "Office", employee.office_name],
        [
          "employee-details/briefcase-business.svg",
          "Position",
          employee.position,
        ],
        [
          "employee-details/badge-check.svg",
          "Status",
          formatStatusLabel(employee.status),
        ],
        ["employee-details/badge-check.svg", "Date Hired", employee.date_hired],
        [
          "employee-details/badge-check.svg",
          "Date Separated",
          employee.date_separated,
        ],
      ],
    },
  ]

  return (
    <aside className="detail-card employee-detail-card card">
      <dialog
        className="shift-delete-dialog"
        ref={removeDialogRef}
        aria-labelledby="employee-remove-title"
        aria-describedby="employee-remove-description"
        onClose={() => setRemoveRequested(false)}
      >
        <div className="shift-delete-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 6h18M19 6l-1 14H6L5 6M9 6V4h6v2M10 11v5M14 11v5" />
          </svg>
        </div>
        <h2 id="employee-remove-title">Remove employee?</h2>
        <p id="employee-remove-description">
          Remove <strong>{employee.name}</strong> ({employee.agency_employee_no}
          )? This cannot be undone.
        </p>
        {error && (
          <p role="alert" className="admin-confirm-error">
            {error}
          </p>
        )}
        <div className="shift-delete-actions">
          <button
            type="button"
            autoFocus
            disabled={removing}
            onClick={() => removeDialogRef.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            className="shift-delete-confirm"
            disabled={removing}
            onClick={remove}
          >
            {removing ? "Removing…" : "Remove"}
          </button>
        </div>
      </dialog>
      <div className="detail-person">
        <span className="avatar large">
          {photoUrl ? (
            <img
              className="size-full rounded-full object-cover"
              src={photoUrl}
              alt={`${employee.name} profile`}
            />
          ) : (
            <Icon file="add-employee/user-round-muted.svg" />
          )}
        </span>
        <div>
          <small>{employee.agency_employee_no}</small>
          <strong>
            {employee.name} <em>{formatStatusLabel(employee.status)}</em>
          </strong>
          <span>
            {employee.position} · {employee.office_name}
          </span>
        </div>
        <div className="detail-actions">
          <button className="back-button" onClick={onBack} type="button">
            <Icon file="employee-details/chevron-left.svg" /> Back to list
          </button>
          <button className="back-button" onClick={onEdit} type="button">
            Edit
          </button>
          <button
            className="back-button danger"
            onClick={() => setRemoveRequested(true)}
            type="button"
          >
            Remove
          </button>
        </div>
      </div>
      <div className="detail-info">
        {groups.map((group) => (
          <details className="employee-detail-group" key={group.title}>
            <summary>{group.title}</summary>
            <div className="employee-detail-fields">
              {group.fields.map(([icon, label, value]) => (
                <div key={label}>
                  <Icon file={icon} />
                  <b>{label}</b>
                  <span>{detailValue(value)}</span>
                </div>
              ))}
            </div>
          </details>
        ))}
        {error && (
          <p role="alert" className="edit-error">
            {error}
          </p>
        )}
      </div>
      <AttachedDocuments
        key={employee.id}
        employeeId={employee.id}
        owner={employee.name}
      />
    </aside>
  )
}

function RecordsTabPage({
  initialSelected = null,
  initialTab = "employees",
  initialSearch = "",
  initialFilter = "all",
  initialDepartment = "All Departments",
  onTabChange,
  onFilterChange,
}: {
  initialSelected?: string | null
  initialTab?: RecordsTab
  initialSearch?: string
  initialFilter?: EmployeeFilter
  initialDepartment?: string
  onTabChange?: (tab: RecordsTab) => void
  onFilterChange?: (filter: EmployeeFilter) => void
}) {
  const [tab, setTab] = useState<RecordsTab>(initialTab)

  const selectTab = (next: RecordsTab) => {
    setTab(next)
    onTabChange?.(next)
  }

  return (
    <div className="page-wrap employee-records-page">
      <div className="page-heading compact">
        <div>
          <h1>Employee Records Management</h1>
        </div>
      </div>
      <div className="tablist" role="tablist">
        {recordsTabs.map((item) => (
          <button
            aria-selected={tab === item.id}
            className={tab === item.id ? "active" : ""}
            key={item.id}
            onClick={() => selectTab(item.id)}
            role="tab"
          >
            <Icon file={item.icon} />
            {item.label}
          </button>
        ))}
      </div>
      {tab === "employees" && (
        <EmployeeRecordsPage
          key={initialSelected ?? "employees"}
          initialSelected={initialSelected}
          initialSearch={initialSearch}
          initialFilter={initialFilter}
          initialDepartment={initialDepartment}
          onFilterChange={onFilterChange}
        />
      )}
      {tab === "offices" && <OfficesRecordsPage />}
      {tab === "positions" && <PositionsRecordsPage />}
    </div>
  )
}

function EmployeeRecordsPage({
  initialSelected = null,
  initialSearch = "",
  initialFilter = "all",
  initialDepartment = "All Departments",
  onFilterChange,
}: {
  initialSelected?: string | null
  initialSearch?: string
  initialFilter?: EmployeeFilter
  initialDepartment?: string
  onFilterChange?: (filter: EmployeeFilter) => void
}) {
  const { employees } = useEmployees()
  const [selected, setSelected] = useState<string | null>(initialSelected)
  const [search, setSearch] = useState(initialSearch)

  useEffect(() => {
    setSearch(initialSearch)
  }, [initialSearch])

  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(false)
  const employee = employees.find((item) => item.id === selected)

  return (
    <div className="records-page">
      {/* Deprecated Employ*/}
      {/* <div className="page-heading"> */}
      {/*   <div> */}
      {/*     <h1>Employee Records</h1> */}
      {/*     <p> */}
      {/*       View and manage employee information and documents in a centralized */}
      {/*       system. */}
      {/*     </p> */}
      {/*   </div> */}
      {/*   {employee && ( */}
      {/*     <div className="heading-meta"> */}
      {/*       <span> */}
      {/*         Office <b>{employee.office_name}</b> */}
      {/*       </span> */}
      {/*       <span> */}
      {/*         Position <b>{employee.position}</b> */}
      {/*       </span> */}
      {/*     </div> */}
      {/*   )} */}
      {/* </div> */}
      {adding || (editing && employee) ? (
        <AddEmployee
          employee={editing ? employee : null}
          onClose={() => {
            setAdding(false)
            setEditing(false)
          }}
        />
      ) : employee ? (
        <EmployeeDetails
          employee={employee}
          onBack={() => setSelected(null)}
          onEdit={() => setEditing(true)}
        />
      ) : (
        <div className="records-grid">
          <EmployeeList
            selected={selected}
            setSelected={setSelected}
            search={search}
            setSearch={setSearch}
            onAdd={() => setAdding(true)}
            initialFilter={initialFilter}
            initialDepartment={initialDepartment}
            onClearFilter={() => onFilterChange?.("all")}
          />
        </div>
      )}
    </div>
  )
}

function OfficesRecordsPage() {
  const { offices } = useOffices()
  const live = offices ?? []
  const source = live.length ? live : MOCK_OFFICES
  const [selected, setSelected] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const [adding, setAdding] = useState(false)
  const office = source.find((item) => item.id === selected)

  const toggleOffice = (code: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(code)) next.delete(code)
      else next.add(code)

      return next
    })
  }

  return (
    <div className="records-page">
      {adding ? (
        <AddOffice onClose={() => setAdding(false)} />
      ) : office ? (
        <OfficeDetails office={office} onBack={() => setSelected(null)} />
      ) : (
        <div className="records-grid">
          <OfficeList
            selected={selected}
            setSelected={setSelected}
            search={search}
            setSearch={setSearch}
            expanded={expanded}
            onToggle={toggleOffice}
            onSetExpanded={setExpanded}
            onAdd={() => setAdding(true)}
          />
        </div>
      )}
    </div>
  )
}

function PositionForm({
  position,
  onClose,
}: {
  position: Position | null
  onClose: () => void
}) {
  const { refresh } = usePositions()
  const { offices } = useOffices()
  const officeList = offices ?? []
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // for backend
  // insert/update positions: item_number, title, salary_grade, office_id, is_active
  // edit mode also writes updated_at. Duplicate item_number returns 23505
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = text(form.get("title"))
    const grade = num(form.get("salary_grade"))

    if (!title) {
      setError("Position title is required.")
      return
    }

    if (
      grade !== null &&
      (!Number.isInteger(grade) || grade < 1 || grade > 33)
    ) {
      setError("Salary grade must be a whole number from 1 to 33.")
      return
    }

    const values = {
      item_number: text(form.get("item_number")),
      title,
      salary_grade: grade,
      office_id: text(form.get("office_id")),
      is_active: form.get("is_active") === "true",
    }

    setError(null)

    setSaving(true)

    const { data, error: saveError } = position
      ? await supabase
          .from("positions")
          .update({ ...values, updated_at: new Date().toISOString() })
          .eq("id", position.id)
          .select("id")
      : await supabase.from("positions").insert(values).select("id")

    setSaving(false)

    if (saveError) {
      console.error(saveError.code, saveError.message)

      setError(
        saveError.code === "23505"
          ? "That item number is already used by another position."
          : saveError.message,
      )
      return
    }

    if (!data?.length) {
      setError("Nothing was saved. You may not have permission.")
      return
    }

    await refresh()

    onClose()
  }

  return (
    <form className="employee-form card office-add-form" onSubmit={submit}>
      <FormSection
        title={position ? "Edit Position" : "Add Position"}
        icon="ac5b0.svg"
      >
        <Field
          name="title"
          label="Position Title*"
          placeholder="e.g. Head of Accounting"
          defaultValue={position?.title}
          wide
        />
        <Field
          name="item_number"
          label="Item Number"
          placeholder="Enter item number"
          defaultValue={position?.item_number ?? ""}
        />
        <Field
          name="salary_grade"
          label="Salary Grade (1-33)"
          placeholder="e.g. 11"
          type="number"
          defaultValue={position?.salary_grade?.toString() ?? ""}
        />
        <label>
          <span>Status*</span>
          <Dropdown
            name="is_active"
            defaultValue={position?.is_active === false ? "false" : "true"}
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Dropdown>
        </label>
        <label className="wide">
          <span>Office</span>
          <Dropdown name="office_id" defaultValue={position?.office_id ?? ""}>
            <option value="">None (not tied to an office)</option>
            {officeList.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Dropdown>
        </label>
      </FormSection>
      <div className="form-actions">
        <button disabled={saving} onClick={onClose} type="button">
          Cancel
        </button>
        <button className="primary" disabled={saving} type="submit">
          <Icon file="229e1.svg" /> {saving ? "Saving..." : "Save Position"}
        </button>
      </div>
      {error && (
        <div role="alert" className="text-sm text-red-600">
          {error}
        </div>
      )}
    </form>
  )
}

function PositionsRecordsPage() {
  const { positions, loading, error } = usePositions()
  const { offices } = useOffices()
  const officeList = offices ?? []
  const [search, setSearch] = useState("")
  const [officeFilter, setOfficeFilter] = useState("")
  const [editing, setEditing] = useState<Position | "new" | null>(null)

  const officeName = (id: string | null) =>
    officeList.find((item) => item.id === id)?.name ?? "—"

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()

    return positions

      .filter(
        (p) =>
          (!officeFilter || p.office_id === officeFilter) &&
          (!query ||
            `${p.item_number ?? ""} ${p.title} ${officeName(p.office_id)}`
              .toLowerCase()
              .includes(query)),
      )

      .sort(
        (a, b) =>
          Number(b.is_active) - Number(a.is_active) ||
          a.title.localeCompare(b.title),
      )
  }, [positions, search, officeFilter, officeList])

  const [page, setPage] = useState(1)
  const pageSize = 8
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize)

  useEffect(() => {
    setPage(1)
  }, [search, officeFilter])

  if (editing) {
    return (
      <div className="records-page">
        <PositionForm
          position={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      </div>
    )
  }

  return (
    <div className="records-page">
      <section className="card data-card sched-pane positions-card">
        <div className="list-filters office-filters">
          <SearchInput
            value={search}
            onValueChange={setSearch}
            placeholder="Search positions..."
          />
          <div className="office-actions">
            <Dropdown
              aria-label="Filter by office"
              value={officeFilter}
              onChange={(event) => setOfficeFilter(event.target.value)}
            >
              <option value="">All Offices</option>
              {officeList.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Dropdown>
            <button
              type="button"
              className="office-expand-all office-add-btn"
              onClick={() => setEditing("new")}
            >
              + Add Position
            </button>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {["Item No.", "Title", "Office", "SG", "Status", "Actions"].map(
                  (heading) => (
                    <th key={heading}>{heading}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p.id}>
                  <td>{p.item_number ?? "—"}</td>
                  <td>{p.title}</td>
                  <td>{officeName(p.office_id)}</td>
                  <td>{p.salary_grade ?? "—"}</td>
                  <td>
                    <span className={`status ${p.is_active ? "" : "inactive"}`}>
                      {p.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <div className="admin-actions">
                      <button
                        className="admin-btn"
                        type="button"
                        onClick={() => setEditing(p)}
                      >
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && <p className="empty">Loading positions…</p>}
          {error && (
            <p role="alert" className="empty">
              {error}
            </p>
          )}
          {!loading && !error && filtered.length === 0 && (
            <p className="empty">No positions found.</p>
          )}
        </div>
        <TablePagination
          label={`Showing ${
            filtered.length ? (page - 1) * pageSize + 1 : 0
          }-${Math.min(page * pageSize, filtered.length)} of ${filtered.length} positions`}
          pages={pages}
          page={page}
          onPageChange={setPage}
        />
      </section>
    </div>
  )
}

function Field({
  label,
  placeholder,
  name,
  type = "text",
  wide = false,
  defaultValue,
  min,
  max,
  step,
}: {
  label: string
  placeholder: string
  name: string
  type?: string
  wide?: boolean
  defaultValue?: string
  min?: string
  max?: string
  step?: string
}) {
  const numberRef = useRef<HTMLInputElement>(null)

  if (name === "birth_date" && type === "date") {
    return (
      <DatePicker
        name={name}
        label={label}
        placeholder={placeholder}
        required={label.includes("*")}
        wide={wide}
        defaultValue={defaultValue}
      />
    )
  }

  if (name === "weight_kg" || name === "height_m") {
    const adjustWeight = (increase: boolean) => {
      const input = numberRef.current

      if (!input) return

      if (increase) input.stepUp()
      else input.stepDown()
      input.dispatchEvent(new Event("input", { bubbles: true }))
      input.dispatchEvent(new Event("change", { bubbles: true }))
      input.focus()
    }

    return (
      <div className={`select-field${wide ? " wide" : ""}`}>
        <span id={`${name}-label`}>{label}</span>
        <div className="weight-input-wrapper">
          <input
            ref={numberRef}
            aria-labelledby={`${name}-label`}
            name={name}
            type={type}
            placeholder={placeholder}
            defaultValue={defaultValue}
            min={min}
            max={max}
            step={step}
            required={label.includes("*")}
          />
          <div className="weight-stepper">
            {[true, false].map((increase) => (
              <button
                key={String(increase)}
                type="button"
                aria-label={`${increase ? "Increase" : "Decrease"} ${
                  name === "height_m" ? "height" : "weight"
                }`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => adjustWeight(increase)}
              >
                <svg
                  aria-hidden="true"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d={increase ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} />
                </svg>
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <label className={wide ? "wide" : ""}>
      <span>{label}</span>
      <input
        name={name}
        type={type}
        placeholder={placeholder}
        defaultValue={defaultValue}
        min={min}
        max={max}
        step={step}
        required={label.includes("*")}
      />
    </label>
  )
}

function SelectField({
  label,
  placeholder,
  name,
  options,
  wide = false,
  defaultValue = "",
}: {
  label: string
  placeholder: string
  name: string
  options: string[]
  wide?: boolean
  defaultValue?: string
}) {
  return (
    <div className={`select-field${wide ? " wide" : ""}`}>
      <span id={`${name}-label`}>{label}</span>
      <Dropdown
        id={name}
        aria-labelledby={`${name}-label`}
        name={name}
        defaultValue={defaultValue}
        required={label.includes("*")}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((option) => (
          <option key={option} value={option}>
            {["sex", "civil_status", "employee_status"].includes(name)
              ? option
                  .replace(/[_-]+/g, " ")
                  .replace(
                    /\b\w+/g,
                    (word) =>
                      word[0].toUpperCase() + word.slice(1).toLowerCase(),
                  )
              : option}
          </option>
        ))}
      </Dropdown>
    </div>
  )
}

function FormSection({
  title,
  icon,
  children,
}: {
  title: string
  icon: string
  children: ReactNode
}) {
  return (
    <section className="form-section">
      <h2>
        <Icon file={icon} />
        {title}
      </h2>
      <div className="field-grid">{children}</div>
    </section>
  )
}

function AddEmployee({
  onClose,
  employee = null,
}: {
  onClose: () => void
  employee?: Employee | null
}) {
  const { refresh } = useEmployees()
  const { offices } = useOffices()
  const { positions } = usePositions()
  const enums = useEnums()
  const [saved, setSaved] = useState(false)
  const [record, setRecord] =
    useState<Record<string, string | number | null> | null>(null)

  // for backend
  // loads the full employees row by id to prefill the edit form
  // employee_directory supplies the id, but the form fields live in employees
  useEffect(() => {
    if (!employee) return

    supabase
      .from("employees")
      .select("*")
      .eq("id", employee.id)
      .single()
      .then(({ data }) =>
        setRecord(data as Record<string, string | number | null> | null),
      )
  }, [employee])

  const initial = (key: string) =>
    record?.[key] == null ? "" : String(record[key])
  const [selectedPositionId, setSelectedPositionId] = useState("")

  const [selectedOfficeId, setSelectedOfficeId] = useState("")

  useEffect(() => {
    setSelectedPositionId(initial("position_id"))
    const savedOfficeId = initial("office_id")
    setSelectedOfficeId(
      offices.some((office) => office.id === savedOfficeId && office.is_active)
        ? savedOfficeId
        : "",
    )
  }, [record, offices])

  // for backend
  // profile_image owner = employee.id (or "draft" before saving)
  // required_document owner = `${employee.id}:${docName}`; replace fileStorage with Storage + files table
  const fileOwner = employee?.id ?? "draft"
  const [photo, setPhoto] = useState<File | null>(null)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)

  const removePhoto = () => {
    setPhoto(null)
    setPhotoUrl(null)
    setPhotoRemoved(true)
    setPhotoError(null)

    if (photoInputRef.current) photoInputRef.current.value = ""
  }

  const [photoRemoved, setPhotoRemoved] = useState(false)

  const changePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    if (!file) return

    if (
      !["image/png", "image/jpeg"].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setPhotoError("Supported formats: JPG, PNG (Max 2MB)")
      return
    }
    setPhotoError(null)
    setPhoto(file)
    setPhotoRemoved(false)
    setPhotoUrl(URL.createObjectURL(file))
  }

  const [documentTypes, setDocumentTypes] = useState<string[]>([])

  // for backend
  // required document names come from document_types where is_required = true
  // keeps Add Employee aligned with Document Management and employee_missing_documents
  useEffect(() => {
    supabase
      .from("document_types")
      .select("name")
      .eq("is_required", true)
      .order("name")
      .then(({ data }) =>
        setDocumentTypes((data ?? []).map((item) => String(item.name))),
      )
  }, [])

  const requiredDocs = useMemo(
    () =>
      documentTypes.length
        ? documentTypes
        : [
            "Resume",
            "Contract",
            "Certificate",
            "Medical License",
            "Government ID",
          ],

    [documentTypes],
  )

  const [uploadedDocs, setUploadedDocs] = useState<Record<string, StoredFile>>(
    {},
  )

  useEffect(() => {
    if (!employee) return

    if (record?.photo_path)
      supabase.storage
        .from("employee-documents")
        .createSignedUrl(String(record.photo_path), 3600)
        .then(({ data }) => setPhotoUrl(data?.signedUrl ?? null))

    Promise.all(
      requiredDocs.map((doc) =>
        fileStorage.list("required_document", `${employee.id}:${doc}`),
      ),
    ).then((groups) => {
      const next: Record<string, StoredFile> = {}
      groups.forEach((files, index) => {
        if (files[0]) next[requiredDocs[index]] = files[0]
      })
      setUploadedDocs(next)
    })
  }, [employee, record, requiredDocs])

  const [docError, setDocError] = useState<string | null>(null)

  const changeDoc = async (
    doc: string,
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const input = event.currentTarget
    const file = input.files?.[0]

    if (!file) return

    if (
      ![
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setDocError("PDF, DOC, DOCX (Max 5MB)")
      return
    }

    setDocError(null)

    const stored = await fileStorage.add(
      "required_document",
      `${fileOwner}:${doc}`,
      file,
    )

    setUploadedDocs((current) => ({ ...current, [doc]: stored }))
    input.value = ""
  }

  const removeDoc = async (doc: string) => {
    const target = uploadedDocs[doc]

    if (target)
      await fileStorage.remove(
        "required_document",
        `${fileOwner}:${doc}`,
        target.id,
      )

    setUploadedDocs((current) => {
      const next = { ...current }
      delete next[doc]
      return next
    })
    setDocError(null)
  }

  const [cancelRequested, setCancelRequested] = useState(false)
  const cancelDialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (
      cancelRequested &&
      cancelDialogRef.current &&
      !cancelDialogRef.current.open
    )
      cancelDialogRef.current.showModal()
  }, [cancelRequested])

  const [error, setError] = useState<string | null>(null)

  const [loading, setLoading] = useState(false)

  // for backend
  // insert/update employees with agency_employee_no, names, birth/contact fields,
  // employee_status, email, mobile_no, position_id
  // edit mode uses employee.id from employee_directory; confirm it maps to employees.id

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formE1 = event.currentTarget
    const form = new FormData(formE1)
    const optionalText = (name: string) => text(form.get(name)) || null
    const dualCitizen = form.get("is_dual_citizen") === "on"

    setError(null)
    setSaved(false)
    setLoading(true)

    const values = {
      agency_employee_no: text(form.get("agency_employee_no")),
      surname: text(form.get("surname")),
      first_name: text(form.get("first_name")),
      middle_name: optionalText("middle_name"),
      name_extension: optionalText("name_extension"),
      birth_date: date(form.get("birth_date")),
      birth_place: optionalText("birth_place"),
      sex: text(form.get("sex")),
      civil_status: text(form.get("civil_status")),
      civil_status_other:
        text(form.get("civil_status")) === "other"
          ? optionalText("civil_status_other")
          : null,
      height_m: num(form.get("height_m")),
      weight_kg: num(form.get("weight_kg")),
      blood_type: optionalText("blood_type"),
      gsis_id_no: optionalText("gsis_id_no"),
      pagibig_id_no: optionalText("pagibig_id_no"),
      philhealth_no: optionalText("philhealth_no"),
      sss_no: optionalText("sss_no"),
      philsys_no: optionalText("philsys_no"),
      tin: optionalText("tin"),
      umid_no: optionalText("umid_no"),
      citizenship: text(form.get("citizenship")) || "Filipino",
      is_dual_citizen: dualCitizen,
      dual_citizenship_basis: dualCitizen
        ? optionalText("dual_citizenship_basis")
        : null,
      dual_citizenship_country: dualCitizen
        ? optionalText("dual_citizenship_country")
        : null,
      telephone_no: optionalText("telephone_no"),
      employee_status: text(form.get("employee_status")) || "active",
      date_hired: optionalText("date_hired"),
      date_separated: optionalText("date_separated"),
      email: optionalText("email"),
      mobile_no: optionalText("mobile_no"),
      position_id: optionalText("position_id"),
      office_id: optionalText("office_id"),
      photo_path: photoRemoved ? null : initial("photo_path") || null,
    }

    const currentPositionId = initial("position_id")

    const selectedPosition = positions.find(
      (item) => item.id === values.position_id,
    )

    if (
      values.position_id &&
      (!selectedPosition ||
        (!selectedPosition.is_active &&
          values.position_id !== currentPositionId) ||
        (Boolean(selectedOfficeId) &&
          selectedPosition.office_id !== selectedOfficeId))
    ) {
      setLoading(false)
      setError("Choose an active position under the selected office.")
      return
    }

    let employeeId = employee?.id
    let saveError

    if (employee) {
      ;({
        error: saveError,
      } = await supabase.from("employees").update(values).eq("id", employee.id))
    } else {
      const result = await supabase
        .from("employees")
        .insert(values)
        .select("id")
        .single()
      saveError = result.error
      employeeId = result.data?.id
    }

    setLoading(false)

    if (saveError) {
      console.error(saveError.code, saveError.message)
      setError(saveError.message)
      return
    }

    if (employeeId && photo) {
      const path = `employee-photos/${employeeId}/${crypto.randomUUID()}.${
        photo.type === "image/png" ? "png" : "jpg"
      }`

      const { error: uploadError } = await supabase.storage
        .from("employee-documents")
        .upload(path, photo, { contentType: photo.type, upsert: false })

      if (uploadError) {
        setLoading(false)
        setError(uploadError.message)
        return
      }

      const { error: pathError } = await supabase
        .from("employees")
        .update({ photo_path: path })
        .eq("id", employeeId)

      if (pathError) {
        await supabase.storage.from("employee-documents").remove([path])
        setLoading(false)
        setError(pathError.message)
        return
      }

      const oldPath = initial("photo_path")

      if (oldPath)
        await supabase.storage.from("employee-documents").remove([oldPath])
    } else if (employee && photoRemoved && initial("photo_path")) {
      await supabase.storage
        .from("employee-documents")
        .remove([initial("photo_path")])
    }

    if (employee) onClose()
    else {
      formE1.reset()

      // for backend
      // draft files live under the "draft" owner; clear them after a successful add
      // replace fileStorage.remove with Supabase Storage deletes + files table cleanup
      for (const [doc, file] of Object.entries(uploadedDocs))
        await fileStorage.remove(
          "required_document",

          `${fileOwner}:${doc}`,

          file.id,
        )

      setPhoto(null)
      setPhotoRemoved(false)
      setPhotoUrl(null)
      setUploadedDocs({})
      setPhotoError(null)
      setDocError(null)
    }

    setSaved(true)
    await refresh()
  }

  return (
    <div className="page-wrap add-employee-page">
      <dialog
        className="shift-delete-dialog"
        ref={cancelDialogRef}
        aria-labelledby="employee-cancel-title"
        aria-describedby="employee-cancel-description"
        onClose={() => setCancelRequested(false)}
      >
        <div className="shift-delete-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 6h18M19 6l-1 14H6L5 6M9 6V4h6v2M10 11v5M14 11v5" />
          </svg>
        </div>
        <h2 id="employee-cancel-title">Discard unsaved changes?</h2>
        <p id="employee-cancel-description">
          Are you sure you want to close this form without saving? Any unsaved
          information will be lost.
        </p>
        <div className="shift-delete-actions">
          <button
            type="button"
            autoFocus
            onClick={() => cancelDialogRef.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            className="shift-delete-confirm"
            onClick={() => {
              cancelDialogRef.current?.close()
              onClose()
            }}
          >
            Discard
          </button>
        </div>
      </dialog>
      <div className="form-layout">
        <form
          key={record ? "loaded" : "loading"}
          className="employee-form card"
          onSubmit={submit}
        >
          <FormSection
            title="Basic Information"
            icon="employee-records/user-round.svg"
          >
            <Field
              name="agency_employee_no"
              label="Agency Employee Number*"
              placeholder="Enter agency employee number"
              defaultValue={initial("agency_employee_no")}
            />
            <Field
              name="first_name"
              label="First Name*"
              placeholder="Enter first name"
              defaultValue={initial("first_name")}
            />
            <Field
              name="surname"
              label="Last Name*"
              placeholder="Enter last name"
              defaultValue={initial("surname")}
            />
            <Field
              name="middle_name"
              label="Middle Name"
              placeholder="Enter middle name"
              defaultValue={initial("middle_name")}
            />
            <Field
              name="name_extension"
              label="Suffix"
              placeholder="Select suffix"
              defaultValue={initial("name_extension")}
            />
            <Field
              name="birth_date"
              label="Date of Birth*"
              placeholder="dd/mm/yyyy"
              type="date"
              defaultValue={initial("birth_date")}
            />
            <Field
              name="birth_place"
              label="Place of Birth"
              placeholder="Enter birthplace"
              defaultValue={initial("birth_place")}
            />
            <Field
              name="citizenship"
              label="Citizenship*"
              placeholder="Filipino"
              defaultValue={initial("citizenship") || "Filipino"}
            />
            <label className="checkbox-field">
              <span>Dual citizen</span>
              <input
                name="is_dual_citizen"
                type="checkbox"
                defaultChecked={initial("is_dual_citizen") === "true"}
              />
            </label>
            <SelectField
              name="dual_citizenship_basis"
              label="Dual citizenship basis"
              placeholder="Select basis"
              options={enums.citizenship_basis ?? []}
              defaultValue={initial("dual_citizenship_basis")}
            />
            <Field
              name="dual_citizenship_country"
              label="Dual citizenship country"
              placeholder="Enter country"
              defaultValue={initial("dual_citizenship_country")}
            />
            <SelectField
              name="sex"
              label="Sex at Birth*"
              placeholder="Select sex"
              options={enums.sex_type ?? []}
              defaultValue={initial("sex")}
            />
            <SelectField
              name="civil_status"
              label="Civil Status*"
              placeholder="Select civil status"
              options={enums.civil_status_type ?? []}
              defaultValue={initial("civil_status")}
            />
            <Field
              name="height_m"
              label="Height (m)"
              placeholder="Enter height in meters"
              type="number"
              defaultValue={initial("height_m")}
              min="0.50"
              max="2.80"
              step="0.01"
            />
            <Field
              name="weight_kg"
              label="Weight (kg)"
              placeholder="Enter weight in kilograms"
              type="number"
              defaultValue={initial("weight_kg")}
              min="0.01"
              step="0.01"
            />
            <SelectField
              name="blood_type"
              label="Blood Type"
              placeholder="Select blood type"
              options={enums.blood_type_enum ?? []}
              defaultValue={initial("blood_type")}
            />
            <Field
              name="civil_status_other"
              label="Other civil status"
              placeholder="Describe civil status"
              defaultValue={initial("civil_status_other")}
            />
            <Field
              name="gsis_id_no"
              label="GSIS ID number"
              placeholder="Enter GSIS ID number"
              defaultValue={initial("gsis_id_no")}
            />
            <Field
              name="pagibig_id_no"
              label="Pag-IBIG ID number"
              placeholder="Enter Pag-IBIG ID number"
              defaultValue={initial("pagibig_id_no")}
            />
            <Field
              name="philhealth_no"
              label="PhilHealth Number"
              placeholder="Enter PhilHealth number"
              defaultValue={initial("philhealth_no")}
            />
            <Field
              name="philsys_no"
              label="PhilSys Card Number (PCN)"
              placeholder="Enter PCN"
              defaultValue={initial("philsys_no")}
            />
            <Field
              name="tin"
              label="Tax Identification Number (TIN)"
              placeholder="Enter TIN"
              defaultValue={initial("tin")}
            />
            <Field
              name="sss_no"
              label="SSS Number"
              placeholder="Enter SSS number"
              defaultValue={initial("sss_no")}
            />
            <Field
              name="umid_no"
              label="UMID Number"
              placeholder="Enter UMID number"
              defaultValue={initial("umid_no")}
            />
            <SelectField
              name="employee_status"
              label="Employement Status"
              placeholder="Select employment status"
              options={enums.employee_status_type ?? []}
              defaultValue={initial("employee_status")}
            />
            <Field
              name="email"
              label="Email"
              placeholder="Enter email address"
              type="email"
              defaultValue={initial("email")}
            />
            <Field
              name="mobile_no"
              label="Contact No."
              placeholder="Enter contact number"
              defaultValue={initial("mobile_no")}
            />
            <Field
              name="telephone_no"
              label="Telephone No."
              placeholder="Enter telephone number"
              defaultValue={initial("telephone_no")}
            />
            <Field
              name="date_hired"
              label="Date Hired"
              placeholder="Select date hired"
              type="date"
              defaultValue={initial("date_hired")}
            />
            <Field
              name="date_separated"
              label="Date Separated"
              placeholder="Select date separated"
              type="date"
              defaultValue={initial("date_separated")}
            />
            <label>
              <span>Position</span>
              <Dropdown
                name="position_id"
                value={selectedPositionId}
                onChange={(event) => setSelectedPositionId(event.target.value)}
              >
                <option value="">No position</option>
                {selectedPositionId &&
                  !positions.some((item) => item.id === selectedPositionId) && (
                    <option value={selectedPositionId}>
                      Position missing / deleted
                    </option>
                  )}
                {positions

                  .filter(
                    (position) =>
                      (!selectedOfficeId ||
                        position.office_id === selectedOfficeId) &&
                      (position.is_active ||
                        position.id === initial("position_id")),
                  )

                  .map((position) => (
                    <option key={position.id} value={position.id}>
                      {position.title}
                      {!position.is_active
                        ? " (Inactive, currently assigned)"
                        : ""}
                    </option>
                  ))}
              </Dropdown>
            </label>
            <label>
              <span>Office</span>
              <Dropdown
                name="office_id"
                value={selectedOfficeId}
                onChange={(event) => {
                  const nextOfficeId = event.target.value

                  setSelectedOfficeId(nextOfficeId)

                  const position = positions.find(
                    (item) => item.id === selectedPositionId,
                  )

                  if (position && position.office_id !== nextOfficeId)
                    setSelectedPositionId("")
                }}
              >
                <option value="">No office</option>
                {selectedOfficeId &&
                  !offices.some((item) => item.id === selectedOfficeId) && (
                    <option value={selectedOfficeId}>
                      Office missing / deleted
                    </option>
                  )}
                {offices.find(
                  (item) => item.id === selectedOfficeId && !item.is_active,
                ) && (
                  <option value={selectedOfficeId}>
                    {offices.find((item) => item.id === selectedOfficeId)?.name}{" "}
                    (Inactive, currently assigned)
                  </option>
                )}
                {offices

                  .filter((office) => office.is_active)

                  .map((office) => (
                    <option key={office.id} value={office.id}>
                      {office.name}
                    </option>
                  ))}
              </Dropdown>
            </label>
          </FormSection>
          <div className="form-actions">
            <button type="button" onClick={() => setCancelRequested(true)}>
              Close
            </button>
            <button className="primary" disabled={loading} type="submit">
              <Icon file="add-employee/save.svg" />{" "}
              {loading
                ? "Saving..."
                : employee
                  ? "Update Employee"
                  : "Save Employee"}
            </button>
          </div>
          {error && (
            <div role="alert" className="text-sm text-red-600">
              {error}
            </div>
          )}
          {saved && (
            <div className="toast" role="status">
              {employee
                ? "Employee record updated successfully."
                : "Employee record saved successfully."}
            </div>
          )}
        </form>
        <div className="form-side">
          <section className="profile-upload card">
            <h2>
              <Icon file="employee-records/user-round.svg" /> Profile Image
            </h2>
            <div
              className="profile-upload-box"
              role="button"
              tabIndex={0}
              onClick={() => photoInputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault()

                  photoInputRef.current?.click()
                }
              }}
            >
              <span className="profile-placeholder">
                {photoUrl ? (
                  <img
                    className="size-full rounded-full object-cover"
                    src={photoUrl}
                    alt="Profile preview"
                  />
                ) : (
                  <Icon file="add-employee/user-round-muted.svg" />
                )}
                {photoUrl && (
                  <button
                    type="button"
                    aria-label="Remove profile image"
                    onClick={(event) => {
                      event.stopPropagation()

                      removePhoto()
                    }}
                    className="profile-remove"
                  >
                    ×
                  </button>
                )}
              </span>
              <input
                ref={photoInputRef}
                type="file"
                aria-label="Upload profile image"
                accept="image/png,image/jpeg"
                onChange={changePhoto}
                onClick={(event) => event.stopPropagation()}
                hidden
              />
              <b>
                <Icon file="add-employee/upload.svg" /> Upload Image
              </b>
            </div>
            <small>Supported formats: JPG, PNG (Max 2MB)</small>
            {photoError && (
              <div role="alert" className="text-sm text-red-600">
                {photoError}
              </div>
            )}
          </section>
          <section className="required-docs card">
            <h2>
              <Icon file="add-employee/file-text.svg" /> Required Documents
            </h2>
            {requiredDocs.map((doc) => {
              const file = uploadedDocs[doc]

              return (
                <div key={doc}>
                  <span className="doc-icon">
                    <Icon file="add-employee/file-text.svg" />
                  </span>
                  <span>
                    <strong>{file?.name ?? doc}</strong>
                    <small>
                      {file
                        ? `${(file.size / 1024 / 1024).toFixed(1)} MB`
                        : "PDF, DOC, DOCX (Max 5MB)"}
                    </small>
                  </span>
                  {file ? (
                    <button
                      type="button"
                      aria-label={`Remove ${doc}`}
                      onClick={() => removeDoc(doc)}
                      className="admin-btn admin-btn-danger"
                    >
                      Remove
                    </button>
                  ) : (
                    <label>
                      <input
                        type="file"
                        aria-label={`Upload ${doc}`}
                        onChange={(event) => changeDoc(doc, event)}
                        hidden
                      />
                      <Icon file="add-employee/upload.svg" /> Upload
                    </label>
                  )}
                </div>
              )
            })}
            {docError && (
              <div role="alert" className="text-sm text-red-600">
                {docError}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

function DocumentsPage({
  initialTab = "all",
  initialVerificationFilter = "all",
}: {
  initialTab?: DocumentTab
  initialVerificationFilter?: string
}) {
  const { employees } = useEmployees()
  const [tab, setTab] = useState<DocumentTab>(initialTab)
  const [types, setTypes] = useState<DocumentTypeRow[]>([])
  const [documents, setDocuments] = useState<DocumentRow[]>([])
  const [missingDocuments, setMissingDocuments] =
    useState<MissingDocumentRow[]>([])
  const [missingRequirementFilter, setMissingRequirementFilter] =
    useState("required")
  const [employeeId, setEmployeeId] = useState("")
  const [typeId, setTypeId] = useState("")
  const [issuedOn, setIssuedOn] = useState("")
  const [expiresOn, setExpiresOn] = useState("")
  const [remarks, setRemarks] = useState("")
  const [documentSearch, setDocumentSearch] = useState("")
  const [filterEmployeeId, setFilterEmployeeId] = useState("")
  const [filterTypeId, setFilterTypeId] = useState("")
  const [verificationFilter, setVerificationFilter] = useState(
    initialVerificationFilter,
  )
  const [issuedFrom, setIssuedFrom] = useState("")
  const [issuedTo, setIssuedTo] = useState("")
  const [draft, setDraft] = useState<DocumentTypeRow | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const typeDialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (draft && typeDialogRef.current && !typeDialogRef.current.open)
      typeDialogRef.current.showModal()
  }, [draft])

  const load = async () => {
    setLoading(true)
    setError("")

    const [tr, activeResult, archivedResult] = await Promise.all([
      supabase.from("document_types").select("*").order("name"),

      supabase
        .from("employee_documents")
        .select("*")
        .is("archived_at", null)
        .is("archived_by", null)
        .order("created_at", { ascending: false }),

      supabase
        .from("employee_documents")
        .select("*")
        .not("archived_at", "is", null)
        .not("archived_by", "is", null)
        .order("created_at", { ascending: false }),
    ])

    if (tr.error || activeResult.error || archivedResult.error) {
      setError(
        tr.error?.message ??
          activeResult.error?.message ??
          archivedResult.error?.message ??
          "Unable to load documents",
      )
      setLoading(false)
      return
    }

    const ts = (tr.data ?? []) as DocumentTypeRow[]
    setTypes(ts)

    const uploadedPairs = new Set(
      (activeResult.data ?? []).map(
        (d: any) => `${d.employee_id}:${d.document_type_id}`,
      ),
    )

    setMissingDocuments(
      employees
        .flatMap((employee) =>
          ts.filter((type) => !uploadedPairs.has(`${employee.id}:${type.id}`))
            .map((type) => ({
              employee_id: employee.id,
              agency_employee_no: employee.agency_employee_no,
              code: type.code,
              name: type.name,
              is_required: type.is_required,
            })),
        )

        .sort(
          (a, b) =>
            a.agency_employee_no.localeCompare(b.agency_employee_no) ||
            a.name.localeCompare(b.name),
        ),
    )

    const em = new Map(employees.map((e) => [e.id, e]))
    const tm = new Map(ts.map((t) => [t.id, t]))

    const rows = await Promise.all(
      [...(activeResult.data ?? []), ...(archivedResult.data ?? [])].map(
        async (d: any) => {
          const path = d.file_path as string | null
          let url: string | undefined

          if (path) {
            const signed = await supabase.storage
              .from("employee-documents")
              .createSignedUrl(path, 300)
            url = signed.data?.signedUrl
          }

          const e = em.get(d.employee_id)
          const t = tm.get(d.document_type_id)

          return {
            ...d,
            name:
              path
                ?.split("/")
                .pop()
                ?.replace(/^[0-9a-f-]+_[a-f0-9]{12}_/, "") ??
              t?.name ??
              "Document record",
            employee: e?.name ?? "Unknown employee",
            department: e?.office_name ?? "—",
            type: t?.name ?? "Unknown type",
            url,
          } as DocumentRow
        },
      ),
    )

    setDocuments(rows)
    setLoading(false)
  }

  useEffect(() => {
    void load()
  }, [employees])

  const upload = async (ev: ChangeEvent<HTMLInputElement>) => {
    const input = ev.currentTarget

    const file = input.files?.[0]
    if (!file) return

    if (!employeeId || !typeId) {
      setError("Choose an employee and document type first.")
      input.value = ""
      return
    }

    setError("")

    try {
      const digest = await crypto.subtle.digest(
        "SHA-256",
        await file.arrayBuffer(),
      )

      const hash = Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("")

      const path =
        employeeId +
        "/" +
        crypto.randomUUID() +
        "_" +
        hash.slice(0, 12) +
        "_" +
        file.name.replace(/[\\/]/g, "_")

      const up = await supabase.storage
        .from("employee-documents")
        .upload(path, file, { contentType: file.type || undefined })

      if (up.error) throw up.error

      const ins = await supabase
        .from("employee_documents")
        .insert({
          employee_id: employeeId,
          document_type_id: typeId,
          file_path: path,
          file_sha256: hash,
          issued_on: issuedOn || null,
          expires_on: expiresOn || null,
          remarks: remarks.trim() || null,
        })

      if (ins.error) {
        await supabase.storage.from("employee-documents").remove([path])
        throw ins.error
      }

      setIssuedOn("")
      setExpiresOn("")
      setRemarks("")
      await load()
    } catch (e) {
      const message = e instanceof Error ? e.message : "Upload failed"

      setError(
        message.toLowerCase().includes("bucket not found")
          ? 'Supabase Storage bucket "employee-documents" is missing. Apply supabase/migrations/20261204000100_employee_document_storage.sql in the Supabase SQL Editor, then retry.'
          : message,
      )
    } finally {
      input.value = ""
    }
  }

  const saveType = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    if (!draft) return

    const vals = {
      code: draft.code.trim().toUpperCase(),
      name: draft.name.trim(),
      category: draft.category,
      is_required: draft.is_required,
      has_expiry: draft.has_expiry,
    }

    const result = draft.id
      ? await supabase.from("document_types").update(vals).eq("id", draft.id)
      : await supabase.from("document_types").insert(vals)

    if (result.error) setError(result.error.message)
    else {
      typeDialogRef.current?.close()
      setDraft(null)
      await load()
    }
  }

  const removeType = async (type: DocumentTypeRow) => {
    if (
      !window.confirm(
        `Delete document type ${type.name}? Types already used by an employee document cannot be deleted.`,
      )
    )
      return

    const { error: deleteError } = await supabase
      .from("document_types")
      .delete()
      .eq("id", type.id)

    if (deleteError) setError(deleteError.message)
    else await load()
  }

  const archive = async (doc: DocumentRow) => {
    if (!window.confirm("Archive " + doc.name + "?")) return

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setError("Unable to identify the current user.")
      return
    }

    const r = await supabase
      .from("employee_documents")
      .update({ archived_at: new Date().toISOString(), archived_by: user.id })
      .eq("id", doc.id)
      .is("archived_at", null)
      .is("archived_by", null)

    if (r.error) setError(r.error.message)
    else await load()
  }

  const restore = async (doc: DocumentRow) => {
    const { error: restoreError } = await supabase
      .from("employee_documents")

      .update({ archived_at: null, archived_by: null })

      .eq("id", doc.id)
      .not("archived_at", "is", null)
      .not("archived_by", "is", null)

    if (restoreError) setError(restoreError.message)
    else await load()
  }

  const setVerified = async (doc: DocumentRow) => {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const verifierId =
      user && employees.some((employee) => employee.id === user.id)
        ? user.id
        : null

    const { error: updateError } = await supabase
      .from("employee_documents")
      .update({
        is_verified: !doc.is_verified,
        verified_by: doc.is_verified ? null : verifierId,
        verified_at: doc.is_verified ? null : new Date().toISOString(),
      })
      .eq("id", doc.id)

    if (updateError) setError(updateError.message)
    else await load()
  }

  const categories: DocumentCategory[] = [
    "pre_employment",
    "personnel_file",
    "tax_benefits",
    "clearance",
    "other",
  ]

  const visibleDocuments = documents.filter((d) => {
    const inTab =
      tab === "archived"
        ? d.archived_at !== null && d.archived_by !== null
        : d.archived_at === null && d.archived_by === null

    const query = documentSearch.trim().toLowerCase()

    const matchesSearch =
      !query ||
      [d.name, d.employee, d.type, d.department, d.remarks ?? ""].some(
        (value) => value.toLowerCase().includes(query),
      )

    const matchesEmployee =
      !filterEmployeeId || d.employee_id === filterEmployeeId

    const matchesType = !filterTypeId || d.document_type_id === filterTypeId

    const matchesVerification =
      verificationFilter === "all" ||
      (verificationFilter === "verified" ? d.is_verified : !d.is_verified)

    const matchesIssuedRange =
      (!issuedFrom || (d.issued_on ?? "") >= issuedFrom) &&
      (!issuedTo || (d.issued_on ?? "") <= issuedTo)

    return (
      inTab &&
      matchesSearch &&
      matchesEmployee &&
      matchesType &&
      matchesVerification &&
      matchesIssuedRange
    )
  })

  const clearDocumentFilters = () => {
    setDocumentSearch("")
    setFilterEmployeeId("")
    setFilterTypeId("")
    setVerificationFilter("all")
    setIssuedFrom("")
    setIssuedTo("")
    setMissingRequirementFilter("required")
  }

  const visibleMissingDocuments = missingDocuments.filter((d) => {
    const employee = employees.find((e) => e.id === d.employee_id)

    const query = documentSearch.trim().toLowerCase()

    const type = types.find((t) => t.id === filterTypeId)

    const matchesRequirement =
      missingRequirementFilter === "all" ||
      (missingRequirementFilter === "required" ? d.is_required : !d.is_required)

    return (
      matchesRequirement &&
      (!filterEmployeeId || d.employee_id === filterEmployeeId) &&
      (!type || d.code === type.code) &&
      (!query ||
        [
          d.agency_employee_no,
          d.name,
          d.code,
          employee?.name ?? "",
          employee?.office_name ?? "",
        ].some((value) => value.toLowerCase().includes(query)))
    )
  })

  return (
    <div className="page-wrap document-management-page">
      <div className="page-heading compact">
        <div>
          <h1>Document Management</h1>
        </div>
      </div>
      <div className="schedule-tabs docm-tabs" role="tablist">
        {documentTabs.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            className={tab === x.id ? "active" : ""}
            onClick={() => setTab(x.id)}
          >
            <span className="docm-tab-content">
              <Icon file={x.icon} />
              <span>{x.label}</span>
            </span>
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {tab === "all" || tab === "archived" ? (
        <>
          {tab === "all" && (
            <section className="card docm-card docm-upload-card">
              <div className="docm-filters">
                <Dropdown
                  aria-label="Employee"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                >
                  <option value="">Choose employee</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.agency_employee_no})
                    </option>
                  ))}
                </Dropdown>
                <Dropdown
                  aria-label="Document type"
                  value={typeId}
                  onChange={(e) => setTypeId(e.target.value)}
                >
                  <option value="">Choose type</option>
                  {types.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Dropdown>
                <label>
                  Issued{" "}
                  <input
                    type="date"
                    value={issuedOn}
                    onChange={(e) => setIssuedOn(e.target.value)}
                  />
                </label>
                <label>
                  Expires{" "}
                  <input
                    type="date"
                    value={expiresOn}
                    onChange={(e) => setExpiresOn(e.target.value)}
                  />
                </label>
                <input
                  placeholder="Remarks (optional)"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
                <button
                  type="button"
                  className="office-expand-all office-add-btn"
                  disabled={!employeeId || !typeId}
                  onClick={() => inputRef.current?.click()}
                >
                  + Upload Document
                </button>
                <input ref={inputRef} type="file" hidden onChange={upload} />
              </div>
              <p className="office-hint">
                Choose an <b>employee</b> and a <b>document type</b> first, then
                click <b>+ Upload Document</b>.
              </p>
            </section>
          )}
          <section className="card docm-card docm-list-card">
            <div className="docm-filters docm-list-filters">
              <SearchInput
                className="docm-list-search"
                placeholder="Search documents, employees, or departments"
                value={documentSearch}
                onValueChange={setDocumentSearch}
              />
              <Dropdown
                aria-label="Filter by employee"
                value={filterEmployeeId}
                onChange={(e) => setFilterEmployeeId(e.target.value)}
              >
                <option value="">All employees</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </Dropdown>
              <Dropdown
                aria-label="Filter by document type"
                value={filterTypeId}
                onChange={(e) => setFilterTypeId(e.target.value)}
              >
                <option value="">All document types</option>
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Dropdown>
              <Dropdown
                aria-label="Filter by verification status"
                value={verificationFilter}
                onChange={(e) => setVerificationFilter(e.target.value)}
              >
                <option value="all">Any verification status</option>
                <option value="verified">Verified</option>
                <option value="unverified">Unverified</option>
              </Dropdown>
              <label>
                Issued from{" "}
                <input
                  aria-label="Issued from"
                  type="date"
                  value={issuedFrom}
                  onChange={(e) => setIssuedFrom(e.target.value)}
                />
              </label>
              <label>
                Issued to{" "}
                <input
                  aria-label="Issued to"
                  type="date"
                  value={issuedTo}
                  onChange={(e) => setIssuedTo(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="admin-btn"
                onClick={clearDocumentFilters}
              >
                Clear filters
              </button>
            </div>
            <div className="table-wrap docm-wrap">
              <table>
                <thead>
                  <tr>
                    {[
                      "Document",
                      "Employee",
                      "Type",
                      "Department",
                      "Issued",
                      "Expires",
                      "Verified",
                      ...(tab === "archived" ? ["Archived"] : []),
                      "Actions",
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleDocuments.map((d) => (
                    <tr key={d.id}>
                      <td>{d.name}</td>
                      <td>{d.employee}</td>
                      <td>{d.type}</td>
                      <td>{d.department}</td>
                      <td>{d.issued_on ?? "—"}</td>
                      <td>{d.expires_on ?? "—"}</td>
                      <td>{d.is_verified ? "Yes" : "No"}</td>
                      {tab === "archived" && (
                        <td>
                          {d.archived_at
                            ? new Date(d.archived_at).toLocaleString()
                            : "—"}
                        </td>
                      )}
                      <td>
                        <div className="admin-actions">
                          {d.url && (
                            <button
                              className="admin-btn"
                              type="button"
                              onClick={() =>
                                window.open(
                                  d.url,
                                  "_blank",
                                  "noopener,noreferrer",
                                )
                              }
                            >
                              View
                            </button>
                          )}
                          {tab === "all" && (
                            <>
                              <button
                                className="admin-btn admin-btn-warn"
                                type="button"
                                onClick={() => void setVerified(d)}
                              >
                                {d.is_verified ? "Unverify" : "Verify"}
                              </button>
                              <button
                                className="admin-btn admin-btn-danger"
                                type="button"
                                onClick={() => void archive(d)}
                              >
                                Archive
                              </button>
                            </>
                          )}
                          {tab === "archived" && (
                            <button
                              className="admin-btn admin-btn-approve"
                              type="button"
                              onClick={() => void restore(d)}
                            >
                              Restore
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {loading && <p className="empty">Loading…</p>}
              {!loading && !visibleDocuments.length && (
                <p className="empty">
                  {tab === "archived"
                    ? "No archived documents."
                    : "No employee documents."}
                </p>
              )}
            </div>
          </section>
        </>
      ) : tab === "missing" ? (
        <section className="card docm-card">
          <div className="docm-filters docm-list-filters">
            <SearchInput
              className="docm-list-search"
              placeholder="Search missing documents or employees"
              value={documentSearch}
              onValueChange={setDocumentSearch}
            />
            <Dropdown
              aria-label="Filter by employee"
              value={filterEmployeeId}
              onChange={(e) => setFilterEmployeeId(e.target.value)}
            >
              <option value="">All employees</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </Dropdown>
            <Dropdown
              aria-label="Filter by missing document type"
              value={filterTypeId}
              onChange={(e) => setFilterTypeId(e.target.value)}
            >
              <option value="">All document types</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Dropdown>
            <Dropdown
              aria-label="Filter by required status"
              value={missingRequirementFilter}
              onChange={(e) => setMissingRequirementFilter(e.target.value)}
            >
              <option value="required">Required documents</option>
              <option value="all">All documents</option>
              <option value="not_required">Not required</option>
            </Dropdown>
            <button
              type="button"
              className="admin-btn"
              onClick={clearDocumentFilters}
            >
              Clear filters
            </button>
          </div>
          <div className="table-wrap docm-wrap">
            <table>
              <thead>
                <tr>
                  {[
                    "Employee No.",
                    "Employee",
                    "Department",
                    "Missing Document",
                    "Code",
                    "Required",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleMissingDocuments.map((d, index) => {
                  const employee = employees.find((e) => e.id === d.employee_id)
                  return (
                    <tr key={`${d.employee_id}-${d.code}-${index}`}>
                      <td>{d.agency_employee_no}</td>
                      <td>{employee?.name ?? "Unknown employee"}</td>
                      <td>{employee?.office_name ?? "—"}</td>
                      <td>{d.name}</td>
                      <td>{d.code}</td>
                      <td>{d.is_required ? "Yes" : "No"}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {loading && <p className="empty">Loading…</p>}
            {!loading && !visibleMissingDocuments.length && (
              <p className="empty">
                {missingRequirementFilter === "not_required"
                  ? "No missing non-required documents."
                  : missingRequirementFilter === "all"
                    ? "No missing documents."
                    : "No missing required documents."}
              </p>
            )}
          </div>
        </section>
      ) : (
        <section className="card docm-card">
          <div className="docm-filters docm-types-filters">
            <h2>Document Types</h2>
            <button
              className="office-expand-all office-add-btn"
              type="button"
              onClick={() =>
                setDraft({
                  id: "",
                  code: "",
                  name: "",
                  category: "other",
                  is_required: false,
                  has_expiry: false,
                })
              }
            >
              + Add Document Type
            </button>
          </div>
          <div className="table-wrap docm-wrap">
            <table>
              <thead>
                <tr>
                  {["Code", "Name", "Category", "Required", "Expiry", ""].map(
                    (h) => (
                      <th key={h}>{h}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {types.map((t) => (
                  <tr key={t.id}>
                    <td>{t.code}</td>
                    <td>{t.name}</td>
                    <td>{documentCategoryLabels[t.category] ?? t.category}</td>
                    <td>{t.is_required ? "Yes" : "No"}</td>
                    <td>{t.has_expiry ? "Yes" : "No"}</td>
                    <td>
                      <div className="admin-actions">
                        <button
                          className="admin-btn"
                          type="button"
                          onClick={() => setDraft(t)}
                        >
                          Edit
                        </button>
                        <button
                          className="admin-btn admin-btn-danger"
                          type="button"
                          onClick={() => void removeType(t)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dialog
            className="shift-delete-dialog docm-type-dialog"
            ref={typeDialogRef}
            onClose={() => setDraft(null)}
          >
            <form className="docm-type-form" onSubmit={saveType}>
              <h3>{draft?.id ? "Edit" : "Create"} document type</h3>
              <label>
                Code{" "}
                <input
                  required
                  value={draft?.code ?? ""}
                  onChange={(e) =>
                    setDraft((current) =>
                      current ? { ...current, code: e.target.value } : current,
                    )
                  }
                />
              </label>
              <label>
                Name{" "}
                <input
                  required
                  value={draft?.name ?? ""}
                  onChange={(e) =>
                    setDraft((current) =>
                      current ? { ...current, name: e.target.value } : current,
                    )
                  }
                />
              </label>
              <label>
                Category{" "}
                <select
                  value={draft?.category ?? "other"}
                  onChange={(e) =>
                    setDraft((current) =>
                      current
                        ? {
                            ...current,
                            category: e.target.value as DocumentCategory,
                          }
                        : current,
                    )
                  }
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {documentCategoryLabels[c]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={draft?.is_required ?? false}
                  onChange={(e) =>
                    setDraft((current) =>
                      current
                        ? { ...current, is_required: e.target.checked }
                        : current,
                    )
                  }
                />{" "}
                Required document (appears in Add Employee)
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={draft?.has_expiry ?? false}
                  onChange={(e) =>
                    setDraft((current) =>
                      current
                        ? { ...current, has_expiry: e.target.checked }
                        : current,
                    )
                  }
                />{" "}
                Has expiry
              </label>
              <button
                type="button"
                onClick={() => typeDialogRef.current?.close()}
              >
                Cancel
              </button>
              <button type="submit">Save type</button>
            </form>
          </dialog>
        </section>
      )}
    </div>
  )
}

const formatAuditValue = (value: unknown) => {
  if (value === null) return "NULL"

  if (value === undefined) return "—"

  if (typeof value === "object") return JSON.stringify(value, null, 2)

  if (typeof value === "string") return value

  return String(value)
}

const auditLocalDate = (value: string) => {
  const date = new Date(value)

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

const auditTableLabels: Record<string, string> = {
  employees: "Employee record",

  employee_documents: "Employee document",

  document_types: "Document type",

  shift_assignments: "Schedule assignment",

  shift_types: "Shift type",

  profiles: "User account",

  positions: "Position",

  offices: "Office",
}

const auditFieldLabels: Record<string, string> = {
  agency_employee_no: "Agency employee no.",

  first_name: "First name",

  surname: "Last name",

  middle_name: "Middle name",

  name_extension: "Suffix",

  birth_date: "Date of birth",

  birth_place: "Place of birth",

  sex: "Sex",

  civil_status: "Civil status",

  height_m: "Height (m)",

  weight_kg: "Weight (kg)",

  blood_type: "Blood type",

  pagibig_id_no: "Pag-IBIG no.",

  philhealth_no: "PhilHealth no.",

  philsys_no: "PhilSys/PCN",

  tin: "TIN",

  employee_status: "Employment status",

  mobile_no: "Contact number",

  position_id: "Position",

  office_id: "Office",

  file_path: "File",

  file_sha256: "File checksum",

  issued_on: "Issued on",

  expires_on: "Expires on",

  is_verified: "Verified",

  verified_by: "Verified by",

  verified_at: "Verified at",

  archived_at: "Archived at",

  archived_by: "Archived by",

  schedule_date: "Schedule date",

  shift_type: "Shift type",

  is_active: "Active",

  start_time: "Start time",

  end_time: "End time",

  color_code: "Color",

  created_at: "Created at",

  updated_at: "Updated at",
}

function HistoryPage() {
  const {
    entries,

    loading,

    loadingMore,

    hasMore,

    error,

    refresh,

    loadOlderEntries,
  } = useAuditLog()

  const { profiles } = useProfiles()

  const { employees } = useEmployees()

  const [selectedId, setSelectedId] = useState<number | null>(null)

  const [query, setQuery] = useState("")

  const [action, setAction] = useState("ALL")

  const [activityDate, setActivityDate] = useState("")

  const profileById = useMemo(
    () =>
      new Map(profiles.map((profile) => [profile.id.toLowerCase(), profile])),

    [profiles],
  )

  const getActorDetails = (changedBy: string | null) => {
    if (!changedBy)
      return { name: "Unknown actor", email: null, employeeNumber: null }

    const profile = profileById.get(changedBy.toLowerCase())

    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        changedBy,
      )

    return {
      name:
        profile?.full_name?.trim() ||
        profile?.email ||
        (isUuid ? "User profile unavailable" : changedBy),

      email: profile?.email || null,

      employeeNumber: profile?.agency_employee_no || null,
    }
  }

  const getAuditSubject = (entry: typeof entries[number]) => {
    const data = entry.new_data ?? entry.old_data

    const name =
      data?.name ??
      data?.full_name ??
      [data?.first_name, data?.surname].filter(Boolean).join(" ")

    if (name) return String(name)

    const employeeId = data?.employee_id ?? data?.employee

    if (employeeId) {
      const employee = employees.find((item) => item.id === String(employeeId))

      if (employee) return employee.name
    }

    return (
      employees.find((item) => item.id === entry.record_id)?.name ??
      `Record ${entry.record_id || "—"}`
    )
  }

  const formatAuditTime = (value: string) =>
    new Date(value).toLocaleString("en-PH", {
      timeZone: "Asia/Manila",

      month: "short",

      day: "numeric",

      year: "numeric",

      hour: "numeric",

      minute: "2-digit",
    })

  const formatAuditWord = (value: unknown) => {
    if (
      value === null ||
      value === undefined ||
      value === "" ||
      value === "NULL"
    )
      return "none"

    if (typeof value === "boolean") return value ? "Yes" : "No"

    const text = String(value)

    if (/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(text)) return "a record"

    if (text.includes("/") || /\.(pdf|docx?|png|jpe?g)$/i.test(text))
      return "a file"

    return text

      .replace(/[_-]+/g, " ")

      .replace(/\b\w/g, (letter) => letter.toUpperCase())
  }

  const getAuditSummary = (entry: typeof entries[number]) => {
    const subject = getAuditSubject(entry)

    const moduleName = (auditTableLabels[entry.table_name] ?? entry.table_name)

      .toLowerCase()

    const title = subject.startsWith("Record ")
      ? `The ${moduleName}`
      : `${subject}'s ${moduleName}`

    const changedFields = Array.from(
      new Set([
        ...Object.keys(entry.old_data ?? {}),
        ...Object.keys(entry.new_data ?? {}),
      ]),
    ).filter(
      (field: string) =>
        field !== "updated_at" &&
        JSON.stringify(entry.old_data?.[field]) !==
          JSON.stringify(entry.new_data?.[field]),
    )

    const changes = changedFields.map((field: string) => {
      const label = auditFieldLabels[field] ?? field
      const isReference =
        field.endsWith("_id") ||
        ["employee", "shift_type", "verified_by", "archived_by"].includes(field)
      const beforeValue = entry.old_data?.[field]
      const afterValue = entry.new_data?.[field]
      const before = isReference
        ? beforeValue == null || beforeValue === ""
          ? "none"
          : "assigned"
        : formatAuditWord(beforeValue)
      const after = isReference
        ? afterValue == null || afterValue === ""
          ? "none"
          : "assigned"
        : formatAuditWord(afterValue)
      return `${label}: ${before} to ${after}`
    })

    if (entry.action === "DELETE")
      return { headline: `${title} was deleted.`, changes: [] }

    if (entry.action === "INSERT")
      return { headline: `${title} was added.`, changes: [] }

    return {
      headline: `${title} was updated.`,

      changes,
    }
  }

  useEffect(() => {
    if (selectedId === null && entries.length > 0) setSelectedId(entries[0].id)
  }, [entries, selectedId])

  const filteredEntries = useMemo(() => {
    const needle = query.trim().toLowerCase()

    return entries.filter((entry) => {
      if (action !== "ALL" && entry.action !== action) return false

      if (activityDate && auditLocalDate(entry.changed_at) !== activityDate)
        return false

      if (!needle) return true

      const actor = getActorDetails(entry.changed_by)

      return [
        entry.table_name,

        entry.record_id,

        entry.action,

        actor.name,

        actor.email,

        actor.employeeNumber,

        JSON.stringify(entry.old_data),

        JSON.stringify(entry.new_data),
      ].some((value) => value?.toLowerCase().includes(needle))
    })
  }, [entries, action, activityDate, query, profileById])

  const selected =
    filteredEntries.find((entry) => entry.id === selectedId) ??
    filteredEntries[0] ??
    null

  const selectedActor = selected ? getActorDetails(selected.changed_by) : null

  const selectedFields = selected
    ? [
        ...new Set([
          ...Object.keys(selected.old_data ?? {}),

          ...Object.keys(selected.new_data ?? {}),
        ]),
      ]
    : []

  const auditSummary = selected ? getAuditSummary(selected) : null

  return (
    <div className="page-wrap">
      <div className="page-heading compact">
        <div>
          <h1>Activity History</h1>
        </div>
      </div>
      <div className="audit-history">
        <section className="audit-browser card">
          <div className="audit-filters">
            <SearchInput
              value={query}
              onValueChange={setQuery}
              placeholder="Search table, record, actor, or values..."
            />
            <div className="audit-filter-options">
              <select
                aria-label="Filter by action"
                value={action}
                onChange={(event) => setAction(event.target.value)}
              >
                <option value="ALL">All actions</option>
                <option value="INSERT">Insert</option>
                <option value="UPDATE">Update</option>
                <option value="DELETE">Delete</option>
              </select>
              <input
                aria-label="Filter by date"
                type="date"
                value={activityDate}
                onChange={(event) => setActivityDate(event.target.value)}
              />
            </div>
          </div>
          <header className="audit-list-heading">
            <h2>Change log</h2>
            <span>{filteredEntries.length} entries</span>
          </header>
          <div className="audit-entry-list">
            {loading && <p className="audit-state">Loading activity…</p>}
            {!loading && error && (
              <div className="audit-state audit-error">
                <p>Could not load audit history: {error}</p>
                <button type="button" onClick={() => void refresh()}>
                  Retry
                </button>
              </div>
            )}
            {!loading && !error && entries.length === 0 && (
              <p className="audit-state">
                No rows were returned from public.audit_log. If rows exist,
                confirm the signed-in role has SELECT access to this table.
              </p>
            )}
            {!loading &&
              !error &&
              entries.length > 0 &&
              filteredEntries.length === 0 && (
                <p className="audit-state">No entries match these filters.</p>
              )}
            {filteredEntries.map((entry) => {
              const actor = getActorDetails(entry.changed_by)

              return (
                <button
                  type="button"
                  key={entry.id}
                  className={`audit-entry ${
                    selected?.id === entry.id ? "selected" : ""
                  }`}
                  onClick={() => setSelectedId(entry.id)}
                >
                  <span
                    className={`audit-action ${entry.action.toLowerCase()}`}
                  >
                    {entry.action}
                  </span>
                  <span className="audit-entry-main">
                    <strong>
                      {auditTableLabels[entry.table_name] ?? entry.table_name}
                    </strong>
                    <span className="audit-actor-details">
                      <b>{actor.name}</b>
                      {actor.email && <small>{actor.email}</small>}
                      {actor.employeeNumber && (
                        <small>Agency No. {actor.employeeNumber}</small>
                      )}
                      <small>{getAuditSubject(entry)}</small>
                    </span>
                  </span>
                  <time>{formatAuditTime(entry.changed_at)}</time>
                </button>
              )
            })}
            {!loading && !error && hasMore && (
              <button
                className="audit-load-more"
                type="button"
                disabled={loadingMore}
                onClick={() => void loadOlderEntries()}
              >
                {loadingMore ? "Loading…" : "Load older entries"}
              </button>
            )}
          </div>
        </section>
        <section className="audit-detail card">
          {!selected ? (
            <div className="audit-state">
              Select a change log entry to inspect its row data.
            </div>
          ) : (
            <>
              <header className="audit-detail-heading">
                <div>
                  <span
                    className={`audit-action ${selected.action.toLowerCase()}`}
                  >
                    {selected.action}
                  </span>
                  <h2>
                    {auditTableLabels[selected.table_name] ??
                      selected.table_name}
                  </h2>
                </div>
                <time>{formatAuditTime(selected.changed_at)}</time>
              </header>
              <dl className="audit-meta">
                <div>
                  <dt>Affected record</dt>
                  <dd>{getAuditSubject(selected)}</dd>
                </div>
                <div>
                  <dt>Changed by</dt>
                  <dd className="audit-actor-details">
                    <b>{selectedActor?.name}</b>
                    {selectedActor?.email && (
                      <small>{selectedActor.email}</small>
                    )}
                    {selectedActor?.employeeNumber && (
                      <small>Agency No. {selectedActor.employeeNumber}</small>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Log entry</dt>
                  <dd>#{selected.id}</dd>
                </div>
              </dl>
              {auditSummary && (
                <div className="audit-summary">
                  <strong>{auditSummary.headline}</strong>
                  {auditSummary.changes.length > 0 && (
                    <ul>
                      {auditSummary.changes.map((change, index) => (
                        <li key={index}>{change}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <div className="audit-comparison">
                <div className="audit-comparison-head">
                  <span>Property</span>
                  <span>Before</span>
                  <span>After</span>
                </div>
                {selectedFields.length === 0 ? (
                  <p className="audit-state">
                    This entry has no row snapshot data.
                  </p>
                ) : (
                  selectedFields.map((field) => {
                    const before = selected.old_data?.[field]

                    const after = selected.new_data?.[field]

                    const changed =
                      JSON.stringify(before) !== JSON.stringify(after)

                    return (
                      <div
                        className={`audit-comparison-row ${
                          changed ? "changed" : ""
                        }`}
                        key={field}
                      >
                        <code>{auditFieldLabels[field] ?? field}</code>
                        <pre>{formatAuditValue(before)}</pre>
                        <pre>{formatAuditValue(after)}</pre>
                      </div>
                    )
                  })
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}

function SchedulePerson({ name, detail }: { name: string; detail: string }) {
  return (
    <div className="schedule-person">
      <span className="mini-avatar">
        <Icon file="add-employee/user-round-muted.svg" />
      </span>
      <span>
        <strong>{name}</strong>
        <small>{detail}</small>
      </span>
    </div>
  )
}

function useScheduleRoster() {
  const { employees } = useEmployees()

  const { shift_types } = useShiftTypes()

  const { shift_assignments } = useShiftAssignments()

  return shift_assignments.flatMap((assignment) => {
    const employee = employees.find((item) => item.id === assignment.employee)

    const shift = shift_types.find((item) => item.id === assignment.shift_type)

    return employee && shift ? [{ ...assignment, employee, shift }] : []
  })
}

function isoDate(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`
}

function ShiftTimeline({
  assigned,
}: {
  assigned: ReturnType<typeof useScheduleRoster>
}) {
  const groups = Array.from(
    assigned

      .reduce((map, item) => {
        map.set(item.shift.id, {
          shift: item.shift,

          count: (map.get(item.shift.id)?.count ?? 0) + 1,
        })

        return map
      }, new Map<string, {
        shift: typeof assigned[number]["shift"]
        count: number
      }>())

      .values(),
  )

  const total = assigned.length

  return (
    <div className="dv-block">
      <h4>
        <Icon file="schedule-management/clock.svg" /> Shift Timeline
      </h4>
      {groups.length ? (
        groups.map(({ shift, count }) => (
          <div className="dv-timeline-row" key={shift.id}>
            <Icon file="schedule-management/clock.svg" />
            <span>
              <b>{shift.name}</b>
              <small>
                {formatShiftTime(shift.start_time)} –{" "}
                {formatShiftTime(shift.end_time)}
              </small>
            </span>
            <strong>{count}</strong>
            <i className="dv-bar">
              <em
                style={{
                  width: `${total ? Math.round((count / total) * 100) : 0}%`,

                  backgroundColor: shift.color_code,
                }}
              />
            </i>
            <small>{total ? Math.round((count / total) * 100) : 0}%</small>
          </div>
        ))
      ) : (
        <p>No assignments for this date.</p>
      )}
    </div>
  )
}

function DailyView({
  selectedDate,

  roster: allRoster,
}: {
  selectedDate: Date

  roster: ReturnType<typeof useScheduleRoster>
}) {
  const roster = allRoster.filter(
    (item) => item.schedule_date === isoDate(selectedDate),
  )

  const total = roster.length

  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(
    null,
  )

  const [hoveredDepartment, setHoveredDepartment] = useState<string | null>(
    null,
  )

  const activeDepartment = hoveredDepartment ?? selectedDepartment

  const departments = Array.from(
    roster.reduce((map, { employee }) => {
      const key = employee.office_name || "Unassigned"

      map.set(key, (map.get(key) ?? 0) + 1)

      return map
    }, new Map<string, number>()),
  )

  let running = 0

  const segments = departments.map(([name, n], i) => {
    const offset = running

    const percent = (n / total) * 100

    running += percent

    return {
      name,

      count: n,

      offset,

      percent,

      color: departmentColors[i % departmentColors.length],
    }
  })

  const toggleDepartment = (name: string) =>
    setSelectedDepartment((current) => (current === name ? null : name))

  const shifts = Array.from(
    new Map(roster.map((item) => [item.shift.id, item.shift])).values(),
  )

  return (
    <div className="dv-grid">
      <section className="dv-panel">
        <div className="dv-title">
          <Icon file="sidebar/calendar-days.svg" />
          <b>
            {selectedDate.toLocaleDateString("en-US", {
              weekday: "long",

              year: "numeric",

              month: "long",

              day: "numeric",
            })}
          </b>
          <span className="dv-badge">Total Employees: {total}</span>
        </div>
        <div className="dv-summary">
          {shifts.map((shift) => (
            <div
              className="dv-summary-card"
              key={shift.id}
              style={{ borderColor: shift.color_code }}
            >
              <Icon file="schedule-management/clock.svg" />
              <span>
                <small>{shift.name}</small>
                <b>
                  {roster.filter((item) => item.shift.id === shift.id).length}
                </b>
              </span>
            </div>
          ))}
        </div>
        <div className="dv-table">
          <div className="dv-row dv-head">
            <span>Employee</span>
            <span>Department</span>
            <span>Shift (Time)</span>
            <span>Status</span>
          </div>
          {roster.map(({ employee, shift, id }) => (
            <div className="dv-row" key={id}>
              <span>
                <span className="mini-avatar">
                  <Icon file="add-employee/user-round-muted.svg" />
                </span>
                {employee.name}
              </span>
              <span>{employee.office_name}</span>
              <span>
                <i
                  className="dv-pill"
                  style={{ backgroundColor: shift.color_code }}
                >
                  {shift.name}
                </i>
                <small>
                  {formatShiftTime(shift.start_time)} –{" "}
                  {formatShiftTime(shift.end_time)}
                </small>
              </span>
              <span>
                <i className="dv-assigned">Assigned</i>
              </span>
            </div>
          ))}
        </div>
      </section>

      <aside className="dv-panel">
        <div className="dv-overview-title">
          <Icon file="sidebar/calendar-days.svg" />
          <span>
            <b>Daily Schedule Overview</b>
            <small>Shift coverage and staff distribution.</small>
          </span>
          <em className="dv-badge">
            {selectedDate.toLocaleDateString("en-US", {
              year: "numeric",

              month: "short",

              day: "numeric",
            })}
          </em>
        </div>
        <ShiftTimeline assigned={roster} />
        <div className="dv-block">
          <h4>
            <Icon file="sidebar/users-round.svg" /> Staff by Department
          </h4>
          <div className="dv-department">
            <div className="dv-donut dv-donut-interactive">
              <svg viewBox="0 0 120 120" aria-label="Staff by department">
                {segments.length ? (
                  segments.map(
                    ({
                      name,

                      count: departmentCount,

                      offset,

                      percent,

                      color,
                    }) => (
                      <circle
                        key={name}
                        className={`report-donut-segment${
                          activeDepartment === name ? " is-active" : ""
                        }${
                          activeDepartment && activeDepartment !== name
                            ? " is-muted"
                            : ""
                        }`}
                        cx="60"
                        cy="60"
                        r="45"
                        fill="none"
                        stroke={color}
                        strokeWidth="20"
                        pathLength="100"
                        strokeDasharray={`${percent} ${100 - percent}`}
                        strokeDashoffset={-offset}
                        transform="rotate(-90 60 60)"
                        role="button"
                        tabIndex={0}
                        aria-label={`${name}: ${departmentCount} staff`}
                        aria-pressed={selectedDepartment === name}
                        onPointerEnter={() => setHoveredDepartment(name)}
                        onPointerLeave={() => setHoveredDepartment(null)}
                        onFocus={() => setHoveredDepartment(name)}
                        onBlur={() => setHoveredDepartment(null)}
                        onClick={() => toggleDepartment(name)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault()

                            toggleDepartment(name)
                          }
                        }}
                      />
                    ),
                  )
                ) : (
                  <circle
                    cx="60"
                    cy="60"
                    r="45"
                    fill="none"
                    stroke="#e5e7eb"
                    strokeWidth="20"
                  />
                )}
              </svg>
              <span className="dv-donut-center">
                <b>
                  {activeDepartment
                    ? segments.find((item) => item.name === activeDepartment)
                        ?.count
                    : total}
                </b>
                <small>{activeDepartment ? "Staff" : "Total Staff"}</small>
              </span>
            </div>
            <div>
              {departments.map(([name, n], i) => (
                <button
                  type="button"
                  className={`dv-department-button${
                    activeDepartment === name ? " is-active" : ""
                  }`}
                  key={name}
                  aria-pressed={selectedDepartment === name}
                  onPointerEnter={() => setHoveredDepartment(name)}
                  onPointerLeave={() => setHoveredDepartment(null)}
                  onFocus={() => setHoveredDepartment(name)}
                  onBlur={() => setHoveredDepartment(null)}
                  onClick={() => toggleDepartment(name)}
                >
                  <i
                    style={{
                      background: departmentColors[i % departmentColors.length],
                    }}
                  />
                  {name}
                  <b>{n}</b>
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}

function MonthlyView({
  selectedDate,

  onSelect,

  roster,
}: {
  selectedDate: Date

  onSelect: (date: Date) => void

  roster: ReturnType<typeof useScheduleRoster>
}) {
  const year = selectedDate.getFullYear()

  const month = selectedDate.getMonth()

  const firstDay = new Date(year, month, 1).getDay()

  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const cells = Array.from(
    { length: Math.ceil((firstDay + daysInMonth) / 7) * 7 },

    (_, index) => index - firstDay + 1,
  )

  return (
    <div className="dv-grid">
      <section className="dv-panel">
        <div className="dv-title">
          <Icon file="sidebar/calendar-days.svg" />
          <b>
            {selectedDate.toLocaleDateString("en-US", {
              month: "long",

              year: "numeric",
            })}
          </b>
        </div>
        <div className="mv-weekdays">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <b key={d}>{d}</b>
          ))}
        </div>
        <div className="mv-days">
          {cells.map((day, i) => (
            <button
              className={day === selectedDate.getDate() ? "selected" : ""}
              disabled={day < 1 || day > daysInMonth}
              aria-pressed={
                day === selectedDate.getDate() && day >= 1 && day <= daysInMonth
              }
              aria-label={
                day >= 1 && day <= daysInMonth
                  ? new Date(year, month, day).toLocaleDateString("en-US", {
                      weekday: "long",

                      month: "long",

                      day: "numeric",

                      year: "numeric",
                    })
                  : undefined
              }
              key={i}
              onClick={() => onSelect(new Date(year, month, day))}
              type="button"
            >
              <span>{day >= 1 && day <= daysInMonth ? day : ""}</span>
              {day >= 1 && day <= daysInMonth && (
                <span className="mv-chips">
                  {Array.from(
                    new Map(
                      roster

                        .filter(
                          (item) =>
                            item.schedule_date ===
                            isoDate(new Date(year, month, day)),
                        )

                        .map((item) => [item.shift.id, item.shift]),
                    ).values(),
                  ).map((shift) => (
                    <i
                      key={shift.id}
                      style={{ backgroundColor: shift.color_code }}
                    >
                      {shift.name}{" "}
                      {
                        roster.filter(
                          (item) =>
                            item.schedule_date ===
                              isoDate(new Date(year, month, day)) &&
                            item.shift.id === shift.id,
                        ).length
                      }
                    </i>
                  ))}
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      <aside className="dv-panel">
        <div className="dv-overview-title">
          <Icon file="sidebar/calendar-days.svg" />
          <span>
            <b>
              {selectedDate.toLocaleDateString("en-US", {
                month: "long",

                day: "numeric",

                year: "numeric",
              })}
            </b>
            <small>Shift coverage for the selected date.</small>
          </span>
        </div>
        <ShiftTimeline
          assigned={roster.filter(
            (item) => item.schedule_date === isoDate(selectedDate),
          )}
        />
      </aside>
    </div>
  )
}

function ScheduleCalendar({
  initialDate,

  onAddSchedule,
}: {
  initialDate?: string

  onAddSchedule: () => void
}) {
  const roster = useScheduleRoster()

  const { employees } = useEmployees()

  const [departmentFilter, setDepartmentFilter] = useState("")

  const [employeeFilter, setEmployeeFilter] = useState("")

  const [shiftFilter, setShiftFilter] = useState("")

  const filteredRoster = roster.filter(
    (item) =>
      (!departmentFilter || item.employee.office_name === departmentFilter) &&
      (!employeeFilter || item.employee.id === employeeFilter) &&
      (!shiftFilter || item.shift.id === shiftFilter) &&
      item.shift.is_active,
  )

  const [view, setView] = useState("Daily")

  // const [published, setPublished] = useState(false);

  const [selectedDate, setSelectedDate] = useState(() => {
    if (initialDate) {
      const [year, month, day] = initialDate.split("-").map(Number)

      if (year && month && day) return new Date(year, month - 1, day)
    }

    return new Date()
  })

  const [weekPickerOpen, setWeekPickerOpen] = useState(false)

  const [monthPickerOpen, setMonthPickerOpen] = useState(false)

  const [monthPickerYear, setMonthPickerYear] = useState(() =>
    new Date().getFullYear(),
  )

  const monthPickerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!monthPickerOpen) return

    const dismiss = (event: PointerEvent) => {
      if (!monthPickerRef.current?.contains(event.target as Node))
        setMonthPickerOpen(false)
    }

    document.addEventListener("pointerdown", dismiss)

    return () => document.removeEventListener("pointerdown", dismiss)
  }, [monthPickerOpen])

  const dateIso = (value: Date) =>
    `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`

  const weekStart = new Date(
    selectedDate.getFullYear(),

    selectedDate.getMonth(),

    selectedDate.getDate() - ((selectedDate.getDay() + 6) % 7),
  )

  const weekEnd = new Date(
    weekStart.getFullYear(),

    weekStart.getMonth(),

    weekStart.getDate() + 6,
  )

  const formatWeekDate = (value: Date) =>
    value.toLocaleDateString("en-US", {
      month: "short",

      day: "numeric",

      year: "numeric",
    })

  const selectCalendarDate = (value: string) => {
    if (value) {
      const [year, month, day] = value.split("-").map(Number)

      setSelectedDate(new Date(year, month - 1, day))
    }
  }

  return (
    <>
      {/* <StatCards stats={scheduleStats} interactive /> */}
      <section className="calendar-card card">
        <div className="title-row">
          <div>
            <h2>
              <Icon file="sidebar/calendar-days.svg" />
              Schedule Calendar
            </h2>
            <p>View duty schedules and manage shift assignments.</p>
          </div>
        </div>
        <div className="calendar-filters">
          <div className="calendar-select">
            <span>Department</span>
            <Dropdown
              aria-label="Department filter"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
            >
              <option value="">All Departments</option>
              {Array.from(
                new Set(
                  roster

                    .map((item) => item.employee.office_name)

                    .filter(Boolean),
                ),
              )

                .sort()

                .map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
            </Dropdown>
          </div>
          <div className="calendar-select">
            <span>Employee</span>
            <Dropdown
              aria-label="Employee filter"
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
            >
              <option value="">All Employees</option>
              {employees

                .slice()

                .sort((a, b) => a.name.localeCompare(b.name))

                .map((value) => (
                  <option key={value.id} value={value.id}>
                    {value.name}
                  </option>
                ))}
            </Dropdown>
          </div>
          <div className="calendar-select">
            <span>Shift Type</span>
            <Dropdown
              aria-label="Shift type filter"
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
            >
              <option value="">All Shift Types</option>
              {Array.from(
                new Map(
                  roster

                    .filter((item) => item.shift.is_active)

                    .map((item) => [item.shift.id, item.shift]),
                ).values(),
              )

                .sort((a, b) => a.name.localeCompare(b.name))

                .map((value) => (
                  <option key={value.id} value={value.id}>
                    {value.name}
                  </option>
                ))}
            </Dropdown>
          </div>
          <div className="date-range calendar-date-picker">
            {view === "Weekly" ? (
              <div className="calendar-week-picker">
                <span>Date Range</span>
                <button
                  type="button"
                  className="calendar-week-trigger"
                  aria-expanded={weekPickerOpen}
                  aria-controls="calendar-week-options"
                  onClick={() => setWeekPickerOpen((open) => !open)}
                >
                  <span>
                    {formatWeekDate(weekStart)} – {formatWeekDate(weekEnd)}
                  </span>
                  <Icon file="sidebar/calendar-days.svg" />
                </button>
                {weekPickerOpen && (
                  <div
                    id="calendar-week-options"
                    className="calendar-week-options"
                  >
                    <DatePicker
                      name="calendar-week-date"
                      label="Choose a date in the week"
                      defaultValue={dateIso(selectedDate)}
                      onValueChange={selectCalendarDate}
                    />
                    <small>The week runs Monday through Sunday.</small>
                  </div>
                )}
              </div>
            ) : view === "Monthly" ? (
              <div className="calendar-month-picker" ref={monthPickerRef}>
                <span>Date Range</span>
                <button
                  type="button"
                  className="calendar-week-trigger"
                  aria-expanded={monthPickerOpen}
                  aria-controls="calendar-month-options"
                  onClick={() => {
                    setMonthPickerYear(selectedDate.getFullYear())

                    setMonthPickerOpen((open) => !open)
                  }}
                >
                  <span>
                    {selectedDate.toLocaleDateString("en-US", {
                      month: "long",

                      year: "numeric",
                    })}
                  </span>
                  <Icon file="sidebar/calendar-days.svg" />
                </button>
                {monthPickerOpen && (
                  <div
                    id="calendar-month-options"
                    className="date-picker-panel calendar-month-panel"
                  >
                    <div className="date-picker-header">
                      <strong className="calendar-month-year">
                        {monthPickerYear}
                      </strong>
                      <button
                        type="button"
                        className="date-picker-nav"
                        aria-label="Previous year"
                        onClick={() =>
                          setMonthPickerYear((year) => Math.max(1, year - 1))
                        }
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        className="date-picker-nav"
                        aria-label="Next year"
                        onClick={() =>
                          setMonthPickerYear((year) => Math.min(9999, year + 1))
                        }
                      >
                        ›
                      </button>
                    </div>
                    <div className="date-picker-choices">
                      {Array.from({ length: 12 }, (_, month) => (
                        <button
                          key={month}
                          type="button"
                          className={
                            monthPickerYear === selectedDate.getFullYear() &&
                            month === selectedDate.getMonth()
                              ? "calendar-month-selected"
                              : ""
                          }
                          aria-pressed={
                            monthPickerYear === selectedDate.getFullYear() &&
                            month === selectedDate.getMonth()
                          }
                          onClick={() => {
                            setSelectedDate(
                              new Date(monthPickerYear, month, 1),
                            )

                            setMonthPickerOpen(false)
                          }}
                        >
                          {new Date(2024, month, 1).toLocaleDateString(
                            "en-US",

                            { month: "short" },
                          )}
                        </button>
                      ))}
                    </div>
                    <div className="date-picker-footer">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(new Date())

                          setMonthPickerOpen(false)
                        }}
                      >
                        This month
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <DatePicker
                name="calendar-date"
                label="Date"
                defaultValue={dateIso(selectedDate)}
                onValueChange={selectCalendarDate}
              />
            )}
          </div>
          <div className="view-toggle">
            {["Daily", "Weekly", "Monthly"].map((option) => (
              <button
                key={option}
                className={view === option ? "active" : ""}
                onClick={() => {
                  setView(option)

                  setWeekPickerOpen(false)

                  setMonthPickerOpen(false)
                }}
                type="button"
              >
                {option}
              </button>
            ))}
          </div>
        </div>
        <div className="legend">
          {Array.from(
            new Map(
              filteredRoster.map((item) => [item.shift.id, item.shift]),
            ).values(),
          ).map((shift) => (
            <span key={shift.id}>
              <i
                className="color-dot"
                style={{ backgroundColor: shift.color_code }}
              />
              {shift.name}
            </span>
          ))}
          <button type="button" onClick={onAddSchedule}>
            + Add to Schedule
          </button>
        </div>
        {/* <button
            className="primary"
            type="button"
            onClick={() => {
              // for backend
              // publishing needs a publication record (date range, published_by, published_at)
              // replace this local flag with a Supabase insert/update and refresh()
              setPublished(true);
              toast.success("Schedule marked as published for this view.");
            }}
          >
            {published ? "Published ✓" : "Publish Schedule"}
          </button>
        </div>
        {published && (
          <div className="dash-metric-notice" role="status">
            <span>Schedule marked as published (local view only).</span>
            <button
              type="button"
              className="dash-link"
              onClick={() => setPublished(false)}
            >
              Undo
            </button>
          </div>
        )} */}
        {view === "Daily" && (
          <DailyView selectedDate={selectedDate} roster={filteredRoster} />
        )}
        {view === "Monthly" && (
          <MonthlyView
            selectedDate={selectedDate}
            onSelect={setSelectedDate}
            roster={filteredRoster}
          />
        )}
        {view === "Weekly" && (
          <div className="schedule-content">
            <div className="schedule-table">
              <h3>
                <Icon file="sidebar/calendar-days.svg" /> Weekly Schedule
              </h3>
              <div className="schedule-grid">
                <div className="schedule-row schedule-head">
                  <b>Employee</b>
                  {weekDays.map((day, index) => (
                    <span key={day}>
                      {day}
                      <small>
                        {new Date(
                          weekStart.getFullYear(),

                          weekStart.getMonth(),

                          weekStart.getDate() + index,
                        ).toLocaleDateString("en-US", {
                          month: "short",

                          day: "numeric",
                        })}
                      </small>
                    </span>
                  ))}
                </div>
                {Array.from(
                  new Map(
                    filteredRoster

                      .filter(
                        (item) =>
                          item.schedule_date >= isoDate(weekStart) &&
                          item.schedule_date <= isoDate(weekEnd),
                      )

                      .map((item) => [item.employee.id, item.employee]),
                  ).values(),
                ).map((employee) => (
                  <div className="schedule-row" key={employee.id}>
                    <b>{employee.name}</b>
                    {Array.from({ length: 7 }, (_, index) => {
                      const day = new Date(
                        weekStart.getFullYear(),

                        weekStart.getMonth(),

                        weekStart.getDate() + index,
                      )

                      const dayAssignments = filteredRoster.filter(
                        (item) =>
                          item.employee.id === employee.id &&
                          item.schedule_date === isoDate(day),
                      )

                      return (
                        <span key={isoDate(day)}>
                          {dayAssignments.map((item) => (
                            <i
                              className="shift"
                              key={item.id}
                              title={item.shift.name}
                              style={{ backgroundColor: item.shift.color_code }}
                            >
                              {item.shift.name}
                            </i>
                          ))}
                        </span>
                      )
                    })}
                  </div>
                ))}
                {!filteredRoster.some(
                  (item) =>
                    item.schedule_date >= isoDate(weekStart) &&
                    item.schedule_date <= isoDate(weekEnd),
                ) && (
                  <p className="empty">
                    No assignments match these filters this week.
                  </p>
                )}
              </div>
            </div>
            <aside className="on-duty">
              <h3>
                <Icon file="sidebar/calendar-days.svg" /> Employees on Duty{" "}
                <span>
                  {
                    filteredRoster.filter(
                      (item) =>
                        item.schedule_date >= isoDate(weekStart) &&
                        item.schedule_date <= isoDate(weekEnd),
                    ).length
                  }{" "}
                  scheduled
                </span>
              </h3>
              {filteredRoster

                .filter(
                  (item) =>
                    item.schedule_date >= isoDate(weekStart) &&
                    item.schedule_date <= isoDate(weekEnd),
                )

                .map((item) => (
                  <div className="on-duty-row" key={item.id}>
                    <SchedulePerson
                      name={item.employee.name}
                      detail={`${item.employee.office_name} · ${new Date(`${item.schedule_date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}
                    />
                    <span
                      className="shift"
                      style={{ backgroundColor: item.shift.color_code }}
                    >
                      {item.shift.name}
                    </span>
                  </div>
                ))}
            </aside>
          </div>
        )}
      </section>
    </>
  )
}

function ShiftTypes() {
  const { shift_types: shifts, loading, error, refresh } = useShiftTypes()

  const [tone, setTone] = useState<Tone>("mint")

  const [search, setSearch] = useState("")

  const [saved, setSaved] = useState(false)

  const [editingShift, setEditingShift] =
    useState<typeof shifts[number] | null>(null)

  const formRef = useRef<HTMLFormElement>(null)

  const [shiftToDelete, setShiftToDelete] = useState<{
    id: string

    name: string

    is_active: boolean
  } | null>(null)

  const deleteDialogRef = useRef<HTMLDialogElement>(null)

  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    const dialog = deleteDialogRef.current

    if (shiftToDelete && dialog && !dialog.open) dialog.showModal()
  }, [shiftToDelete])

  useEffect(() => {
    if (!editingShift) return

    setTone(
      (Object.keys(toneColors) as Tone[]).find(
        (key) =>
          toneColors[key].toLowerCase() ===
          editingShift.color_code.toLowerCase(),
      ) ?? "mint",
    )
  }, [editingShift])

  const visible = shifts.filter((shift) =>
    shift.name.toLowerCase().includes(search.trim().toLowerCase()),
  )

  // for backend
  // insert/update shift_types: name, code, start_time, end_time, color_code, is_active,
  // unpaid_break_minutes, paid_break_minutes, grace_period_in_minutes, early_out_threshold_minutes
  // delete dialog permanently deletes by id

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const form = event.currentTarget

    const data = new FormData(form)

    const text = (key: string) => String(data.get(key) ?? "")

    const payload = {
      name: text("name"),

      code: text("code").toUpperCase(),

      start_time: text("start"),

      end_time: text("end"),

      color_code: toneColors[tone],

      is_active: text("status") !== "Inactive",

      unpaid_break_minutes: Number(text("unpaid_break_minutes")) || 0,

      paid_break_minutes: Number(text("paid_break_minutes")) || 0,

      grace_period_in_minutes: text("grace_period_in_minutes")
        ? Number(text("grace_period_in_minutes"))
        : null,

      early_out_threshold_minutes: text("early_out_threshold_minutes")
        ? Number(text("early_out_threshold_minutes"))
        : null,
    }

    const { error } = editingShift
      ? await supabase

          .from("shift_types")

          .update(payload)

          .eq("id", editingShift.id)
      : await supabase.from("shift_types").insert(payload)

    if (error) {
      toast.error(`Could not save shift: ${error.message}`)

      return
    }

    await refresh()

    form.reset()

    setEditingShift(null)

    setTone("mint")

    setSaved(true)

    window.setTimeout(() => setSaved(false), 3000)
  }

  return (
    <div className="shift-layout">
      <section className="shift-list card">
        <div className="title-row">
          <div>
            <h2>
              <Icon file="schedule-management/clock.svg" />
              Shift Types
            </h2>
            <p>Create and manage shift types used for employee scheduling.</p>
          </div>
          <SearchInput
            className="shift-search"
            value={search}
            onValueChange={setSearch}
            placeholder="Search shift type..."
          />
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Shift Time",

                  "Start Time",

                  "End Time",

                  "Break Time",

                  "Total Hours",

                  "Color",

                  "Status",

                  "Action",
                ].map((heading) => (
                  <th key={heading}>{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8}>Loading shift types…</td>
                </tr>
              ) : (
                visible.map((shift) => (
                  <tr key={shift.id}>
                    <td>{shift.name}</td>
                    <td>{formatShiftTime(shift.start_time)}</td>
                    <td>{formatShiftTime(shift.end_time)}</td>
                    <td>
                      {shift.unpaid_break_minutes + shift.paid_break_minutes}{" "}
                      min
                    </td>
                    <td>{(shift.total_paid_minutes / 60).toFixed(1)} hours</td>
                    <td>
                      <i
                        className="color-block"
                        style={{ backgroundColor: shift.color_code }}
                      />
                    </td>
                    <td>
                      <span
                        className={`status ${
                          shift.is_active ? "" : "inactive"
                        }`}
                      >
                        {shift.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="row-actions">
                      <button
                        aria-label={`Edit ${shift.name}`}
                        type="button"
                        onClick={() => {
                          setEditingShift(shift)

                          formRef.current?.scrollIntoView({
                            behavior: "smooth",

                            block: "center",
                          })
                        }}
                      >
                        <svg
                          className="icon"
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L12 14l-4 1 1-4z" />
                        </svg>
                      </button>
                      <button
                        aria-label={`Delete ${shift.name}`}
                        onClick={(event) => {
                          deleteTriggerRef.current = event.currentTarget

                          setShiftToDelete(shift)
                        }}
                        type="button"
                      >
                        <svg
                          className="icon"
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M3 6h18M19 6l-1 14H6L5 6M9 6V4h6v2M10 11v5M14 11v5" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          {error && (
            <p className="empty" role="alert">
              {error}
            </p>
          )}
          {!loading && visible.length === 0 && (
            <p className="empty">No shift types match your search.</p>
          )}
        </div>
      </section>

      <dialog
        className="shift-delete-dialog"
        ref={deleteDialogRef}
        aria-labelledby="shift-delete-title"
        aria-describedby="shift-delete-description"
        onClose={() => {
          setShiftToDelete(null)

          deleteTriggerRef.current?.focus()
        }}
      >
        <div className="shift-delete-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 6h18M19 6l-1 14H6L5 6M9 6V4h6v2M10 11v5M14 11v5" />
          </svg>
        </div>
        <h2 id="shift-delete-title">Delete shift type?</h2>
        <p id="shift-delete-description">
          Delete <strong>{shiftToDelete?.name}</strong>? This cannot be undone.
        </p>
        <div className="shift-delete-actions">
          <button
            type="button"
            autoFocus
            onClick={() => deleteDialogRef.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            className="shift-delete-confirm"
            onClick={async () => {
              if (shiftToDelete) {
                const { error } = await supabase

                  .from("shift_types")

                  .delete()

                  .eq("id", shiftToDelete.id)

                if (error) toast.error(error.message)
                else await refresh()
              }

              deleteDialogRef.current?.close()
            }}
          >
            Delete
          </button>
        </div>
      </dialog>

      <form
        key={editingShift?.id ?? "new-shift"}
        ref={formRef}
        className="shift-form card"
        onSubmit={submit}
      >
        <h2>
          <span className="shift-add-icon" aria-hidden="true">
            {editingShift ? "✎" : "+"}
          </span>{" "}
          {editingShift ? `Edit ${editingShift.name}` : "Add New Shift Type"}
        </h2>
        <div className="field-grid">
          <label>
            <span>Shift Name*</span>
            <input
              name="name"
              placeholder="e.g. Morning Shift"
              defaultValue={editingShift?.name ?? ""}
              required
            />
          </label>
          <label>
            <span>Shift Code*</span>
            <input
              name="code"
              placeholder="e.g. MORNING"
              defaultValue={editingShift?.code ?? ""}
              required
            />
          </label>
          <label>
            <span>Start Time*</span>
            <input
              type="time"
              name="start"
              defaultValue={editingShift?.start_time.slice(0, 5) ?? ""}
              required
            />
          </label>
          <label>
            <span>End Time*</span>
            <input
              type="time"
              name="end"
              defaultValue={editingShift?.end_time.slice(0, 5) ?? ""}
              required
            />
          </label>
          <label>
            <span>Unpaid Break (minutes)</span>
            <input
              type="number"
              name="unpaid_break_minutes"
              min="0"
              step="1"
              defaultValue={editingShift?.unpaid_break_minutes ?? 0}
            />
          </label>
          <label>
            <span>Paid Break (minutes)</span>
            <input
              type="number"
              name="paid_break_minutes"
              min="0"
              step="1"
              defaultValue={editingShift?.paid_break_minutes ?? 0}
            />
          </label>
          <label>
            <span>Grace Period (minutes)</span>
            <input
              type="number"
              name="grace_period_in_minutes"
              min="0"
              step="1"
              placeholder="Optional"
              defaultValue={editingShift?.grace_period_in_minutes ?? ""}
            />
          </label>
          <label>
            <span>Early Out Threshold (minutes)</span>
            <input
              type="number"
              name="early_out_threshold_minutes"
              min="0"
              step="1"
              placeholder="Optional"
              defaultValue={editingShift?.early_out_threshold_minutes ?? ""}
            />
          </label>
          <div className="swatch-field">
            <span>Shift Color*</span>
            <div className="swatches">
              {tones.map((item) => (
                <button
                  aria-label={`${item} color`}
                  aria-pressed={tone === item}
                  className={`swatch tone-${item} ${
                    tone === item ? "selected" : ""
                  }`}
                  key={item}
                  onClick={() => setTone(item)}
                  type="button"
                >
                  {tone === item && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m5 12 4 4L19 6" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          </div>
          <SelectField
            label="Status*"
            name="status"
            options={["Active", "Inactive"]}
            placeholder="Select status"
            defaultValue={
              editingShift
                ? editingShift.is_active
                  ? "Active"
                  : "Inactive"
                : "Active"
            }
            wide
          />
        </div>
        <div className="form-actions">
          <button
            onClick={() => {
              setTone("mint")

              setEditingShift(null)
            }}
            type="reset"
          >
            Cancel
          </button>
          <button className="primary" type="submit">
            <Icon file="add-employee/save.svg" />{" "}
            {editingShift ? "Update Shift Type" : "Save Shift Type"}
          </button>
        </div>
        {saved && (
          <div className="toast" role="status">
            Shift type saved successfully.
          </div>
        )}
      </form>
    </div>
  )
}

function PanelTitle({
  title,

  subtitle,

  icon = "c1b56.svg",
}: {
  title: string

  subtitle: string

  icon?: string
}) {
  return (
    <div className="panel-title">
      <Icon file={icon} />
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
    </div>
  )
}

// function ScheduleSelect({
//   label,
//   children,
// }: {
//   label: string;
//   children: ReactNode;
// }) {
//   return (
//     <div className="sched-field">
//       <span>{label}</span>
//       <Dropdown aria-label={label} defaultValue="">
//         <option value="">{children}</option>
//       </Dropdown>
//     </div>
//   );
// }
// function ShiftPill({ shift }: { shift: string }) {
//   return (
//     <span className={`shift-pill ${shift.toLowerCase()}`}>
//       <strong>{shift}</strong>
//       <small>{shiftTimes[shift]?.replace(/\s+(AM|PM)/g, "\u00a0$1")}</small>
//     </span>
//   );
// }

function AssignShifts() {
  const {
    shift_assignments: assignments,

    loading,

    error,

    refresh,
  } = useShiftAssignments()

  const { shift_types } = useShiftTypes()

  const { employees } = useEmployees()

  const [employeeId, setEmployeeId] = useState("")

  const [shiftTypeId, setShiftTypeId] = useState("")

  const [assignmentToRemove, setAssignmentToRemove] = useState<string | null>(
    null,
  )

  const [clearListRequested, setClearListRequested] = useState(false)

  const removeDialogRef = useRef<HTMLDialogElement>(null)

  const clearDialogRef = useRef<HTMLDialogElement>(null)

  const clearTriggerRef = useRef<HTMLButtonElement>(null)

  const removeTriggerRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (
      assignmentToRemove !== null &&
      removeDialogRef.current &&
      !removeDialogRef.current.open
    )
      removeDialogRef.current.showModal()
  }, [assignmentToRemove])

  useEffect(() => {
    if (
      clearListRequested &&
      clearDialogRef.current &&
      !clearDialogRef.current.open
    )
      clearDialogRef.current.showModal()
  }, [clearListRequested])

  const [selectedDate, setSelectedDate] = useState(() => new Date())

  const scheduleDate = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`

  const selectedShift = shift_types.find((shift) => shift.id === shiftTypeId)

  const intervalFor = (
    dateValue: string,

    shift: typeof shift_types[number],
  ) => {
    const day = Date.parse(`${dateValue}T00:00:00Z`) / 60000

    const start = shift.start_time.split(":").map(Number)

    const end = shift.end_time.split(":").map(Number)

    const startMinute = day + start[0] * 60 + start[1]

    let endMinute = day + end[0] * 60 + end[1]

    if (shift.crosses_midnight || endMinute <= startMinute) endMinute += 1440

    return { start: startMinute, end: endMinute }
  }

  const findConflict = (
    records: { employee: string; shift_type: string; schedule_date: string }[],
  ) => {
    if (!employeeId || !selectedShift) return null

    const candidate = intervalFor(scheduleDate, selectedShift)

    return (
      records.find((record) => {
        if (record.employee !== employeeId) return false

        const existingShift = shift_types.find(
          (shift) => shift.id === record.shift_type,
        )

        if (!existingShift) return false

        const existing = intervalFor(record.schedule_date, existingShift)

        return candidate.start < existing.end && existing.start < candidate.end
      }) ?? null
    )
  }

  // for backend
  // add: inserts shift_assignments (employee, shift_type, schedule_date) after an overlap query
  // on the selected date and adjacent dates using shift_types start/end/crosses_midnight
  // remove: deletes one assignment by id. Clear: deletes all listed assignments by id

  const visibleConflict = findConflict(assignments)

  return (
    <div className="assign-layout sched-pane">
      <section className="card assignment-card">
        <div className="title-row">
          <div>
            <h2>
              <Icon file="dashboard/user-round-check.svg" />
              Assign Employee to Shift
            </h2>
            <p>
              Select an employee, date, and shift to create schedule assignment.
            </p>
          </div>
        </div>
        <div className="assign-fields">
          <label className="sched-field">
            <span>Employee*</span>
            <Dropdown
              aria-label="Employee"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
            >
              <option value="">Select employee</option>
              {employees

                .filter((e) => e.status === "active")

                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.agency_employee_no})
                  </option>
                ))}
            </Dropdown>
          </label>
          <label className="sched-field">
            <span>Shift*</span>
            <Dropdown
              aria-label="Shift"
              value={shiftTypeId}
              onChange={(e) => setShiftTypeId(e.target.value)}
            >
              <option value="">Select shift</option>
              {shift_types

                .filter((s) => s.is_active)

                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({formatShiftTime(s.start_time)}–
                    {formatShiftTime(s.end_time)})
                  </option>
                ))}
            </Dropdown>
          </label>
          <div className="sched-field">
            <DatePicker
              name="assign-date"
              label="Date*"
              defaultValue={scheduleDate}
              onValueChange={(value) => {
                if (value) {
                  const [year, month, day] = value.split("-").map(Number)

                  setSelectedDate(new Date(year, month - 1, day))
                }
              }}
            />
          </div>
        </div>
        <div className="time-summary">
          <div>
            <strong>Shift Time</strong>
            <span>
              {shift_types.find((s) => s.id === shiftTypeId)
                ? `${formatShiftTime(shift_types.find((s) => s.id === shiftTypeId)!.start_time)} - ${formatShiftTime(shift_types.find((s) => s.id === shiftTypeId)!.end_time)}`
                : "Select a shift"}
            </span>
          </div>
          <div>
            <strong>Break Time</strong>
            <span>
              {(() => {
                const s = shift_types.find((x) => x.id === shiftTypeId)

                return s
                  ? `${s.unpaid_break_minutes + s.paid_break_minutes} minutes`
                  : "—"
              })()}
            </span>
          </div>
          <div>
            <strong>Total Hours</strong>
            <span>
              {shift_types.find((s) => s.id === shiftTypeId)
                ? `${(shift_types.find((s) => s.id === shiftTypeId)!.total_paid_minutes / 60).toFixed(1)} hours`
                : "—"}
            </span>
          </div>
          <button
            className="primary"
            onClick={async () => {
              if (!employeeId || !shiftTypeId) {
                toast.error("Select an employee and shift first.")

                return
              }

              const previousDate = new Date(
                selectedDate.getFullYear(),

                selectedDate.getMonth(),

                selectedDate.getDate() - 1,
              )

              const nextDate = new Date(
                selectedDate.getFullYear(),

                selectedDate.getMonth(),

                selectedDate.getDate() + 1,
              )

              const { data: nearbyAssignments, error: conflictLookupError } =
                await supabase

                  .from("shift_assignments")

                  .select("employee, shift_type, schedule_date")

                  .eq("employee", employeeId)

                  .gte(
                    "schedule_date",

                    `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, "0")}-${String(previousDate.getDate()).padStart(2, "0")}`,
                  )

                  .lte(
                    "schedule_date",

                    `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}-${String(nextDate.getDate()).padStart(2, "0")}`,
                  )

              if (conflictLookupError) {
                toast.error(
                  `Could not check schedule conflicts: ${conflictLookupError.message}`,
                )

                return
              }

              const conflict = findConflict(nearbyAssignments ?? [])

              if (conflict) {
                const conflictingShift = shift_types.find(
                  (shift) => shift.id === conflict.shift_type,
                )

                toast.error(
                  `Schedule conflict: ${conflictingShift?.name ?? "Existing shift"} on ${new Date(`${conflict.schedule_date}T00:00:00`).toLocaleDateString()} overlaps this shift.`,
                )

                await refresh()

                return
              }

              const { error } = await supabase

                .from("shift_assignments")

                .insert({
                  employee: employeeId,

                  shift_type: shiftTypeId,

                  schedule_date: scheduleDate,
                })

              if (error) toast.error(`Could not assign shift: ${error.message}`)
              else {
                await refresh()

                toast.success("Shift assigned.")
              }
            }}
            disabled={!employeeId || !shiftTypeId}
            type="button"
          >
            ＋ Add To Schedule List
          </button>
        </div>
        <section className="card schedule-list">
          <h3 className="data-title-row">
            <span className="office-actions">
              <Icon file="sidebar/calendar-days.svg" /> Assigned Schedule List{" "}
              <b>{assignments.length}</b>
            </span>
            <button
              ref={clearTriggerRef}
              onClick={() => setClearListRequested(true)}
              disabled={assignments.length === 0}
              type="button"
              className="office-expand-all"
            >
              Clear List
            </button>
          </h3>
          <div className="assigned-head">
            <span>Employee</span>
            <span>Date</span>
            <span>Shift</span>
            <span>Remove</span>
          </div>
          <div
            className="assigned-rows"
            role="region"
            aria-label="Assigned schedules"
            tabIndex={0}
          >
            {loading ? (
              <p>Loading assignments…</p>
            ) : error ? (
              <p role="alert">{error}</p>
            ) : (
              assignments.map((item) => {
                const employee = employees.find((e) => e.id === item.employee)

                const shift = shift_types.find((s) => s.id === item.shift_type)

                return (
                  <div className="assigned-row" key={item.id}>
                    <div>
                      <strong>{employee?.name ?? "Unknown employee"}</strong>
                      <small>
                        {employee?.agency_employee_no ?? item.employee}
                      </small>
                    </div>
                    <span>
                      {new Date(
                        `${item.schedule_date}T00:00:00`,
                      ).toLocaleDateString()}
                    </span>
                    <span className="flex flex-col items-start gap-1.5">
                      <i
                        className="dv-pill"
                        style={{
                          backgroundColor: shift?.color_code,

                          color: "#111827",
                        }}
                      >
                        {shift?.name ?? "Unknown shift"}
                      </i>
                      <small>
                        {shift
                          ? `${formatShiftTime(shift.start_time)} – ${formatShiftTime(shift.end_time)}`
                          : ""}
                      </small>
                    </span>
                    <button
                      aria-label={`Remove ${item.id}`}
                      onClick={(event) => {
                        removeTriggerRef.current = event.currentTarget

                        setAssignmentToRemove(item.id)
                      }}
                      type="button"
                    >
                      <svg
                        className="icon"
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M3 6h18M19 6l-1 14H6L5 6M9 6V4h6v2M10 11v5M14 11v5" />
                      </svg>
                    </button>
                  </div>
                )
              })
            )}
          </div>
          <dialog
            className="shift-delete-dialog"
            ref={removeDialogRef}
            aria-labelledby="assignment-remove-title"
            aria-describedby="assignment-remove-description"
            onClose={() => {
              setAssignmentToRemove(null)

              removeTriggerRef.current?.focus()
            }}
          >
            <div className="shift-delete-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 6h18M19 6l-1 14H6L5 6M9 6V4h6v2M10 11v5M14 11v5" />
              </svg>
            </div>
            <h2 id="assignment-remove-title">Remove schedule?</h2>
            <p id="assignment-remove-description">
              Remove the selected assignment scheduled for{" "}
              {assignmentToRemove
                ? new Date(
                    `${assignments.find((item) => item.id === assignmentToRemove)?.schedule_date}T00:00:00`,
                  ).toLocaleDateString()
                : ""}
              ?
            </p>
            <div className="shift-delete-actions">
              <button
                type="button"
                autoFocus
                onClick={() => removeDialogRef.current?.close()}
              >
                Cancel
              </button>
              <button
                type="button"
                className="shift-delete-confirm"
                onClick={async () => {
                  if (assignmentToRemove !== null) {
                    const { error } = await supabase

                      .from("shift_assignments")

                      .delete()

                      .eq("id", assignmentToRemove)

                    if (error) toast.error(error.message)
                    else await refresh()
                  }

                  removeDialogRef.current?.close()
                }}
              >
                Remove
              </button>
            </div>
          </dialog>
          <dialog
            className="shift-delete-dialog"
            ref={clearDialogRef}
            aria-labelledby="clear-schedules-title"
            aria-describedby="clear-schedules-description"
            onClose={() => {
              setClearListRequested(false)

              clearTriggerRef.current?.focus()
            }}
          >
            <div className="shift-delete-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 6h18M19 6l-1 14H6L5 6M9 6V4h6v2M10 11v5M14 11v5" />
              </svg>
            </div>
            <h2 id="clear-schedules-title">Clear schedule list?</h2>
            <p id="clear-schedules-description">
              Are you sure you want to remove all {assignments.length}{" "}
              assignments?
            </p>
            <div className="shift-delete-actions">
              <button
                type="button"
                autoFocus
                onClick={() => clearDialogRef.current?.close()}
              >
                Cancel
              </button>
              <button
                type="button"
                className="shift-delete-confirm"
                onClick={async () => {
                  for (const item of assignments) {
                    const { error } = await supabase

                      .from("shift_assignments")

                      .delete()

                      .eq("id", item.id)

                    if (error) {
                      toast.error(error.message)

                      clearDialogRef.current?.close()

                      return
                    }
                  }

                  await refresh()

                  clearDialogRef.current?.close()
                }}
              >
                Clear
              </button>
            </div>
          </dialog>
        </section>
      </section>
      <aside className="assign-side">
        <section
          className={`card conflict${visibleConflict ? " has-conflict" : ""}`}
        >
          <h3>
            <Icon file="sidebar/shield-user.svg" /> Schedule Conflict Check
          </h3>
          <div
            className={`success-banner${
              visibleConflict ? " conflict-banner" : ""
            }`}
          >
            <b>
              {visibleConflict ? "!" : employeeId && selectedShift ? "✓" : "i"}
            </b>
            <span>
              <strong>
                {visibleConflict
                  ? "Schedule conflict detected"
                  : employeeId && selectedShift
                    ? "No overlapping shift found"
                    : "Conflict check"}
              </strong>
              <small>
                {visibleConflict
                  ? `${shift_types.find((shift) => shift.id === visibleConflict.shift_type)?.name ?? "Existing shift"} overlaps the selected shift on ${new Date(`${visibleConflict.schedule_date}T00:00:00`).toLocaleDateString()}.`
                  : employeeId && selectedShift
                    ? "The selected shift does not overlap this employee’s current assignments."
                    : "Choose an employee and shift to check for overlapping assignments."}
              </small>
            </span>
          </div>
          <ul>
            <li>
              Checks assignments on the selected date and adjacent dates,
              including overnight shifts.
            </li>
            <li>Overlapping assignments are blocked before they are added.</li>
          </ul>
        </section>
        <section className="shift-legend">
          <strong>Available Shifts</strong>
          {shift_types

            .filter((s) => s.is_active)

            .map((shift) => (
              <div className="legend-row" key={shift.id}>
                <i style={{ backgroundColor: shift.color_code }} />
                <span>
                  <b>{shift.name}</b>
                  <small>
                    {formatShiftTime(shift.start_time)} –{" "}
                    {formatShiftTime(shift.end_time)}
                  </small>
                </span>
              </div>
            ))}
        </section>
      </aside>
    </div>
  )
}

// function ScheduleFilters({ history = false }: { history?: boolean }) {
//   return (
//     <div className="data-filters">
//       <ScheduleSelect label={history ? "Date Range" : "Status"}>
//         {history ? "Apr 01, 2025 – Apr 30, 2025" : "All Status"}
//       </ScheduleSelect>
//       <ScheduleSelect label="Office">All Office</ScheduleSelect>
//       {history && (
//         <ScheduleSelect label="Employee">All Employee</ScheduleSelect>
//       )}
//       {!history && (
//         <ScheduleSelect label="Date Range">
//           Apr 21, 2025 – Apr 27, 2025
//         </ScheduleSelect>
//       )}
//       <ScheduleSelect label={history ? "Change Type" : "Request Type"}>
//         All Types
//       </ScheduleSelect>
//     </div>
//   );
// }
// function DetailLabel({
//   label,
//   children,
// }: {
//   label: string;
//   children: ReactNode;
// }) {
//   return (
//     <div className="detail-item">
//       <strong>{label}</strong>
//       <span>{children}</span>
//     </div>
//   );
// }

function PersonLine({ name, id }: { name: string; id: string }) {
  return (
    <span className="person-line">
      <Icon file="f397c.svg" />
      <span>
        {name}
        <small>{id}</small>
      </span>
    </span>
  )
}

function TablePagination({
  label,

  pages,

  page = 1,

  onPageChange,
}: {
  label: string

  pages: number

  page?: number

  onPageChange?: (page: number) => void
}) {
  return (
    <div className="pagination">
      <span>{label}</span>
      {pages > 1 && (
        <div>
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange?.(page - 1)}
          >
            ‹
          </button>
          {Array.from({ length: pages }, (_, i) => (
            <button
              className={i + 1 === page ? "current" : ""}
              key={i}
              type="button"
              onClick={() => onPageChange?.(i + 1)}
            >
              {i + 1}
            </button>
          ))}
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => onPageChange?.(page + 1)}
          >
            ›
          </button>
        </div>
      )}
    </div>
  )
}

// function RequestDetails({
//   status,
//   setStatus,
// }: {
//   status: string;
//   setStatus: (value: string) => void;
// }) {
//   return (
//     <aside className="card details">
//       <h3>
//         <Icon file="87fc5.svg" /> Request Details
//       </h3>
//       <div className="request-id">
//         <span className={`request-status ${status.toLowerCase()}`}>
//           {status}
//         </span>
//         <span>
//           Request ID: <b>REQ-2025-003</b>
//         </span>
//       </div>
//       <DetailLabel label="Employee">
//         <PersonLine name="Maria Santos" id="EMP-2025-1050" />
//       </DetailLabel>
//       <DetailLabel label="Office">Administrative</DetailLabel>
//       <DetailLabel label="Current Shift">
//         <ShiftPill shift="Morning" />
//       </DetailLabel>
//       <DetailLabel label="Requested Shift">
//         <ShiftPill shift="Afternoon" />
//       </DetailLabel>
//       <DetailLabel label="Requested Date">April 23, 2025</DetailLabel>
//       <DetailLabel label="Requested On">April 20, 2025, 10:32 AM</DetailLabel>
//       <DetailLabel label="Reason">
//         <p className="reason">
//           I have a personal appointment scheduled in the morning that I need to
//           attend. Because of this, I would like to kindly request an afternoon
//           shift instead.
//         </p>
//       </DetailLabel>
//       <div className="decision">
//         <button onClick={() => setStatus("Rejected")} type="button">
//           × &nbsp; Reject
//         </button>
//         <button
//           className="primary"
//           onClick={() => setStatus("Approved")}
//           type="button"
//         >
//           ✓ &nbsp; Approve
//         </button>
//       </div>
//     </aside>
//   );
// }
// function ShiftRequests() {
//   const [query, setQuery] = useState("");
//   const [status, setStatus] = useState("Pending");
//   const rows = useMemo(
//     () =>
//       shiftRequests.filter((row) =>
//         row.join(" ").toLowerCase().includes(query.toLowerCase()),
//       ),
//     [query],
//   );
//   return (
//     <>
//       <StatCards stats={requestStats} />
//       <div className="data-layout sched-pane">
//         <section className="card data-card">
//           <div className="data-title-row">
//             <PanelTitle
//               title="Shift Change Requests"
//               subtitle="View and manage employee requests for shift changes."
//             />
//             <label className="table-search">
//               <Icon file="bfdda.svg" />
//               <input
//                 value={query}
//                 onChange={(e) => setQuery(e.target.value)}
//                 placeholder="Search requests..."
//               />
//             </label>
//           </div>
//           <ScheduleFilters />
//           <div className="table-wrap">
//             <table>
//               <thead>
//                 <tr>
//                   {[
//                     "Employee",
//                     "Office",
//                     "Current Shift",
//                     "Requested Shift",
//                     "Date",
//                     "Reason",
//                     "Status",
//                     "Action",
//                   ].map((heading) => (
//                     <th key={heading}>{heading}</th>
//                   ))}
//                 </tr>
//               </thead>
//               <tbody>
//                 {rows.map((row) => (
//                   <tr key={row[1]}>
//                     <td>
//                       <PersonLine name={row[0]} id={row[1]} />
//                     </td>
//                     <td>{row[2]}</td>
//                     <td>
//                       <ShiftPill shift={row[3]} />
//                     </td>
//                     <td>
//                       <ShiftPill shift={row[4]} />
//                     </td>
//                     <td>{row[5]}</td>
//                     <td>{row[6]}</td>
//                     <td>
//                       <span
//                         className={`request-status ${row[7].toLowerCase()}`}
//                       >
//                         {row[7]}
//                       </span>
//                     </td>
//                     <td>
//                       <button className="more" type="button">
//                         <Icon file="a3beb.svg" />
//                       </button>
//                     </td>
//                   </tr>
//                 ))}
//               </tbody>
//             </table>
//           </div>
//           <TablePagination
//             label={`Showing 1-${rows.length} of 12 request`}
//             pages={2}
//           />
//         </section>
//         <RequestDetails status={status} setStatus={setStatus} />
//       </div>
//     </>
//   );
// }
// function ScheduleHistory() {
//   return (
//     <>
//       <StatCards stats={historyStats} />
//       <div className="data-layout sched-pane">
//         <section className="card data-card">
//           <div className="data-title-row">
//             <PanelTitle
//               title="Schedule History"
//               subtitle="View the history of all schedule changes, including who made the changes and the reason."
//             />
//             <label className="table-search">
//               <Icon file="bfdda.svg" />
//               <input placeholder="Search history..." />
//             </label>
//           </div>
//           <ScheduleFilters history />
//           <div className="empty-table">TABLE</div>
//           <TablePagination
//             label="Showing 1-8 of 42 history records"
//             pages={4}
//           />
//         </section>
//         <aside className="card details history-details">
//           <h3>
//             <Icon file="87fc5.svg" /> Change Details
//           </h3>
//           <DetailLabel label="Change ID:">CHG-2025-042</DetailLabel>
//           <DetailLabel label="Date & Time:">
//             April 27, 2025, 10:32 AM
//           </DetailLabel>
//           <DetailLabel label="Changed by:">Maria Santos</DetailLabel>
//           <DetailLabel label="Employee">
//             <PersonLine name="Juan Dela Cruz" id="EMP-2025-1049" />
//           </DetailLabel>
//           <DetailLabel label="Department">Medical Services</DetailLabel>
//           <div className="shift-change">
//             <div>
//               <strong>Old Shift</strong>
//               <ShiftPill shift="Morning" />
//             </div>
//             <b>→</b>
//             <div>
//               <strong>New Shift</strong>
//               <ShiftPill shift="Afternoon" />
//             </div>
//           </div>
//           <DetailLabel label="Change Type">
//             <span className="request-status approved">Shift Change</span>
//           </DetailLabel>
//           <DetailLabel label="Reason">
//             <p className="note">
//               Personal appointment. Employee requested to attend to a family
//               event.
//             </p>
//           </DetailLabel>
//           <DetailLabel label="Remarks">
//             <p className="note">Approved. No schedule conflict detected.</p>
//           </DetailLabel>
//         </aside>
//       </div>
//     </>
//   );
// }

function ScheduleReport() {
  const roster = useScheduleRoster()

  const { shift_types } = useShiftTypes()

  const [selectedSlice, setSelectedSlice] = useState<string | null>(null)

  const [hoveredSlice, setHoveredSlice] = useState<string | null>(null)

  const [selectedDepartmentBar, setSelectedDepartmentBar] =
    useState<string | null>(null)

  const [hoveredDepartmentBar, setHoveredDepartmentBar] =
    useState<string | null>(null)

  const activeDepartmentBar = hoveredDepartmentBar ?? selectedDepartmentBar

  const activeSlice = hoveredSlice ?? selectedSlice

  const toggleSlice = (label: string) =>
    setSelectedSlice((current) => (current === label ? null : label))

  const [department, setDepartment] = useState("")

  const [shift, setShift] = useState("")

  const [search, setSearch] = useState("")

  const now = new Date()

  const localDate = (value: Date) =>
    `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`

  const [start, setStart] = useState(() =>
    localDate(new Date(now.getFullYear(), now.getMonth(), 1)),
  )

  const [end, setEnd] = useState(() => localDate(now))

  const [rangeOpen, setRangeOpen] = useState(false)

  const [generatedRange, setGeneratedRange] = useState<{
    start: string

    end: string
  } | null>(null)

  const formatRangeDate = (value: string) => {
    if (!value) return "Select date"

    const [year, month, day] = value.split("-").map(Number)

    return new Date(year, month - 1, day).toLocaleDateString("en-US", {
      month: "short",

      day: "numeric",

      year: "numeric",
    })
  }

  // for backend
  // report data comes from shift_assignments via useScheduleRoster (already Supabase-backed)
  // replace with an aggregated Supabase query if the report needs server-side totals

  const reportRows = roster

    .filter((item) => item.schedule_date >= start && item.schedule_date <= end)

    .filter((item) => !department || item.employee.office_name === department)

    .filter((item) => !shift || item.shift.name === shift)

    .filter((item) =>
      `${item.employee.name} ${item.employee.agency_employee_no}`

        .toLowerCase()

        .includes(search.trim().toLowerCase()),
    )

    .map((item) => ({
      id: item.id,

      employee: item.employee.name,

      agencyEmployeeNo: item.employee.agency_employee_no,

      department: item.employee.office_name || "Unassigned",

      shift: item.shift.name,

      color: item.shift.color_code,

      paidMinutes: item.shift.total_paid_minutes,

      date: item.schedule_date,

      hours: `${(item.shift.total_paid_minutes / 60).toFixed(1)} hrs`,
    }))

  const shiftCounts = new Map<string, { count: number; color: string }>()

  reportRows.forEach((row) => {
    const entry = shiftCounts.get(row.shift) ?? {
      count: 0,
      color: row.color,
    }

    entry.count += 1

    shiftCounts.set(row.shift, entry)
  })

  let sliceOffset = 0

  const slices = Array.from(shiftCounts, ([label, entry]) => {
    const percent = reportRows.length
      ? (entry.count / reportRows.length) * 100
      : 0

    const slice = {
      label,
      count: entry.count,
      percent,
      color: entry.color,
      offset: sliceOffset,
    }
    sliceOffset += percent
    return slice
  })

  const departmentCounts = new Map<string, number>()

  reportRows.forEach((row) =>
    departmentCounts.set(
      row.department,
      (departmentCounts.get(row.department) ?? 0) + 1,
    ),
  )

  const departmentBars = Array.from(departmentCounts).sort(
    (a, b) => b[1] - a[1],
  )

  const maxBar = Math.max(1, ...departmentBars.map(([, value]) => value))

  const departments = departmentBars.map(([name]) => name)

  const scheduledEmployees = new Set(
    reportRows.map((row) => row.agencyEmployeeNo),
  ).size

  const scheduledHours =
    reportRows.reduce((sum, row) => sum + row.paidMinutes, 0) / 60
  const reportDays = new Set(reportRows.map((row) => row.date)).size || 1

  // for backend
  // browser-side exports are built from the same reportRows used by the table
  // replace with a Supabase query + server-generated PDF/XLSX when official exports are needed

  const exportCsv = () => {
    const header = ["#", "Employee", "Department", "Shift", "Date", "Hours"]

    const lines = reportRows.map((row, index) => [
      String(index + 1),
      row.employee,
      row.department,
      row.shift,
      row.date,
      row.hours,
    ])

    const csv = [header, ...lines]
      .map((line) =>
        line.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","),
      )
      .join("\n")

    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    )
    const link = document.createElement("a")

    link.href = url
    link.download = `schedule-report-${start}-to-${end}.csv`
    link.click()

    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  const exportPdf = () => {
    window.print()
  }

  return (
    <div className="report-page">
      <section className="card report-header">
        <div className="title-row">
          <div>
            <h2>
              <Icon file="c1b56.svg" />
              Schedule Reports
            </h2>
            <p>
              View reports on employee schedules, staffing, and shift
              distribution.
            </p>
          </div>
        </div>
        <div className="report-actions">
          <div className="report-range">
            <button
              type="button"
              className="report-range-trigger"
              aria-expanded={rangeOpen}
              aria-controls="report-range-fields"
              onClick={() => setRangeOpen((open) => !open)}
            >
              <Icon file="sidebar/calendar-days.svg" />
              <span>
                {formatRangeDate(start)} – {formatRangeDate(end)}
              </span>
              <svg
                className="report-range-chevron"
                aria-hidden="true"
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
            {rangeOpen && (
              <div className="report-dates" id="report-range-fields">
                <DatePicker
                  name="report-start"
                  label="From"
                  defaultValue={start}
                  onValueChange={setStart}
                />
                <DatePicker
                  name="report-end"
                  label="To"
                  defaultValue={end}
                  onValueChange={setEnd}
                />
              </div>
            )}
          </div>
          <button
            type="button"
            className="primary report-generate"
            disabled={!start || !end || start > end}
            onClick={() => {
              setGeneratedRange({ start, end })
              setRangeOpen(false)
            }}
          >
            ✓ &nbsp; Generate Report
          </button>
        </div>
      </section>
      {start && end && start > end && (
        <div className="report-notice" role="alert">
          The start date must be on or before the end date.
        </div>
      )}
      {generatedRange && (
        <div className="report-generated" role="status">
          Selected report period: {formatRangeDate(generatedRange.start)} –{" "}
          {formatRangeDate(generatedRange.end)}
        </div>
      )}
      <div className="report-notice" role="status">
        Showing {reportRows.length} assignment(s) from connected schedule
        records for the selected period.
      </div>
      <StatCards
        stats={[
          [
            "Employees Scheduled",
            String(scheduledEmployees),
            "sidebar/users-round.svg",
            "",
          ],
          [
            "Departments Scheduled",
            String(departments.length),
            "sidebar/users-round.svg",
            "",
          ],
          [
            "Scheduled Hours",
            scheduledHours.toFixed(1),
            "schedule-management/clock.svg",
            "",
          ],
          [
            "Average Staff per Day",
            (reportRows.length / reportDays).toFixed(1),
            "sidebar/calendar-days.svg",
            "",
          ],
        ]}
      />
      <div className="report-charts">
        <section className="card report-chart">
          <h2>
            Shift Distribution <small>Live schedule data</small>
          </h2>
          <div className="report-chart-empty">
            <div className="report-donut-interactive">
              <svg viewBox="0 0 120 120" aria-label="Shift distribution">
                {slices.map(({ label, count, percent, color, offset }) => (
                  <circle
                    key={label}
                    className={`report-donut-segment${
                      activeSlice === label ? " is-active" : ""
                    }${
                      activeSlice && activeSlice !== label ? " is-muted" : ""
                    }`}
                    cx="60"
                    cy="60"
                    r="45"
                    fill="none"
                    stroke={color}
                    strokeWidth="20"
                    pathLength="100"
                    strokeDasharray={`${percent} ${100 - percent}`}
                    strokeDashoffset={-offset}
                    transform="rotate(-90 60 60)"
                    role="button"
                    tabIndex={0}
                    aria-label={`${label}: ${count} shifts`}
                    aria-pressed={selectedSlice === label}
                    onPointerEnter={() => setHoveredSlice(label)}
                    onPointerLeave={() => setHoveredSlice(null)}
                    onFocus={() => setHoveredSlice(label)}
                    onBlur={() => setHoveredSlice(null)}
                    onClick={() => toggleSlice(label)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault()
                        toggleSlice(label)
                      }
                    }}
                  />
                ))}
              </svg>
              <span className="report-donut-center">
                <strong>
                  {activeSlice
                    ? slices.find((item) => item.label === activeSlice)?.count
                    : reportRows.length}
                </strong>
                <small>{activeSlice ?? "Total shifts"}</small>
              </span>
            </div>
            <div className="report-legend">
              {slices.map(({ label, count, color }) => (
                <button
                  type="button"
                  key={label}
                  className={`report-legend-button${
                    activeSlice === label ? " is-active" : ""
                  }`}
                  aria-pressed={selectedSlice === label}
                  onPointerEnter={() => setHoveredSlice(label)}
                  onPointerLeave={() => setHoveredSlice(null)}
                  onFocus={() => setHoveredSlice(label)}
                  onBlur={() => setHoveredSlice(null)}
                  onClick={() => toggleSlice(label)}
                >
                  <i style={{ background: color }} />
                  <span>{label}</span>
                  <strong>{count}</strong>
                </button>
              ))}
            </div>
          </div>
        </section>
        <section className="card report-chart">
          <h2>
            Staff per Department <small>Live schedule data</small>
          </h2>
          <div className="report-chart-empty report-bars report-bars-sample">
            {departmentBars.map(([name, value], index) => {
              return (
                <button
                  type="button"
                  className={`report-bar-column${
                    activeDepartmentBar === name ? " is-active" : ""
                  }${
                    activeDepartmentBar && activeDepartmentBar !== name
                      ? " is-muted"
                      : ""
                  }`}
                  key={name}
                  aria-label={`${name}: ${value} staff`}
                  aria-pressed={selectedDepartmentBar === name}
                  onPointerEnter={() => setHoveredDepartmentBar(name)}
                  onPointerLeave={() => setHoveredDepartmentBar(null)}
                  onFocus={() => setHoveredDepartmentBar(name)}
                  onBlur={() => setHoveredDepartmentBar(null)}
                  onClick={() =>
                    setSelectedDepartmentBar((current) =>
                      current === name ? null : name,
                    )
                  }
                >
                  <strong>{value}</strong>
                  <span
                    className="report-bar"
                    style={{
                      height: `${(value / maxBar) * 90 + 10}px`,
                      background: [
                        "#53c990",
                        "#92d9b7",
                        "#609cf6",
                        "#9661ed",
                        "#bba3ee",
                      ][index],
                    }}
                  />
                  <span className="report-bar-label">{name}</span>
                </button>
              )
            })}
          </div>
        </section>
      </div>
      <section className="card report-detail">
        <div className="report-detail-header">
          <PanelTitle
            title="Detailed Schedule Report"
            subtitle="Assignments from connected schedule records for the selected period."
          />
          <div className="report-detail-controls">
            <div className="report-department-filter">
              <Dropdown
                aria-label="Filter by department"
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
              >
                <option value="">All Departments</option>
                {departments.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Dropdown>
            </div>
            <Dropdown
              aria-label="Filter by shift"
              value={shift}
              onChange={(event) => setShift(event.target.value)}
            >
              <option value="">All Shifts</option>
              {shift_types.map((item) => (
                <option key={item.id} value={item.name}>
                  {item.name}
                </option>
              ))}
            </Dropdown>
            <SearchInput
              placeholder="Search employee..."
              value={search}
              onValueChange={setSearch}
            />
            <button
              type="button"
              className="report-export report-export-pdf"
              onClick={exportPdf}
              title="Print a clean report — choose Save as PDF"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6M12 11v6m-3-3 3 3 3-3" />
              </svg>
              Export PDF
            </button>
            <button
              type="button"
              className="primary report-export"
              onClick={exportCsv}
              title="Download the report as CSV (opens in Excel)"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6M8 11l4 6m0-6-4 6M15 11h2m-2 3h2m-2 3h2" />
              </svg>
              Export Excel
            </button>
          </div>
        </div>
        <div
          className="table-scroll report-table-scroll"
          role="region"
          aria-label="Detailed schedule report table"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {["#", "Employee", "Department", "Shift", "Date", "Hours"].map(
                  (heading) => (
                    <th key={heading}>{heading}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {reportRows.length ? (
                reportRows.map((row, index) => (
                  <tr key={row.id}>
                    <td>{index + 1}</td>
                    <td>{row.employee}</td>
                    <td>{row.department}</td>
                    <td>
                      <span
                        className={`report-shift report-shift-${row.shift.split(" ")[0].toLowerCase()}`}
                      >
                        {row.shift.replace(" Shift", "")}
                      </span>
                    </td>
                    <td>{row.date}</td>
                    <td>{row.hours}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="report-empty">
                    No schedule assignments match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <div className="report-print" aria-hidden="true">
        <h1>Schedule Report</h1>
        <p>
          {formatRangeDate(start)} – {formatRangeDate(end)}
        </p>
        <div className="report-print-stats">
          <div>
            <span>Employees Scheduled</span>
            <strong>{scheduledEmployees}</strong>
          </div>
          <div>
            <span>Departments Scheduled</span>
            <strong>{departments.length}</strong>
          </div>
          <div>
            <span>Scheduled Hours</span>
            <strong>{scheduledHours.toFixed(1)}</strong>
          </div>
          <div>
            <span>Average Staff per Day</span>
            <strong>{(reportRows.length / reportDays).toFixed(1)}</strong>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              {["#", "Employee", "Department", "Shift", "Date", "Hours"].map(
                (heading) => (
                  <th key={heading}>{heading}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {reportRows.map((row, index) => (
              <tr key={row.id}>
                <td>{index + 1}</td>
                <td>{row.employee}</td>
                <td>{row.department}</td>
                <td>{row.shift}</td>
                <td>{row.date}</td>
                <td>{row.hours}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function SchedulePage({
  initialTab = "calendar",
  initialDate,
}: {
  initialTab?: ScheduleTab
  initialDate?: string
}) {
  const [tab, setTab] = useState<ScheduleTab>(initialTab)

  return (
    <div className="page-wrap schedule-management-page">
      <div className="page-heading compact">
        <div>
          <h1>Schedule Management</h1>
        </div>
      </div>
      <div className="tablist schedule-tabs" role="tablist">
        {scheduleTabs.map((item) => (
          <button
            aria-selected={tab === item.id}
            className={tab === item.id ? "active" : ""}
            key={item.id}
            onClick={() => setTab(item.id)}
            role="tab"
          >
            <Icon file={item.icon} />
            {item.label}
          </button>
        ))}
      </div>
      {tab === "calendar" && (
        <ScheduleCalendar
          initialDate={initialDate}
          onAddSchedule={() => setTab("assign")}
        />
      )}
      {tab === "shifts" && <ShiftTypes />}
      {tab === "assign" && <AssignShifts />}
      {/* {tab === "history" && <ScheduleHistory />} */}
      {tab === "report" && <ScheduleReport />}
    </div>
  )
}

// function AdminProfile({ profile }: { profile: Profile }) {
//   const id = profile.id;
//   const agency_employee_no = profile.agency_employee_no;
//   const full_name = profile.full_name;
//   const office = profile.office;
//   const email = profile.email;
//   const status = profile.status;
//   const role = profile.role;
//   const created_at = profile.created_at;
//
//   return <div></div>;
// }

function AdminPage({
  initialSelected = null,
}: {
  initialSelected?: string | null
}) {
  const { profiles } = useProfiles()
  const [selected, setSelected] = useState<string | null>(initialSelected)
  const [search, setSearch] = useState("")
  const appliedInitialRef = useRef(false)

  useEffect(() => {
    if (appliedInitialRef.current || !initialSelected) return

    const selectedProfile = profiles.find(
      (item) => item.id === initialSelected,
    )

    if (selectedProfile) {
      setSearch(selectedProfile.email)
      appliedInitialRef.current = true
    }
  }, [profiles, initialSelected])

  return (
    <div className="page-wrap">
      <div className="page-heading">
        <div>
          <h1>Admin Page</h1>
          <p>View and manage user profiles.</p>
        </div>
      </div>
      <ProfileList
        selected={selected}
        setSelected={setSelected}
        search={search}
        setSearch={setSearch}
      />
    </div>
  )
}

function SettingsPage({
  isAdmin,

  onNavigate,
}: {
  isAdmin: boolean
  onNavigate: (page: Page) => void
}) {
  const { profiles } = useProfiles()
  const { defaultAddress, setDefaultAddress } = useOffices()
  const [email, setEmail] = useState("")
  const [addressInput, setAddressInput] = useState(defaultAddress)

  useEffect(() => setAddressInput(defaultAddress), [defaultAddress])

  useEffect(() => {
    supabase.auth
      .getUser()
      .then(({ data }) => setEmail(data.user?.email ?? ""))
  }, [])

  const me = profiles.find((profile) => profile.email === email)

  const role = me?.role ?? (isAdmin ? "admin" : "staff")

  const accountRows = [
    ["Employee No.", me?.agency_employee_no ?? "-"],
    ["Name", me?.full_name ?? "HR Staff"],
    ["Office", me?.office ?? "-"],
    ["Role", role],
    ["Status", me?.status ?? "Active"],
  ]

  return (
    <div className="page-wrap">
      <div className="page-heading compact">
        <div>
          <h1>Settings</h1>
          <p>Your account details and portal access.</p>
        </div>
      </div>
      <div className="settings-grid">
        <section className="card settings-card">
          <h2>
            <Icon file="11617.svg" /> My Account
          </h2>
          {accountRows.map(([label, value]) => (
            <div className="settings-row" key={label}>
              <span>{label}</span>
              <span>{value}</span>
            </div>
          ))}
          <button type="button" onClick={() => onNavigate("password")}>
            Change Password
          </button>
        </section>

        <section className="card settings-card">
          <h2>
            <Icon file="40bd9.svg" /> Default Address for Offices
          </h2>
          <p className="settings-lead">
            Used in office details when an office has no address of its own.
          </p>
          <form
            className="settings-form"
            onSubmit={async (event) => {
              event.preventDefault()

              try {
                await setDefaultAddress(addressInput.trim())
                toast.success("Default office address saved.")
              } catch (error) {
                toast.error(
                  error instanceof Error
                    ? error.message
                    : "Could not save the default office address.",
                )
              }
            }}
          >
            <label>
              <span>Default office address</span>
              <input
                name="default-address"
                value={addressInput}
                onChange={(event) => setAddressInput(event.target.value)}
                placeholder="Enter the default office address"
              />
            </label>
            <div className="settings-actions">
              <button className="settings-btn primary" type="submit">
                Save Address
              </button>
            </div>
          </form>
        </section>

        {isAdmin && (
          <section className="card settings-card">
            <h2>
              <Icon file="a3beb.svg" /> Administration
            </h2>
            <p className="settings-lead">
              Manage user profiles and access roles.
            </p>
            <button type="button" onClick={() => onNavigate("admin")}>
              Manage Users
            </button>
          </section>
        )}
      </div>
    </div>
  )
}

function ChangePasswordPage({ onBack }: { onBack: () => void }) {
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const type = show ? "text" : "password"

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formEl = event.currentTarget
    const form = new FormData(formEl)
    const current = String(form.get("current_password"))
    const next = String(form.get("new_password"))
    const confirm = String(form.get("confirm_password"))

    setError(null)

    if (next.length < 8) {
      setError("New password must be at least 8 characters.")
      return
    }

    if (next !== confirm) {
      setError("New passwords do not match.")
      return
    }

    if (next === current) {
      setError("New password must be different from the current password.")
      return
    }

    setLoading(true)

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user?.email) {
      setLoading(false)
      setError("Could not verify your account. Please log in again.")
      return
    }

    // for backend
    // supabase.auth.updateUser does not verify the current password; signInWithPassword checks it first
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: current,
    })

    if (verifyError) {
      setLoading(false)
      setError("Current password is incorrect.")
      return
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: next,
    })

    setLoading(false)

    if (updateError) {
      setError(updateError.message)
      return
    }

    formEl.reset()
    toast.success("Password updated successfully.")
  }

  return (
    <div className="page-wrap">
      <div className="page-heading compact">
        <div>
          <h1>Change Password</h1>
          <p>Enter your current password, then choose a new one.</p>
        </div>
      </div>

      <form className="card settings-card password-card" onSubmit={submit}>
        <div className="field-grid">
          <label className="wide">
            <span>Current Password*</span>
            <input
              name="current_password"
              type={type}
              placeholder="Enter current password"
              autoComplete="current-password"
              required
            />
          </label>
          <label className="wide">
            <span>New Password*</span>
            <input
              name="new_password"
              type={type}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              required
            />
          </label>
          <label className="wide">
            <span>Confirm New Password*</span>
            <input
              name="confirm_password"
              type={type}
              placeholder="Re-enter new password"
              autoComplete="new-password"
              required
            />
          </label>
        </div>

        <label className="password-show">
          <input
            type="checkbox"
            checked={show}
            onChange={(event) => setShow(event.target.checked)}
          />
          Show passwords
        </label>

        {error && (
          <div role="alert" className="text-sm text-red-600">
            {error}
          </div>
        )}

        <div className="form-actions">
          <button type="button" onClick={onBack}>
            Back to Settings
          </button>
          <button className="primary" disabled={loading} type="submit">
            {loading ? "Updating..." : "Update Password"}
          </button>
        </div>
      </form>
    </div>
  )
}

// function PlaceholderPage({ title }: { title: string }) {
//   return (
//     <div className="placeholder-page">
//       <div className="card">
//         <span className="stat-icon">
//           <Icon file="aae3a.svg" />
//         </span>
//         <h1>{title}</h1>
//         <p>Placeholder palang</p>
//       </div>
//     </div>
//   );
// }

function useIsAdmin() {
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    let active = true
    let requestId = 0

    const checkProfileRole = async (userId: string | null) => {
      const currentRequest = ++requestId

      if (!userId) {
        if (active) setIsAdmin(false)
        return
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle()

      if (active && currentRequest === requestId)
        setIsAdmin(!error && data?.role === "admin")
    }

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        void checkProfileRole(session?.user.id ?? null)
      },
    )

    void supabase.auth
      .getUser()
      .then(({ data, error }) =>
        checkProfileRole(error ? null : (data.user?.id ?? null)),
      )

    return () => {
      active = false
      requestId += 1
      authListener.subscription.unsubscribe()
    }
  }, [])

  return isAdmin
}

export default function App() {
  const [recordsTab, setRecordsTab] = useState<RecordsTab>("employees")
  const [employeeFilter, setEmployeeFilter] = useState<EmployeeFilter>("all")
  const [departmentFilter, setDepartmentFilter] = useState("All Departments")
  const [employeeSearch, setEmployeeSearch] = useState("")
  const [scheduleTab, setScheduleTab] = useState<ScheduleTab>("calendar")
  const [documentTab, setDocumentTab] = useState<DocumentTab>("all")
  const [documentVerificationFilter, setDocumentVerificationFilter] =
    useState("all")
  const [scheduleDate, setScheduleDate] = useState<string | null>(null)
  const [detailEmployee, setDetailEmployee] = useState<string | null>(null)
  const [page, setPage] = useState<Page>("dashboard")
  const isAdmin = useIsAdmin()

  const navigate = (next: Page) => {
    setScheduleTab("calendar")
    setScheduleDate(null)
    setRecordsTab("employees")
    setEmployeeFilter("all")
    setEmployeeSearch("")
    setDepartmentFilter("All Departments")

    if (next === "documents") {
      setDocumentTab("all")
      setDocumentVerificationFilter("all")
    }

    setPage(next)
    if (next !== "employees") setDetailEmployee(null)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return (
    <OfficesProvider>
      <PositionsProvider>
        <EmployeesProvider>
          <ProfilesProvider>
            <TypesProvider>
              <SchedulesProvider>
                <div className="app">
                  <Toaster position="bottom-right" />
                  <Header isAdmin={isAdmin} />
                  <div className="portal-body">
                    <Sidebar
                      page={page === "password" ? "settings" : page}
                      setPage={navigate}
                      isAdmin={isAdmin}
                      search={employeeSearch}
                      onSearch={(value) => {
                        setEmployeeSearch(value)

                        if (value) {
                          setDetailEmployee(null)
                          setRecordsTab("employees")
                          setEmployeeFilter("all")
                          setDepartmentFilter("All Departments")
                          setPage("employees")
                          window.scrollTo({ top: 0, behavior: "smooth" })
                        }
                      }}
                    />
                    <main>
                      {page === "dashboard" && (
                        <DashboardOverview
                          isAdmin={isAdmin}
                          onNavigate={navigate}
                          onViewAssignments={() => {
                            navigate("schedule")
                            setScheduleTab("assign")
                          }}
                          onOpenRecord={(destination, id) => {
                            if (destination === "admin" && !isAdmin) return
                            navigate(destination)
                            setDetailEmployee(id)
                          }}
                          onOpenDepartment={(department) => {
                            navigate("employees")
                            setDetailEmployee(null)
                            setRecordsTab("employees")
                            setEmployeeFilter("all")
                            setDepartmentFilter(
                              department ?? "All Departments",
                            )
                          }}
                          onOpenScheduleDate={(date) => {
                            navigate("schedule")
                            setScheduleTab("calendar")
                            setScheduleDate(date)
                          }}
                          summary={
                            <DashboardMetrics
                              onOpen={(tab, filter, documentView) => {
                                if (tab === "documents") {
                                  navigate("documents")

                                  if (documentView === "missing")
                                    setDocumentTab("missing")

                                  setDocumentVerificationFilter(
                                    documentView === "unverified"
                                      ? "unverified"
                                      : "all",
                                  )

                                  return
                                }
                                navigate("employees")
                                setDetailEmployee(null)
                                setRecordsTab(tab)
                                setEmployeeFilter(filter)
                              }}
                            />
                          }
                        />
                      )}
                      {page === "employees" && (
                        <RecordsTabPage
                          initialTab={recordsTab}
                          initialSearch={employeeSearch}
                          initialFilter={employeeFilter}
                          initialDepartment={departmentFilter}
                          key={detailEmployee ?? "employees"}
                          initialSelected={detailEmployee}
                          onTabChange={setRecordsTab}
                          onFilterChange={setEmployeeFilter}
                        />
                      )}
                      {page === "schedule" && (
                        <SchedulePage
                          key={scheduleTab}
                          initialTab={scheduleTab}
                          initialDate={scheduleDate ?? undefined}
                        />
                      )}
                      {page === "history" && (
                        <AuditLogProvider>
                          <HistoryPage />
                        </AuditLogProvider>
                      )}
                      {page === "documents" && (
                        <DocumentsPage
                          initialTab={documentTab}
                          initialVerificationFilter={documentVerificationFilter}
                        />
                      )}
                      {page === "settings" && (
                        <SettingsPage isAdmin={isAdmin} onNavigate={navigate} />
                      )}
                      {page === "password" && (
                        <ChangePasswordPage
                          onBack={() => navigate("settings")}
                        />
                      )}
                      {page === "admin" && isAdmin && (
                        <AdminPage
                          key={detailEmployee ?? "employees"}
                          initialSelected={detailEmployee}
                        />
                      )}
                    </main>
                  </div>
                  <Footer />
                </div>
              </SchedulesProvider>
            </TypesProvider>
          </ProfilesProvider>
        </EmployeesProvider>
      </PositionsProvider>
    </OfficesProvider>
  )
}