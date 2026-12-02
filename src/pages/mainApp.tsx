import { supabase } from "../lib/supabaseClient";
import {
  FormEvent,
  ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Toaster, toast } from "react-hot-toast";
import { useEnums } from "../backend/EnumsContext";
import {
  useTable,
  tableFeatures,
  rowSelectionFeature,
  columnSizingFeature,
  columnResizingFeature,
  type ColumnDef,
} from "@tanstack/react-table";
import SearchInput from "../components/SearchInput";
import Dropdown from "../components/Dropdown";
import DatePicker from "../components/DatePicker";
import DashboardOverview from "../components/DashboardOverview";
import AttachedDocuments from "../components/AttachedDocuments";
import SuffixInput from "../components/SuffixInput";
import useFormFeedback from "../components/useFormFeedback";
import TimePicker from "../components/TimePicker";
import NumberField from "../components/NumberField";
import "../styles/settingsPage.css";
import "../styles/employeeRecordsEffects.css";
import {
  useEmployees,
  type Employee,
  EmployeesProvider,
} from "@/backend/EmployeesContext";
import {
  useProfiles,
  type Profile,
  ProfilesProvider,
} from "@/backend/ProfilesContext";
import { TypesProvider, useShiftTypes } from "@/backend/ShiftTypesContext";
import {
  SchedulesProvider,
  useShiftAssignments,
} from "@/backend/ShiftAssignmentsContext";
import {
  useOffices,
  type Office,
  OfficesProvider,
} from "@/backend/OfficesContext";
import {
  usePositions,
  type Position,
  PositionsProvider,
} from "@/backend/PositionsContext";

const A = "/assets";

const formatStatusLabel = (value: string) =>
  value.trim().replace(/[_-]+/g, " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

type Page =
  | "dashboard"
  | "employees"
  | "documents"
  | "schedule"
  | "history"
  | "settings"
  | "admin"
  | "password";

type ScheduleTab =
  // "calendar" | "shifts" | "assign" | "requests" | "history" | "report"; Deprecated requests tab
  "calendar" | "shifts" | "assign" | "history" | "report";

type RecordsTab = "employees" | "offices" | "positions";

type Tone = "mint" | "blue" | "purple" | "yellow" | "red" | "gray" | "green" | "orange" | "cyan" | "magenta";

type ShiftName = "Morning" | "Afternoon" | "Night";

type Stat = [label: string, value: string, icon: string, kind: string];

type ShiftType = {
  id: number;
  name: string;
  start: string;
  end: string;
  breakTime: string;
  hours: string;
  tone: Tone;
  active: boolean;
};

type Assignment = {
  name: string;
  id: string;
  date: string;
  shift: ShiftName;
};

const text = (v: FormDataEntryValue | null): string | null => {
  const s = typeof v === "string" ? v.trim() : "";
  return s === "" ? null : s;
};

const num = (v: FormDataEntryValue | null): number | null => {
  const s = text(v);
  if (s === null) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const date = text;

const bool = (v: FormDataEntryValue | null): boolean => v === "on";

const recentActivity = [
  [
    "Document Uploaded",
    "Juan Dela Cruz (EMP-2025-1049)",
    "Profile updated (contact number)",
    "May 23, 2025",
    "10:42 AM",
    "file",
  ],
  [
    "New Document Uploaded",
    "Ramon Reyes (EMP-2025-1051)",
    "Certificate of Employment.pdf",
    "May 22, 2025",
    "03:15 PM",
    "file",
  ],
  [
    "Information Updated",
    "Maria Santos (EMP-2025-1050)",
    "Position changed to Administrative Aide",
    "May 20, 2025",
    "09:04 AM",
    "edit",
  ],
  [
    "Document Deleted",
    "Carlo Villanueva (EMP-2025-1053)",
    "Old Medical Certificate.pdf",
    "May 18, 2025",
    "04:00 PM",
    "trash",
  ],
  [
    "Record Updated",
    "Angela Ramos (EMP-2025-1054)",
    "Office changed to HR",
    "May 16, 2025",
    "01:05 PM",
    "file",
  ],
  [
    "New Document Uploaded",
    "Liza Fernandez (EMP-2025-1052)",
    "PRC License.pdf",
    "May 14, 2025",
    "10:04 AM",
    "file",
  ],
  [
    "Document Uploaded",
    "Mark Tamorio (EMP-2025-1055)",
    "Training Certificate.pdf",
    "May 14, 2025",
    "04:04 AM",
    "file",
  ],
];

const navItems: { page: Page; label: string; icon: string }[] = [
  { page: "dashboard", label: "Dashboard", icon: "sidebar/house.svg" },
  { page: "admin", label: "Admin", icon: "sidebar/shield-user.svg" },
  { page: "employees", label: "Employee Records", icon: "sidebar/users-round.svg" },
  { page: "documents", label: "Documents", icon: "sidebar/files.svg" },
  { page: "schedule", label: "Schedules", icon: "sidebar/calendar-days.svg" },
  { page: "history", label: "Activity History", icon: "sidebar/history.svg" },
  { page: "settings", label: "Settings", icon: "sidebar/settings.svg" },
];

const recordStats: Stat[] = [
  ["Total Employees", "123", "dashboard/users-round.svg", ""],
  ["Active Employees", "123", "dashboard/user-round-check.svg", ""],
  ["Documents", "123", "dashboard/files.svg", ""],
  ["Pending Updates", "9", "dashboard/clock.svg", "warning"],
  ["Employees on Leave", "9", "dashboard/user-round-minus.svg", ""],
  ["Missing Documents", "9", "dashboard/file-warning.svg", ""],
];

const scheduleStats: Stat[] = [
  ["Total Employees", "123", "sidebar/users-round.svg", ""],
  ["Scheduled This Week", "123", "sidebar/calendar-days.svg", ""],
  [
    "Unfilled Shifts",
    "123",
    "schedule-management/calendar-clock.svg",
    "warning",
  ],
  [
    "Employees on Leave",
    "9",
    "schedule-management/user-round-minus-warning.svg",
    "warning",
  ],
];

const historyStats: Stat[] = [
  ["Total Changes", "42", "sidebar/history.svg", ""],
  ["Changed Employees", "28", "sidebar/users-round.svg", ""],
  ["Changed This Month", "12", "sidebar/calendar-days.svg", ""],
  ["Latest Change", "Apr. 27, 2025", "schedule-management/clock.svg", ""],
];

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
];

const recordsTabs: { id: RecordsTab; label: string; icon: string }[] = [
  { id: "employees", label: "Employees", icon: "employee-records/person.svg" },
  { id: "offices", label: "Offices", icon: "employee-records/building-tab.svg" },
  { id: "positions", label: "Positions", icon: "employee-records/briefcase-tab.svg" },
];

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const dayShifts: [string, Tone][] = [
  ["Morning", "mint"],
  ["Afternoon", "blue"],
  ["Night", "purple"],
  ["Rest Day", "yellow"],
  ["Leave", "red"],
];

const tones: Tone[] = ["green", "red", "blue", "yellow", "orange", "cyan", "magenta"];

const toneColors: Record<Tone, string> = {
  green: "#22c55e",
  orange: "#f97316",
  cyan: "#06b6d4",
  magenta: "#d946ef",
  mint: "#22c55e",
  blue: "#3b82f6",
  purple: "#a855f7",
  yellow: "#eab308",
  red: "#ef4444",
  gray: "#6b7280",
};
const formatShiftTime = (value: string) => {
  const [hour = "00", minute = "00"] = value.split(":");
  const date = new Date();
  date.setHours(Number(hour), Number(minute), 0, 0);
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
};

const initialShifts: ShiftType[] = [
  {
    id: 1,
    name: "Morning Shift",
    start: "6:00 AM",
    end: "2:00 PM",
    breakTime: "1 hour",
    hours: "8 hours",
    tone: "mint",
    active: true,
  },
  {
    id: 2,
    name: "Afternoon Shift",
    start: "2:00 PM",
    end: "10:00 PM",
    breakTime: "1 hour",
    hours: "8 hours",
    tone: "blue",
    active: true,
  },
  {
    id: 3,
    name: "Night Shift",
    start: "10:00 PM",
    end: "6:00 AM",
    breakTime: "1 hour",
    hours: "8 hours",
    tone: "purple",
    active: true,
  },
  {
    id: 4,
    name: "Rotating Shift",
    start: "8:00 AM",
    end: "4:00 PM",
    breakTime: "1 hour",
    hours: "8 hours",
    tone: "yellow",
    active: true,
  },
  {
    id: 5,
    name: "On-Call",
    start: "12:00 AM",
    end: "11:59 PM",
    breakTime: "–",
    hours: "24 hours",
    tone: "red",
    active: true,
  },
  {
    id: 6,
    name: "Training Shift",
    start: "9:00 AM",
    end: "5:00 PM",
    breakTime: "1 hour",
    hours: "8 hours",
    tone: "gray",
    active: false,
  },
];

const shiftTimes: Record<string, string> = {
  Morning: "6:00 AM – 2:00 PM",
  Afternoon: "2:00 PM – 10:00 PM",
  Night: "10:00 PM – 6:00 AM",
};

const shiftLegend = [
  ["Morning Shift", "6:00 AM – 2:00 PM", "green"],
  ["Afternoon Shift", "2:00 PM – 10:00 PM", "blue"],
  ["Night Shift", "10:00 PM – 6:00 AM", "purple"],
  ["Rest Day", "", "gray"],
  ["Leave", "", "red"],
];

const initialAssignments: Assignment[] = [
  {
    name: "Juan Dela Cruz",
    id: "EMP-2025-1049",
    date: "Apr 23, 2025",
    shift: "Morning",
  },
  {
    name: "Maria Santos",
    id: "EMP-2025-1050",
    date: "Apr 23, 2025",
    shift: "Afternoon",
  },
  {
    name: "Carlos Reyes",
    id: "EMP-2025-1051",
    date: "Apr 23, 2025",
    shift: "Night",
  },
];

const dailyShifts = ["Morning", "Afternoon", "Night"] as const;

const shiftTone: Record<ShiftName, Tone> = {
  Morning: "mint",
  Afternoon: "blue",
  Night: "purple",
};

const shiftIcons: Record<ShiftName, string> = {
  Morning: "888b0.svg",
  Afternoon: "5517c.svg",
  Night: "531b6.svg",
};

const departmentColors = [
  "#22c55e",
  "#3b82f6",
  "#a855f7",
  "#86efac",
  "#eab308",
  "#f97316",
];

const monthCells = Array.from({ length: 35 }, (_, i) => {
  const day = i - 1;
  if (day < 1) return { day, label: day + 31, inactive: true };
  if (day > 30) return { day, label: day - 30, inactive: true };
  return { day, label: day, inactive: false };
});

type DocumentTab = "all" | "employee" | "category" | "archive";

type DocumentRow = {
  id: number;
  name: string;
  size: string;
  employee: string;
  category: string;
  department: string;
  uploaded: string;
  status: "Active" | "Archived";
};

const documentTabs: { id: DocumentTab; label: string; icon: string }[] = [
  { id: "all", label: "All Documents", icon: "add-employee/file-text.svg" },
  { id: "employee", label: "By Employee", icon: "sidebar/users-round.svg" },
  { id: "category", label: "By Category", icon: "document-management/tag.svg" },
  { id: "archive", label: "Archive", icon: "document-management/archive.svg" },
];

const documentStats: Stat[] = [
  ["Total Documents", "248", "add-employee/file-text.svg", ""],
  ["Active Files", "3", "document-management/check.svg", ""],
  ["Recently Uploaded", "7", "add-employee/upload.svg", ""],
  ["Archive Files", "2", "document-management/archive-warning.svg", "warning"],
];

const documentRows: DocumentRow[] = [
  {
    id: 1,
    name: "Employment Contract.pdf",
    size: "1.2 MB",
    employee: "Juan Dela Cruz",
    category: "Contract",
    department: "Medical Services",
    uploaded: "Apr 20, 2025",
    status: "Active",
  },
  {
    id: 2,
    name: "Training Certificate.docx",
    size: "892 KB",
    employee: "Maria Santos",
    category: "Certificate",
    department: "Administrative",
    uploaded: "Apr 18, 2025",
    status: "Active",
  },
  {
    id: 3,
    name: "Medical Clearance.pdf",
    size: "1.5 MB",
    employee: "Ramon Reyes",
    category: "Medical",
    department: "Clinical Services",
    uploaded: "Apr 17, 2025",
    status: "Active",
  },
  {
    id: 4,
    name: "ID Picture.png",
    size: "446 KB",
    employee: "Liza Fernandez",
    category: "Identification",
    department: "Medical Services",
    uploaded: "Apr 15, 2025",
    status: "Active",
  },
  {
    id: 5,
    name: "Performance Evaluation.pdf",
    size: "1.1 MB",
    employee: "Carlo Villanueva",
    category: "Evaluation",
    department: "Support Services",
    uploaded: "Apr 10, 2025",
    status: "Archived",
  },
  {
    id: 6,
    name: "Service Agreement.pdf",
    size: "980 KB",
    employee: "Ana Mendoza",
    category: "Contract",
    department: "Administrative",
    uploaded: "Apr 09, 2025",
    status: "Active",
  },
  {
    id: 7,
    name: "BLS Certificate.pdf",
    size: "765 KB",
    employee: "Paolo Garcia",
    category: "Certificate",
    department: "Clinical Services",
    uploaded: "Apr 08, 2025",
    status: "Active",
  },
  {
    id: 8,
    name: "Annual Physical Exam.pdf",
    size: "1.8 MB",
    employee: "Sofia Ramos",
    category: "Medical",
    department: "Medical Services",
    uploaded: "Apr 07, 2025",
    status: "Active",
  },
  {
    id: 9,
    name: "Employee ID.png",
    size: "512 KB",
    employee: "Miguel Torres",
    category: "Identification",
    department: "Support Services",
    uploaded: "Apr 06, 2025",
    status: "Active",
  },
];

function useIsAdmin() {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();
      if (active) setIsAdmin(data?.role === "admin");
    })();
    return () => {
      active = false;
    };
  }, []);

  return isAdmin;
}

function Icon({ file, alt = "" }: { file: string; alt?: string }) {
  return <img className="icon" src={`${A}/${file}`} alt={alt} />;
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
  );
}

function Sidebar({
  page,
  setPage,
  isAdmin,
}: {
  page: Page;
  setPage: (page: Page) => void;
  isAdmin: boolean;
}) {
  return (
    <aside className="sidebar">
      <SearchInput className="side-search" placeholder="Search employee..." />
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
  );
}

async function onLogout(event: React.MouseEvent) {
  event.preventDefault();
  const { error } = await supabase.auth.signOut();
  if (error) console.error(error);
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
              ABC, XYZ, Philippines, 1234 • 099 555 5555 •
              ABC@ttrc.doh.gov.ph
            </p>
          </div>

          <div className="access-label">
            <img alt="" className="size-3.5" src={`${A}/5e1f2.svg`} />
            <p>Restricted Access</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

function StatCards({
  stats = recordStats,
  interactive = false,
}: {
  stats?: Stat[];
  interactive?: boolean;
}) {
  return (
    <div className="stats">
      {stats.map(([label, value, icon, kind]) => {
        const Card = interactive ? "button" : "div";
        return (
          <Card
            className={`stat-card${interactive ? " stat-card-button" : ""}`}
            key={label}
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
        );
      })}
    </div>
  );
}

function ProfileList({
  selected,
  setSelected,
  search,
  setSearch,
}: {
  selected: string | null;
  setSelected: (id: string) => void;
  search: string;
  setSearch: (value: string) => void;
}) {
  const { profiles, loading, error } = useProfiles();
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return profiles;
    return profiles.filter((profile) =>
      `${profile.agency_employee_no} ${profile.full_name} ${profile.office} ${profile.email}`
        .toLowerCase()
        .includes(query),
    );
  }, [search, profiles]);

  // Tanstack variables
  const features = tableFeatures({});

  type AccountAction = "Activate" | "Deactivate" | "Approve" | "Reject" | "Remove";
  const [confirmation, setConfirmation] = useState<{ row: Profile; action: AccountAction } | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const confirmationRef = useRef<HTMLDialogElement>(null);
  const actionTriggerRef = useRef<HTMLElement | null>(null);
  const { refresh } = useProfiles();

  useEffect(() => {
    if (confirmation && !confirmationRef.current?.open) confirmationRef.current?.showModal();
  }, [confirmation]);

  const requestConfirmation = (row: Profile, action: AccountAction) => {
    actionTriggerRef.current = document.activeElement as HTMLElement;
    setActionError(null);
    setConfirmation({ row, action });
  };
  const handleApprove = (row: Profile) => requestConfirmation(row, row.status.toLowerCase() === "approved" ? "Deactivate" : row.status.toLowerCase() === "rejected" ? "Activate" : "Approve");
  const handleReject = (row: Profile) => requestConfirmation(row, "Reject");
  const handleRemove = (row: Profile) => requestConfirmation(row, "Remove");

  const confirmAction = async () => {
    if (!confirmation || saving) return;
    setSaving(true);
    setActionError(null);
    const { row, action } = confirmation;
    try {
      const query = supabase.from("profiles");
      const { data, error } = action === "Remove"
        ? await query.delete().eq("id", row.id).select("id")
        : await query.update({ status: action === "Activate" || action === "Approve" ? "approved" : "rejected" }).eq("id", row.id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("The account was not updated. Refresh the page and check your access.");
      toast.success(`${action === "Remove" ? "Account removed" : action === "Deactivate" ? "Account deactivated" : action === "Reject" ? "Request rejected" : action === "Approve" ? "Account approved" : "Account activated"} successfully.`);
      await refresh();
      confirmationRef.current?.close();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : (err as { message?: string })?.message ?? "Unable to update the account. Please try again.");
    } finally {
      setSaving(false);
    }
  };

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
        const value = String(info.getValue() ?? "");
        return (
          <span className={`request-status capitalize ${value.toLowerCase()}`}>
            {value}
          </span>
        );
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
        const status = row.original.status.toLowerCase();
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
        );
      },
    },
  ];

  const table = useTable({
    key: "admin-table",
    features,
    columns,
    data: filtered,
  });

  return (
    <section className="card data-card sched-pane admin-card">
      <dialog
        ref={confirmationRef}
        className="shift-delete-dialog admin-confirm-dialog"
        aria-labelledby="admin-confirm-title"
        aria-describedby="admin-confirm-description"
        onCancel={(event) => { if (saving) event.preventDefault(); }}
        onClose={() => { setConfirmation(null); setActionError(null); actionTriggerRef.current?.focus(); }}
      >
        <div className="admin-confirm-icon" aria-hidden="true"><Icon file="admin/shield-user.svg" /></div>
        <h2 id="admin-confirm-title">{confirmation?.action} account?</h2>
        <div id="admin-confirm-description" className="admin-confirm-description">
          <p>
          {confirmation?.action} the portal account of <strong>{confirmation?.row.full_name}</strong>?
          </p>
          <p className="admin-confirm-email">Account email: <strong>{confirmation?.row.email}</strong></p>
          <p className="admin-confirm-notice">
          {confirmation?.action === "Remove" ? <><span>This will remove the account profile.</span><span>This action cannot be undone.</span></> : confirmation?.action === "Deactivate" || confirmation?.action === "Reject" ? "The account will no longer have approved portal access." : "The account will be granted approved portal access."}
          </p>
        </div>
        {actionError && <p className="admin-confirm-error" role="alert">{actionError}</p>}
        <div className="shift-delete-actions">
          <button type="button" autoFocus disabled={saving} onClick={() => confirmationRef.current?.close()}>Cancel</button>
          <button type="button" disabled={saving} className={`admin-confirm-submit ${confirmation?.action === "Remove" ? "is-danger" : confirmation?.action === "Deactivate" || confirmation?.action === "Reject" ? "is-warning" : ""}`} onClick={confirmAction}>{saving ? "Saving…" : confirmation?.action}</button>
        </div>
      </dialog>
      <div className="data-title-row">
        <PanelTitle
          title="User Profiles"
          subtitle="View and manage portal accounts and their access."
          icon="admin/shield-user.svg"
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
              <tr key={row.id}>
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
    </section>
  );
}

type OfficeNode = Office & { children: OfficeNode[] };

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
];

function buildOfficeTree(offices: Office[]): OfficeNode[] {
  const nodes = new Map<string, OfficeNode>();
  const kids = new Map<string, OfficeNode[]>();

  offices.forEach((o) => nodes.set(String(o.code), { ...o, children: [] }));
  offices.forEach((o) => {
    const code = String(o.code);
    const parent = o.parent_office_code ? String(o.parent_office_code) : "";
    const key =
      !parent || parent === code || !nodes.has(parent) ? "__root__" : parent;
    kids.set(key, [...(kids.get(key) ?? []), nodes.get(code)!]);
  });

  const attach = (list: OfficeNode[], seen = new Set<string>()) => {
    list.forEach((n) => {
      if (seen.has(String(n.code))) return; // cycle guard
      seen.add(String(n.code));
      n.children = kids.get(String(n.code)) ?? [];
      attach(n.children, seen);
    });
  };

  const roots = kids.get("__root__") ?? [];
  attach(roots);
  return roots;
}

function filterOfficeTree(nodes: OfficeNode[], query: string): OfficeNode[] {
  return nodes.flatMap((node) => {
    const matches = `${node.code} ${node.name}`.toLowerCase().includes(query);
    if (matches) return [node];
    const children = filterOfficeTree(node.children, query);
    return children.length ? [{ ...node, children }] : [];
  });
}

function collectParentCodes(nodes: OfficeNode[]): string[] {
  return nodes.flatMap((node) =>
    node.children.length
      ? [String(node.code), ...collectParentCodes(node.children)]
      : [],
  );
}

function OfficeTreeNode({
  node,
  expanded,
  onToggle,
  selected,
  onSelect,
  forceOpen,
}: {
  node: OfficeNode;
  expanded: Set<string>;
  onToggle: (code: string) => void;
  selected: string | null;
  onSelect: (id: string) => void;
  forceOpen: boolean;
}) {
  const hasChildren = node.children.length > 0;
  const code = String(node.code);
  const manualOpen = expanded.has(code);
  const open = forceOpen || manualOpen;

  // When the user opens a branch, scroll so its children are visible
  const childrenRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(manualOpen);
  useEffect(() => {
    if (manualOpen && !wasOpen.current) {
      childrenRef.current?.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
    wasOpen.current = manualOpen;
  }, [manualOpen]);

  return (
    <div className={`office-node${hasChildren && open ? " is-expanded" : ""}`}>
      <div
        className={`employee-row office-node-row ${selected === node.id ? "selected" : ""}`}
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
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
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
                ? `${node.children.length} sub-office${node.children.length > 1 ? "s" : ""}`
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
          <span>Details</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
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
  );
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
  selected: string | null;
  setSelected: (id: string) => void;
  search: string;
  setSearch: (value: string) => void;
  expanded: Set<string>;
  onToggle: (code: string) => void;
  onSetExpanded: (next: Set<string>) => void;
  onAdd: () => void;
}) {
  const { offices } = useOffices();

  const live = offices ?? [];
  const source = live.length ? live : MOCK_OFFICES;

  const query = search.trim().toLowerCase();
  const tree = useMemo(() => buildOfficeTree(source), [source]);
  const visible = useMemo(
    () => (query ? filterOfficeTree(tree, query) : tree),
    [tree, query],
  );
  const forceOpen = query !== "";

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
  );
}

function OfficeDetails({
  office,
  onBack,
}: {
  office: Office;
  onBack: () => void;
}) {
  const { offices, refresh } = useOffices();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const officeDeleteDialogRef = useRef<HTMLDialogElement>(null);
  const officeDeleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [officeDeleteError, setOfficeDeleteError] = useState<string | null>(null);
  const formId = "office-edit-form";
  const formatOfficeDate = (value: string) => {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString("en-PH", {
      timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric",
      hour: "numeric", minute: "2-digit",
    });
  };

  const live = offices ?? [];
  const officeList = live.length ? live : MOCK_OFFICES;

  // office cant be its own parent or child of one of its own sub office
  const blocked = new Set<string>([String(office.code)]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const item of officeList) {
      const parent = item.parent_office_code
        ? String(item.parent_office_code)
        : "";
      if (parent && blocked.has(parent) && !blocked.has(String(item.code))) {
        blocked.add(String(item.code));
        grew = true;
      }
    }
  }
  const parentOptions = officeList.filter(
    (item) => !blocked.has(String(item.code)),
  );

  const info = [
    ["employee-records/building.svg", "Parent Office", office.parent_office_name ?? "-"],
    ["employee-records/person.svg", "Head", office.head_employee ?? "-"],
    ["employee-records/map-pin.svg", "Address", office.address ?? "-"],
    ["employee-records/calendar.svg", "Created at", formatOfficeDate(office.created_at)],
    ["employee-records/clock.svg", "Last updated at", formatOfficeDate(office.updated_at)],
    ["employee-records/status.svg", "Status", office.is_active ? "Active" : "Inactive"],
  ];


  const subOffices = officeList.filter(
    (item) => String(item.parent_office_code ?? "") === String(office.code),
  );

  async function remove() {
    if (deleting) return;
    if (subOffices.length > 0) {
      setOfficeDeleteError(
        `Can't delete ${office.name}: it has ${subOffices.length} sub-office(s). Delete or move them first.`,
      );
      return;
    }
    setOfficeDeleteError(null);
    setDeleting(true);
    try {
    const { data, error: deleteError } = await supabase
      .from("offices")
      .delete()
      .eq("id", office.id)
      .select("id");
    if (deleteError) {
      console.error(deleteError.code, deleteError.message);
      setOfficeDeleteError(deleteError.code === "23503" ? "This office is linked to other records. Reassign those records before deleting this office." : "Unable to delete this office. Please try again or contact your system administrator.");
      return;
    }
    if (!data?.length) {
      setOfficeDeleteError(
        "Nothing was deleted. You may not have permission, or the record no longer exists.",
      );
      return;
    }
    await refresh();
    officeDeleteDialogRef.current?.close();
    onBack();
    } catch {
      setOfficeDeleteError("Unable to delete this office. Check your connection and try again.");
    } finally {
      setDeleting(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    setError(null);
    setSaving(true);

    // for backend
    // confirm column names thx
    const { data, error: updateError } = await supabase
      .from("offices")
      .update({
        name: text(form.get("name")),
        parent_office_code: text(form.get("parent_office_code")),
        head_employee: text(form.get("head_employee")),
        address: text(form.get("address")),
        is_active: form.get("is_active") === "true",
      })
      .eq("id", office.id)
      .select("id");

    setSaving(false);

    if (updateError) {
      console.error(updateError.code, updateError.message);
      setError("Unable to save the office details. Please try again. If the problem continues, contact your system administrator.");
      return;
    }
    if (!data?.length) {
      setError(
        "Nothing was updated. You may not have permission, or the record no longer exists.",
      );
      return;
    }

    await refresh();
    setEditing(false);
  }

  return (
    <aside className="detail-card office-detail-card card">
      <dialog ref={officeDeleteDialogRef} className="shift-delete-dialog admin-confirm-dialog" aria-labelledby="office-delete-title" aria-describedby="office-delete-description"
        onCancel={(event) => { if (deleting) event.preventDefault(); }}
        onClose={() => { setOfficeDeleteError(null); officeDeleteTriggerRef.current?.focus(); }}>
        <div className="admin-confirm-icon" aria-hidden="true"><Icon file="employee-records/trash.svg" /></div>
        <h2 id="office-delete-title">Delete office?</h2>
        <div id="office-delete-description" className="admin-confirm-description">
          <p>Delete <strong>{office.name}</strong>?</p>
          <p>Office code: <strong>{office.code}</strong></p>
          <p className="admin-confirm-notice"><span>This will permanently delete the office record.</span><span>This action cannot be undone.</span></p>
        </div>
        {officeDeleteError && <p className="admin-confirm-error" role="alert">{officeDeleteError}</p>}
        <div className="shift-delete-actions">
          <button type="button" autoFocus disabled={deleting} onClick={() => officeDeleteDialogRef.current?.close()}>Cancel</button>
          <button type="button" className="admin-confirm-submit is-danger" disabled={deleting} onClick={remove}>{deleting ? "Deleting…" : "Delete"}</button>
        </div>
      </dialog>
      <form id={formId} hidden onSubmit={save} />
      <div className="detail-person">
        <div>
          <small>{office.code}</small>
          <strong>
            {office.name} <em>{office.is_active ? "Active" : "Inactive"}</em>
          </strong>
          <span>Last updated · {formatOfficeDate(office.updated_at)}</span>
        </div>
        <div className="detail-actions">
          {editing ? (
            <>
              <button
                className="back-button"
                disabled={saving}
                onClick={() => {
                  setEditing(false);
                  setError(null);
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
              <button
                className="back-button"
                onClick={() => { setError(null); setEditing(true); }}
                type="button"
              >
                Edit
              </button>
              <button
                className="back-button danger"
                disabled={deleting}
                onClick={(event) => { officeDeleteTriggerRef.current = event.currentTarget; setOfficeDeleteError(null); officeDeleteDialogRef.current?.showModal(); }}
                type="button"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </>
          )}
        </div>
      </div>
      <div className={`detail-info${editing ? " office-edit-fields" : ""}`}>
        {editing ? (
          <>
            <div>
              <Icon file="employee-records/building.svg" />
              <b>Office Name</b>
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
              <Icon file="employee-records/building.svg" />
              <b>Parent Office</b>
              <Dropdown menuMinWidth={280}
                aria-label="Parent office"
                defaultValue={
                  office.parent_office_code
                    ? String(office.parent_office_code)
                    : ""
                }
                form={formId}
                name="parent_office_code"
              >
                <option value="">No parent office</option>
                {parentOptions.map((item) => (
                  <option key={item.id} value={String(item.code)}>
                    {item.name}
                  </option>
                ))}
              </Dropdown>
            </div>
            <div>
              <Icon file="employee-records/person.svg" />
              <b>Office Head</b>
              <input
                aria-label="Office head"
                defaultValue={office.head_employee ?? ""}
                form={formId}
                name="head_employee"
                placeholder="Enter the office head’s name"
              />
            </div>
            <div>
              <Icon file="employee-records/map-pin.svg" />
              <b>Address</b>
              <input
                aria-label="Address"
                defaultValue={office.address ?? ""}
                form={formId}
                name="address"
                placeholder="Enter the office address"
              />
            </div>
            <div>
              <Icon file="employee-records/status.svg" />
              <b>Status</b>
              <Dropdown menuMinWidth={280}
                aria-label="Status"
                defaultValue={office.is_active ? "true" : "false"}
                form={formId}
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
      <AttachedDocuments key={office.id} owner={office.name} />
    </aside>
  );
}

function AddOffice({ onClose }: { onClose: () => void }) {
  const feedback = useFormFeedback("Office", onClose);
  const { offices, refresh } = useOffices();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const live = offices ?? [];
  const officeList = live.length ? live : MOCK_OFFICES;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || feedback.saved) return;
    if (!event.currentTarget.reportValidity()) return;
    const form = new FormData(event.currentTarget);
    const code = text(form.get("code"))?.toUpperCase();
    const name = text(form.get("name"));

    setError(null);

    if (!code || !name) {
      setError("Office code and name are required.");
      return;
    }
    if (
      officeList.some(
        (item) => String(item.code).toLowerCase() === code.toLowerCase(),
      )
    ) {
      setError(`Office code ${code} already exists.`);
      return;
    }

    setSaving(true);

    // for backend
    // confirm these column names pls
    const { error: insertError } = await supabase.from("offices").insert({
      code,
      name,
      parent_office_code: text(form.get("parent_office_code")),
      head_employee: text(form.get("head_employee")),
      address: text(form.get("address")),
      is_active: form.get("is_active") === "true",
    });

    setSaving(false);

    if (insertError) {
      console.error(insertError.code, insertError.message);
      setError(insertError.message);
      return;
    }

    feedback.markSaved();
    await refresh();
  }

  return (
    <form ref={feedback.formRef} className="employee-form card office-add-form add-office-form" onSubmit={submit}>
      {feedback.dialogs}
      <FormSection title="Add Office" icon="employee-records/building-heading.svg">
        <Field name="code" label="Office Code*" placeholder="e.g. HR" />
        <label>
          <span>Parent Office</span>
          <Dropdown menuMinWidth={280} name="parent_office_code" defaultValue="">
            <option value="">None (top-level office)</option>
            {officeList.map((item) => (
              <option key={item.id} value={String(item.code)}>
                {item.name}
              </option>
            ))}
          </Dropdown>
        </label>
        <label>
          <span>Status*</span>
          <Dropdown menuMinWidth={280} name="is_active" defaultValue="true" required>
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
        <Field
          name="head_employee"
          label="Office Head"
          placeholder="Enter office head"
          wide
        />
        <Field
          name="address"
          label="Address"
          placeholder="Enter address"
          wide
        />
      </FormSection>
      <div className="form-actions">
        <button disabled={saving || feedback.saved} onClick={feedback.cancel} type="button">
          Cancel
        </button>
        <button className="primary" disabled={saving || feedback.saved} type="submit">
          <Icon file="employee-records/save.svg" /> {saving ? "Saving..." : "Save Office"}
        </button>
      </div>
      {error && (
        <div role="alert" className="text-sm text-red-600">
          {error}
        </div>
      )}
    </form>
  );
}

const departmentOptions = [
  "All Departments",
  "Medical Services",
  "Administrative",
];

function DepartmentFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Dropdown
      aria-label="Department"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {departmentOptions.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </Dropdown>
  );
}

function EmployeeList({
  selected,
  setSelected,
  search,
  setSearch,
  onAdd,
}: {
  selected: string | null;
  setSelected: (id: string) => void;
  search: string;
  setSearch: (value: string) => void;
  onAdd: () => void;
}) {
  const { employees, loading, error } = useEmployees();
  const [department, setDepartment] = useState("All Departments");
  const rowsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rows = rowsRef.current;
    if (!rows) return;
    const alignScrollbar = () => {
      rows.style.setProperty(
        "--employee-scrollbar-width",
        `${rows.offsetWidth - rows.clientWidth}px`,
      );
    };
    const observer = new ResizeObserver(alignScrollbar);
    observer.observe(rows);
    alignScrollbar();
    return () => observer.disconnect();
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return employees.filter(
      (employee) =>
        (department === "All Departments" ||
          employee.office_name === department) &&
        `${employee.agency_employee_no} ${employee.name} ${employee.office_name}`
          .toLowerCase()
          .includes(query),
    );
  }, [search, employees, department]);

  return (
    <section className="employee-list employee-record-list card">
      <div className="list-filters office-filters">
        <SearchInput
          value={search}
          onValueChange={setSearch}
          placeholder="Search by name, ID, or department..."
        />
        <div className="office-actions">
          <DepartmentFilter value={department} onChange={setDepartment} />
          <button type="button" className="office-expand-all office-add-btn" onClick={onAdd}>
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
            <span className="avatar">
              <Icon file="employee-records/person.svg" />
            </span>
            <span className="employee-copy">
              <small>{employee.agency_employee_no}</small>
              <strong>{employee.name}</strong>
              <span>
                {employee.office_name} · {employee.position}
              </span>
            </span>
            <span className="status">{formatStatusLabel(employee.status)}</span>
            <span className="office-view-btn">
              <span>Details</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
            </span>
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="empty">No employees match your search.</p>
        )}
      </div>
    </section>
  );
}

function EmployeeDetails({
  employee,
  onBack,
}: {
  employee: Employee;
  onBack: () => void;
}) {
  const info = [
    ["employee-records/phone.svg", "Contact No.", employee.mobile ?? "-"],
    ["employee-records/mail.svg", "Email", employee.email ?? "-"],
    ["employee-records/building.svg", "Department", employee.office_name],
    ["employee-records/briefcase.svg", "Position", employee.position],
    ["employee-records/status.svg", "Status", formatStatusLabel(employee.status)],
  ];

  return (
    <aside className="detail-card employee-detail-card card">
      <button className="back-button" onClick={onBack} type="button">
        <Icon file="employee-records/back.svg" /> Back to list
      </button>
      <div className="detail-person">
        <span className="avatar large">
          <Icon file="add-employee/user-round-muted.svg" />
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
      </div>
      <div className="detail-info">
        {info.map(([icon, label, value]) => (
          <div key={label}>
            <Icon file={icon} />
            <b>{label}</b>
            <span>{value}</span>
          </div>
        ))}
      </div>
      <AttachedDocuments key={employee.id} owner={employee.name} />
    </aside>
  );
}

function DashboardPage() {
  return (
    <div className="records-page">
      <div className="page-heading">
        <div>
          <h1>Dashboard</h1>
          <p>Overview of employee records and documents.</p>
        </div>
      </div>
      <StatCards interactive />
    </div>
  );
}

function RecordsTabPage({
  initialSelected = null,
}: {
  initialSelected?: string | null;
}) {
  const [tab, setTab] = useState<RecordsTab>("employees");
  const current = recordsTabs.find((item) => item.id === tab);
  return (
    <div className="page-wrap employee-records-page">
      <div className="page-heading compact">
        <div>
          <h1>Employee Records Management</h1>
          <p>View and manage employees, offices, and positions.</p>
        </div>
      </div>
      <div className="tablist" role="tablist">
        {recordsTabs.map((item) => (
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
      {tab === "employees" && (
        <EmployeeRecordsPage
          key={initialSelected ?? "employees"}
          initialSelected={initialSelected}
        />
      )}
      {tab === "offices" && <OfficesRecordsPage />}
      {tab === "positions" && <PositionsRecordsPage />}
    </div>
  );
}

function EmployeeRecordsPage({
  initialSelected = null,
}: {
  initialSelected?: string | null;
}) {
  const { employees } = useEmployees();
  const [selected, setSelected] = useState<string | null>(initialSelected);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const employee = employees.find((item) => item.id === selected);

  return (
    <div className="records-page">
      {/* Deprecated Employ}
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
      {adding ? (
        <AddEmployee onClose={() => setAdding(false)} />
      ) : employee ? (
        <EmployeeDetails employee={employee} onBack={() => setSelected(null)} />
      ) : (
        <div className="records-grid">
          <EmployeeList
            selected={selected}
            setSelected={setSelected}
            search={search}
            setSearch={setSearch}
            onAdd={() => setAdding(true)}
          />
        </div>
      )}
    </div>
  );
}

function OfficesRecordsPage() {
  const { offices } = useOffices();

  const live = offices ?? [];
  const source = live.length ? live : MOCK_OFFICES;

  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [adding, setAdding] = useState(false);

  const office = source.find((item) => item.id === selected);

  const toggleOffice = (code: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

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
  );
}

function PositionForm({
  position,
  onClose,
}: {
  position: Position | null;
  onClose: () => void;
}) {
  const feedback = useFormFeedback("Position", onClose);
  const { refresh } = usePositions();
  const { offices } = useOffices();
  const officeList = offices ?? [];
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || feedback.saved) return;
    if (!event.currentTarget.reportValidity()) return;
    const form = new FormData(event.currentTarget);
    const title = text(form.get("title"));
    const grade = num(form.get("salary_grade"));

    if (!title) {
      setError("Position title is required.");
      return;
    }
    if (
      grade !== null &&
      (!Number.isInteger(grade) || grade < 1 || grade > 33)
    ) {
      setError("Salary grade must be a whole number from 1 to 33.");
      return;
    }

    const values = {
      item_number: text(form.get("item_number")),
      title,
      salary_grade: grade,
      office_id: text(form.get("office_id")),
      is_active: form.get("is_active") === "true",
    };

    setError(null);
    setSaving(true);
    const { data, error: saveError } = position
      ? await supabase
          .from("positions")
          .update({ ...values, updated_at: new Date().toISOString() })
          .eq("id", position.id)
          .select("id")
      : await supabase.from("positions").insert(values).select("id");
    setSaving(false);

    if (saveError) {
      console.error(saveError.code, saveError.message);
      setError(
        saveError.code === "23505"
          ? "That item number is already used by another position."
          : saveError.message,
      );
      return;
    }
    if (!data?.length) {
      setError("Nothing was saved. You may not have permission.");
      return;
    }
    feedback.markSaved();
    await refresh();
  }

  return (
    <form ref={feedback.formRef} className="employee-form card office-add-form" onSubmit={submit}>
      {feedback.dialogs}
      <FormSection
        title={position ? "Edit Position" : "Add Position"}
        icon="employee-records/briefcase-heading.svg"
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
          <Dropdown menuMinWidth={280}
            name="is_active"
            defaultValue={position?.is_active === false ? "false" : "true"}
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Dropdown>
        </label>
        <label className="wide">
          <span>Office</span>
          <Dropdown menuMinWidth={280} name="office_id" defaultValue={position?.office_id ?? ""}>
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
        <button disabled={saving || feedback.saved} onClick={feedback.cancel} type="button">
          Cancel
        </button>
        <button className="primary" disabled={saving || feedback.saved} type="submit">
          <Icon file="employee-records/save.svg" /> {saving ? "Saving..." : "Save Position"}
        </button>
      </div>
      {error && (
        <div role="alert" className="text-sm text-red-600">
          {error}
        </div>
      )}
    </form>
  );
}

function PositionsRecordsPage() {
  const { positions, loading, error, refresh } = usePositions();
  const { offices } = useOffices();
  const officeList = offices ?? [];
  const [search, setSearch] = useState("");
  const [officeFilter, setOfficeFilter] = useState("");
  const [editing, setEditing] = useState<Position | "new" | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const officeName = (id: string | null) =>
    officeList.find((item) => item.id === id)?.name ?? "—";

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return positions.filter(
      (p) =>
        (!officeFilter || p.office_id === officeFilter) &&
        (!query ||
          `${p.item_number ?? ""} ${p.title} ${officeName(p.office_id)}`
            .toLowerCase()
            .includes(query)),
    );
  }, [positions, search, officeFilter, officeList]);

  async function remove(p: Position) {
    if (!window.confirm(`Delete position "${p.title}"? This cannot be undone.`))
      return;
    setActionError(null);
    setBusyId(p.id);
    const { data, error: deleteError } = await supabase
      .from("positions")
      .delete()
      .eq("id", p.id)
      .select("id");
    setBusyId(null);

    if (deleteError) {
      console.error(deleteError.code, deleteError.message);
      setActionError(
        deleteError.code === "23503"
          ? "This position is assigned to employees. Reassign them first, or set the position to Inactive instead."
          : deleteError.message,
      );
      return;
    }
    if (!data?.length) {
      setActionError(
        "Nothing was deleted. You may not have permission, or the record no longer exists.",
      );
      return;
    }
    await refresh();
  }

  if (editing) {
    return (
      <div className="records-page">
        <PositionForm
          position={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      </div>
    );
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
              menuMinWidth={280}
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
              {filtered.map((p) => (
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
                    <div className="pos-actions">
                      <button type="button" onClick={() => setEditing(p)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="danger"
                        disabled={busyId === p.id}
                        onClick={() => remove(p)}
                      >
                        {busyId === p.id ? "Deleting..." : "Delete"}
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
        {actionError && (
          <p role="alert" className="text-sm text-red-600">
            {actionError}
          </p>
        )}
        <TablePagination
          label={`Showing ${filtered.length} of ${positions.length} positions`}
          pages={1}
        />
      </section>
    </div>
  );
}

function Field({
  label,
  placeholder,
  name,
  type = "text",
  wide = false,
  defaultValue,
}: {
  label: string;
  placeholder: string;
  name: string;
  type?: string;
  wide?: boolean;
  defaultValue?: string;
}) {
  const numberRef = useRef<HTMLInputElement>(null);
  if (name === "birth_date" && type === "date") {
    return (
      <DatePicker
        name={name}
        label={label}
        placeholder={placeholder}
        required={label.includes("*")}
        wide={wide}
      />
    );
  }
  if (name === "weight_kg" || name === "height_m" || name === "salary_grade") {
    const adjustWeight = (increase: boolean) => {
      const input = numberRef.current;
      if (!input) return;
      if (increase) input.stepUp();
      else input.stepDown();
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      input.focus();
    };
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
            min={name === "salary_grade" ? 1 : 0.01}
            max={name === "salary_grade" ? 33 : name === "height_m" ? 3 : undefined}
            step={name === "salary_grade" ? 1 : 0.01}
            onChange={(event) => event.currentTarget.setCustomValidity("")}
            onInvalid={(event) => {
              if (name === "height_m") event.currentTarget.setCustomValidity("Enter height in meters between 0.01 and 3, for example 1.67 for 167 cm.");
            }}
            required={label.includes("*")}
          />
          <div className="weight-stepper">
            {[true, false].map((increase) => (
              <button
                key={String(increase)}
                type="button"
                aria-label={`${increase ? "Increase" : "Decrease"} ${name === "salary_grade" ? "salary grade" : name === "height_m" ? "height" : "weight"}`}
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
    );
  }
  return (
    <label className={wide ? "wide" : ""}>
      <span>{label}</span>
      <input
        name={name}
        type={type}
        placeholder={placeholder}
        defaultValue={defaultValue}
        required={label.includes("*")}
      />
    </label>
  );
}

function SelectField({
  label,
  placeholder,
  name,
  options,
  wide = false,
  defaultValue = "",
}: {
  label: string;
  placeholder: string;
  name: string;
  options: string[];
  wide?: boolean;
  defaultValue?: string;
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
  );
}

function FormSection({
  title,
  icon,
  children,
}: {
  title: string;
  icon: string;
  children: ReactNode;
}) {
  return (
    <section className="form-section">
      <h2>
        <Icon file={icon} />
        {title}
      </h2>
      <div className="field-grid">{children}</div>
    </section>
  );
}

function AddEmployee({ onClose }: { onClose: () => void }) {
  const { refresh } = useEmployees();
  const enums = useEnums();
  const cancelDialogRef = useRef<HTMLDialogElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const successDialogRef = useRef<HTMLDialogElement>(null);
  const employeeFormRef = useRef<HTMLFormElement>(null);
  const employeePageRef = useRef<HTMLDivElement>(null);
  const initialEmployeeValues = useRef<string | null>(null);
  const formSnapshot = (form: HTMLFormElement) => JSON.stringify(
    Array.from(new FormData(form).entries()).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value.name]),
  );
  const [saved, setSaved] = useState(false);
  const docs = [
    "Resume",
    "Contract",
    "Certificate",
    "Medical License",
    "Government ID",
  ];
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (employeeFormRef.current) initialEmployeeValues.current = formSnapshot(employeeFormRef.current);
  }, []);

  const cancelEmployeeForm = () => {
    const form = employeeFormRef.current;
    const hasChanges = form && formSnapshot(form) !== initialEmployeeValues.current;
    const hasFiles = Array.from(employeePageRef.current?.querySelectorAll<HTMLInputElement>('input[type="file"]') ?? [])
      .some((input) => Boolean(input.files?.length));
    if (hasChanges || hasFiles) cancelDialogRef.current?.showModal();
    else onClose();
  };

  useEffect(() => {
    if (saved && !successDialogRef.current?.open) successDialogRef.current?.showModal();
  }, [saved]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || saved) return;
    const formE1 = event.currentTarget;
    if (!formE1.reportValidity()) return;
    const form = new FormData(formE1);

    setError(null);
    setSaved(false);
    setLoading(true);

    try {
    const { error: insertError } = await supabase.from("employees").insert({
      agency_employee_no: text(form.get("agency_employee_no")),
      surname: text(form.get("surname")),
      first_name: text(form.get("first_name")),
      middle_name: text(form.get("middle_name")),
      name_extension: text(form.get("name_extension")),
      birth_date: date(form.get("birth_date")),
      birth_place: text(form.get("birth_place")),
      sex: text(form.get("sex")),
      civil_status: text(form.get("civil_status")),
      height_m: num(form.get("height_m")),
      weight_kg: num(form.get("weight_kg")),
      blood_type: text(form.get("blood_type")),
      pagibig_id_no: text(form.get("pagibig_id_no")),
      philhealth_no: text(form.get("philhealth_no")),
      philsys_no: text(form.get("philsys_no")),
      tin: text(form.get("tin")),
      employee_status: text(form.get("employee_status")),
    });

    if (insertError) {
      console.error(insertError.code, insertError.message);
      setError(insertError.code === "22003" ? "A number exceeds the supported limit. Check your height in meters and weight in kilograms before saving." : insertError.message);
      return;
    }

    setSaved(true);
    await refresh();
    } catch {
      setError("Unable to complete the request. Check your connection before trying again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-wrap add-employee-page" ref={employeePageRef}>
      <dialog ref={successDialogRef} className="shift-delete-dialog admin-confirm-dialog"
        aria-labelledby="employee-success-title" aria-describedby="employee-success-description"
        onClose={onClose}>
        <div className="admin-confirm-icon" aria-hidden="true"><Icon file="document-management/check.svg" /></div>
        <h2 id="employee-success-title">Save complete</h2>
        <div id="employee-success-description" className="admin-confirm-description">
          <p>The employee record has been saved successfully.</p>
          <p>You can now view it in Employee Records.</p>
        </div>
        <div className="shift-delete-actions">
          <button type="button" autoFocus className="admin-confirm-submit employee-success-back" onClick={() => successDialogRef.current?.close()}>Back to Employee Records</button>
        </div>
      </dialog>
      <dialog ref={cancelDialogRef} className="shift-delete-dialog admin-confirm-dialog"
        aria-labelledby="employee-cancel-title" aria-describedby="employee-cancel-description"
        onClose={() => cancelButtonRef.current?.focus()}>
        <div className="admin-confirm-icon" aria-hidden="true"><Icon file="employee-records/back.svg" /></div>
        <h2 id="employee-cancel-title">Discard unsaved changes?</h2>
        <div id="employee-cancel-description" className="admin-confirm-description">
          <p>Are you sure you want to close this form without saving?</p>
          <p className="admin-confirm-notice">Any unsaved information will be lost.</p>
        </div>
        <div className="shift-delete-actions">
          <button type="button" autoFocus onClick={() => cancelDialogRef.current?.close()}>Keep Editing</button>
          <button type="button" className="admin-confirm-submit is-danger" onClick={() => { cancelDialogRef.current?.close(); onClose(); }}>Discard Changes</button>
        </div>
      </dialog>
      <div className="form-layout">
        <form ref={employeeFormRef} className="employee-form card" onSubmit={submit}>
          <FormSection
            title="Basic Information"
            icon="employee-records/person.svg"
          >
            <Field
              name="agency_employee_no"
              label="Agency Employee Number*"
              placeholder="Enter agency employee number"
            />
            <Field
              name="first_name"
              label="First Name*"
              placeholder="Enter first name"
            />
            <Field
              name="surname"
              label="Last Name*"
              placeholder="Enter last name"
            />
            <Field
              name="middle_name"
              label="Middle Name"
              placeholder="Enter middle name"
            />
            <SuffixInput />
            <Field
              name="birth_date"
              label="Date of Birth*"
              placeholder="dd/mm/yyyy"
              type="date"
            />
            <Field
              name="birth_place"
              label="Place of Birth"
              placeholder="Enter birthplace"
            />
            <SelectField
              name="sex"
              label="Sex at Birth*"
              placeholder="Select sex"
              options={enums.sex_type ?? []}
            />
            <SelectField
              name="civil_status"
              label="Civil Status*"
              placeholder="Select civil status"
              options={enums.civil_status_type ?? []}
            />
            <Field
              name="height_m"
              label="Height (m)"
              placeholder="Enter height in meters"
              type="number"
            />
            <Field
              name="weight_kg"
              label="Weight (kg)"
              placeholder="Enter weight in kilograms"
              type="number"
            />
            <SelectField
              name="blood_type"
              label="Blood Type"
              placeholder="Select blood type"
              options={enums.blood_type_enum ?? []}
            />
            <Field
              name="pagibig_id_no"
              label="Pag-IBIG ID number"
              placeholder="Enter Pag-IBIG ID number"
            />
            <Field
              name="philhealth_no"
              label="PhilHealth Number"
              placeholder="Enter PhilHealth number"
            />
            <Field
              name="philsys_no"
              label="PhilSys Card Number (PCN)"
              placeholder="Enter PCN"
            />
            <Field
              name="tin"
              label="Tax Identification Number (TIN)"
              placeholder="Enter TIN"
            />
            <SelectField
              name="employee_status"
              label="Employement Status"
              placeholder="Select employment status"
              options={enums.employee_status_type ?? []}
            />
          </FormSection>
          <div className="form-actions">
            <button ref={cancelButtonRef} type="button" disabled={loading} onClick={cancelEmployeeForm}>
              Cancel
            </button>
            <button className="primary" type="submit" disabled={loading || saved}>
              <Icon file="employee-records/save.svg" /> {loading ? "Saving…" : "Save Employee"}
            </button>
          </div>
          {error && (
            <div role="alert" className="text-sm text-red-600">
              {error}
            </div>
          )}
        </form>
        <div className="form-side">
          <section className="profile-upload card">
            <h2>
              <Icon file="employee-records/person.svg" /> Profile Image
            </h2>
            <label>
              <span className="profile-placeholder">
                <Icon file="add-employee/user-round-muted.svg" />
              </span>
              <input
                type="file"
                aria-label="Upload profile image"
                accept="image/png,image/jpeg"
              />
              <b>
                <Icon file="employee-records/upload.svg" /> Upload Image
              </b>
            </label>
            <small>Supported formats: JPG, PNG (Max 2MB)</small>
          </section>
          <section className="required-docs card">
            <h2>
              <Icon file="employee-records/file.svg" /> Required Documents
            </h2>
            {docs.map((doc) => (
              <div key={doc}>
                <span className="doc-icon">
                  <Icon file="employee-records/file.svg" />
                </span>
                <span>
                  <strong>{doc}</strong>
                  <small>PDF, DOC, DOCX (Max 5MB)</small>
                </span>
                <label>
                  <input type="file" aria-label={`Upload ${doc}`} />
                  <Icon file="employee-records/upload.svg" /> Upload
                </label>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}

function DocumentsPage() {
  const [tab, setTab] = useState<DocumentTab>("all");
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("All Departments");
  const [category, setCategory] = useState("All Categories");
  const [status, setStatus] = useState("All Status");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documentRows.filter(
      (row) =>
        (tab !== "archive" || row.status === "Archived") &&
        (department === "All Departments" || row.department === department) &&
        (category === "All Categories" || row.category === category) &&
        (status === "All Status" || row.status === status) &&
        `${row.name} ${row.employee} ${row.category} ${row.department}`
          .toLowerCase()
          .includes(q),
    );
  }, [tab, query, department, category, status]);

  return (
    <div className="page-wrap document-management-page">
      <div className="page-heading compact">
        <div>
          <h1>Document Management</h1>
          <p>View and organize employee documents.</p>
        </div>
      </div>
      <StatCards stats={documentStats} interactive />
      <div className="schedule-tabs docm-tabs" role="tablist">
        {documentTabs.map((item) => (
          <button
            aria-selected={tab === item.id}
            className={tab === item.id ? "active" : ""}
            key={item.id}
            onClick={() => setTab(item.id)}
            role="tab"
            type="button"
          >
            <span className="docm-tab-content">
              <Icon file={item.icon} />
              <span>{item.label}</span>
            </span>
          </button>
        ))}
      </div>
      <section className="card docm-card">
        <div className="docm-filters">
          <SearchInput
            className="docm-search"
            value={query}
            onValueChange={setQuery}
            placeholder="Search by document, employee, or keyword..."
          />
          <Dropdown
            aria-label="Department"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          >
            <option>All Departments</option>
            <option>Medical Services</option>
            <option>Administrative</option>
            <option>Clinical Services</option>
            <option>Support Services</option>
          </Dropdown>
          <Dropdown
            aria-label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option>All Categories</option>
            <option>Contract</option>
            <option>Certificate</option>
            <option>Medical</option>
            <option>Identification</option>
            <option>Evaluation</option>
          </Dropdown>
          <Dropdown
            aria-label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option>All Status</option>
            <option>Active</option>
            <option>Archived</option>
          </Dropdown>
        </div>
        <div className="table-wrap docm-wrap">
          <table>
            <thead>
              <tr>
                <th />
                {[
                  "Document Name",
                  "Employee",
                  "Category",
                  "Department",
                  "Date Uploaded",
                  "Status",
                  "Actions",
                ].map((heading) => (
                  <th key={heading}>{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <input type="checkbox" aria-label={`Select ${row.name}`} />
                  </td>
                  <td>
                    <span className="docm-name">
                      <span className="doc-icon">
                        <Icon file="add-employee/file-text.svg" />
                      </span>
                      <span>
                        <b>{row.name}</b>
                        <small>{row.size}</small>
                      </span>
                    </span>
                  </td>
                  <td>{row.employee}</td>
                  <td>
                    <span className={`docm-cat ${row.category.toLowerCase()}`}>
                      {row.category}
                    </span>
                  </td>
                  <td>{row.department}</td>
                  <td>{row.uploaded}</td>
                  <td>
                    <span className={`docm-status ${row.status.toLowerCase()}`}>
                      {row.status}
                    </span>
                  </td>
                  <td>
                    <div className="docm-actions">
                      <button aria-label={`View ${row.name}`} type="button">
                        <Icon file="employee-details/eye.svg" />
                      </button>
                      <button aria-label={`Download ${row.name}`} type="button">
                        <Icon file="document-management/download.svg" />
                      </button>
                      <button aria-label={`More for ${row.name}`} type="button">
                        <Icon file="document-management/ellipsis-vertical.svg" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className="empty">No documents match the selected filters.</p>
          )}
        </div>
        <TablePagination
          label={`Showing ${rows.length} of ${documentRows.length} documents`}
          pages={1}
        />
      </section>
    </div>
  );
}

function HistoryPage({ onView }: { onView: (id: string) => void }) {
  const { employees } = useEmployees();
  const [query, setQuery] = useState("");
  const [activityDate, setActivityDate] = useState("");
  const selectedActivityDate = activityDate
    ? (() => {
        const [year, month, day] = activityDate.split("-").map(Number);
        return new Date(year, month - 1, day).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
      })()
    : "";
  const visibleActivity = selectedActivityDate
    ? recentActivity.filter((item) => item[3] === selectedActivityDate)
    : recentActivity;
  const filtered = employees.filter((employee) =>
    `${employee.name} ${employee.agency_employee_no}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <div className="page-wrap">
      <div className="page-heading compact">
        <div>
          <h1>View History</h1>
          <p>Review employee record and document activity.</p>
        </div>
      </div>
      <div className="history-grid">
        <div className="history-wrap">
          <div className="history-filters card">
            <SearchInput
              value={query}
              onValueChange={setQuery}
              placeholder="Search by name, ID, or document..."
            />
            <Dropdown aria-label="Activity type">
              <option>All Activities</option>
              <option>Document Uploaded</option>
              <option>Information Updated</option>
            </Dropdown>
            <div className="history-date-filter">
              <DatePicker
                name="history-date"
                label="Filter timeline by date"
                placeholder="View Calendar"
                onValueChange={setActivityDate}
              />
            </div>
          </div>
          <section className="activity-log card">
            <header>
              <h2>
                <Icon file="sidebar/users-round.svg" /> Employee Activity Log
              </h2>
              <span className="history-recent">Recent</span>
            </header>
            <div className="activity-list">
              {filtered.map((employee) => (
                <div
                  className="activity-employee"
                  key={employee.agency_employee_no}
                >
                  <span className="avatar">
                    <Icon file="employee-records/user-round.svg" />
                  </span>
                  <span>
                    <small>{employee.agency_employee_no}</small>
                    <strong>{employee.name}</strong>
                    <span>
                      {employee.office_name} · {employee.position}
                    </span>
                    {/* <em>Last activity: {employee.activity}</em> */}
                  </span>
                  <button onClick={() => onView(employee.agency_employee_no)}>
                    View Details ›
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
        <section className="timeline card">
          <h2>Recent Activity Timeline</h2>
          <div>
            {visibleActivity.length === 0 && (
              <p className="history-date-empty">
                No sample activities for this date. Use Clear in the calendar to
                show all activities.
              </p>
            )}
            {visibleActivity.map(
              ([title, person, detail, date, time, type]) => (
                <article key={`${title}-${person}`}>
                  <span className="timeline-icon">
                    <Icon
                      file={
                        type === "edit"
                          ? "c1761.svg"
                          : type === "trash"
                            ? "employee-details/trash-2.svg"
                            : "add-employee/file-text.svg"
                      }
                    />
                  </span>
                  <p>
                    <strong>{title}</strong>
                    <b>{person}</b>
                    <span>{detail}</span>
                  </p>
                  <time>
                    {date}
                    <br />
                    {time}
                  </time>
                </article>
              ),
            )}
          </div>
        </section>
      </div>
    </div>
  );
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
  );
}

function useScheduleRoster() {
  const { employees } = useEmployees();
  const { shift_types } = useShiftTypes();
  const { shift_assignments } = useShiftAssignments();
  return shift_assignments.flatMap((assignment) => {
    const employee = employees.find((item) => item.id === assignment.employee);
    const shift = shift_types.find((item) => item.id === assignment.shift_type);
    return employee && shift ? [{ ...assignment, employee, shift }] : [];
  });
}

function isoDate(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function ShiftTimeline({
  assigned,
}: {
  assigned: ReturnType<typeof useScheduleRoster>;
}) {
  const groups = Array.from(
    assigned
      .reduce((map, item) => {
        map.set(item.shift.id, {
          shift: item.shift,
          count: (map.get(item.shift.id)?.count ?? 0) + 1,
        });
        return map;
      }, new Map<string, { shift: (typeof assigned)[number]["shift"]; count: number }>())
      .values(),
  );
  const total = assigned.length;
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
        <p className="shift-timeline-empty">No shift assignments for the selected date.</p>
      )}
    </div>
  );
}

function DailyView({
  selectedDate,
  roster: allRoster,
}: {
  selectedDate: Date;
  roster: ReturnType<typeof useScheduleRoster>;
}) {
  const roster = allRoster.filter(
    (item) => item.schedule_date === isoDate(selectedDate),
  );
  const total = roster.length;
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(
    null,
  );
  const [hoveredDepartment, setHoveredDepartment] = useState<string | null>(
    null,
  );
  const activeDepartment = hoveredDepartment ?? selectedDepartment;

  const departments = Array.from(
    roster.reduce((map, { employee }) => {
      const key = employee.office_name || "Unassigned";
      map.set(key, (map.get(key) ?? 0) + 1);
      return map;
    }, new Map<string, number>()),
  );
  let running = 0;
  const segments = departments.map(([name, n], i) => {
    const offset = running;
    const percent = (n / total) * 100;
    running += percent;
    return {
      name,
      count: n,
      offset,
      percent,
      color: departmentColors[i % departmentColors.length],
    };
  });
  const toggleDepartment = (name: string) =>
    setSelectedDepartment((current) => (current === name ? null : name));
  const shifts = Array.from(
    new Map(roster.map((item) => [item.shift.id, item.shift])).values(),
  );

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
                        className={`report-donut-segment${activeDepartment === name ? " is-active" : ""}${activeDepartment && activeDepartment !== name ? " is-muted" : ""}`}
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
                            event.preventDefault();
                            toggleDepartment(name);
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
                  className={`dv-department-button${activeDepartment === name ? " is-active" : ""}`}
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
  );
}

function MonthlyView({
  selectedDate,
  onSelect,
  roster,
}: {
  selectedDate: Date;
  onSelect: (date: Date) => void;
  roster: ReturnType<typeof useScheduleRoster>;
}) {
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from(
    { length: Math.ceil((firstDay + daysInMonth) / 7) * 7 },
    (_, index) => index - firstDay + 1,
  );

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
  );
}

function ScheduleCalendar() {
  const roster = useScheduleRoster();
  const { employees } = useEmployees();
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [shiftFilter, setShiftFilter] = useState("");
  const filteredRoster = roster.filter(
    (item) =>
      (!departmentFilter || item.employee.office_name === departmentFilter) &&
      (!employeeFilter || item.employee.id === employeeFilter) &&
      (!shiftFilter || item.shift.id === shiftFilter) &&
      item.shift.is_active,
  );
  const [view, setView] = useState("Daily");
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [weekPickerOpen, setWeekPickerOpen] = useState(false);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [monthPickerYear, setMonthPickerYear] = useState(() =>
    new Date().getFullYear(),
  );
  const monthPickerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!monthPickerOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (!monthPickerRef.current?.contains(event.target as Node))
        setMonthPickerOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [monthPickerOpen]);
  const dateIso = (value: Date) =>
    `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
  const weekStart = new Date(
    selectedDate.getFullYear(),
    selectedDate.getMonth(),
    selectedDate.getDate() - ((selectedDate.getDay() + 6) % 7),
  );
  const weekEnd = new Date(
    weekStart.getFullYear(),
    weekStart.getMonth(),
    weekStart.getDate() + 6,
  );
  const formatWeekDate = (value: Date) =>
    value.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  const selectCalendarDate = (value: string) => {
    if (value) {
      const [year, month, day] = value.split("-").map(Number);
      setSelectedDate(new Date(year, month - 1, day));
    }
  };
  return (
    <>
      {/* <StatCards stats={scheduleStats} interactive /> */}
      <section className="calendar-card card">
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
                    setMonthPickerYear(selectedDate.getFullYear());
                    setMonthPickerOpen((open) => !open);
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
                        disabled={monthPickerYear <= 1}
                        onClick={() =>
                          setMonthPickerYear((year) => Math.max(1, year - 1))
                        }
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
                      </button>
                      <button
                        type="button"
                        className="date-picker-nav"
                        aria-label="Next year"
                        disabled={monthPickerYear >= 9999}
                        onClick={() =>
                          setMonthPickerYear((year) => Math.min(9999, year + 1))
                        }
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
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
                            );
                            setMonthPickerOpen(false);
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
                          setSelectedDate(new Date());
                          setMonthPickerOpen(false);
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
                  setView(option);
                  setWeekPickerOpen(false);
                  setMonthPickerOpen(false);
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
          <button type="button">+ Add Schedule</button>
          <button className="primary" type="button">
            Publish Schedule
          </button>
        </div>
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
                      );
                      const dayAssignments = filteredRoster.filter(
                        (item) =>
                          item.employee.id === employee.id &&
                          item.schedule_date === isoDate(day),
                      );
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
                      );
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
  );
}

function ShiftTypes() {
  const { shift_types: shifts, loading, error, refresh } = useShiftTypes();
  const [tone, setTone] = useState<Tone>("green");
  const [search, setSearch] = useState("");
  const [saved, setSaved] = useState(false);
  const [savingShift, setSavingShift] = useState(false);
  const [formVersion, setFormVersion] = useState(0);
  const cancelShiftRef = useRef<HTMLDialogElement>(null);
  const successShiftRef = useRef<HTMLDialogElement>(null);
  const initialShiftValues = useRef("");
  const [editingShift, setEditingShift] = useState<
    (typeof shifts)[number] | null
  >(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [shiftToDelete, setShiftToDelete] = useState<{
    id: string;
    name: string;
    is_active: boolean;
  } | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const shiftSnapshot = (form: HTMLFormElement) => JSON.stringify(Array.from(new FormData(form).entries()));
  useEffect(() => {
    if (formRef.current) initialShiftValues.current = shiftSnapshot(formRef.current);
  }, [editingShift, formVersion]);
  useEffect(() => {
    if (saved && !successShiftRef.current?.open) successShiftRef.current?.showModal();
  }, [saved]);
  const resetShiftForm = () => {
    setSaved(false);
    setEditingShift(null);
    setTone("green");
    setFormVersion((version) => version + 1);
  };
  const cancelShiftForm = () => {
    const originalTone = editingShift?.color_code ?? toneColors.green;
    const changed = (formRef.current && shiftSnapshot(formRef.current) !== initialShiftValues.current)
      || toneColors[tone].toLowerCase() !== originalTone.toLowerCase();
    if (changed) cancelShiftRef.current?.showModal();
    else resetShiftForm();
  };

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (shiftToDelete && dialog && !dialog.open) dialog.showModal();
  }, [shiftToDelete]);

  useEffect(() => {
    if (!editingShift) return;
    setTone(
      (Object.keys(toneColors) as Tone[]).find(
        (key) =>
          toneColors[key].toLowerCase() ===
          editingShift.color_code.toLowerCase(),
      ) ?? "green",
    );
  }, [editingShift]);

  const visible = shifts.filter((shift) =>
    shift.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingShift || saved) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const text = (key: string) => String(data.get(key) ?? "");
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
    };
    setSavingShift(true);
    try {
    const { data: savedRows, error } = editingShift
      ? await supabase
          .from("shift_types")
          .update(payload)
          .eq("id", editingShift.id).select("id")
      : await supabase.from("shift_types").insert(payload).select("id");
    if (error) {
      toast.error(`Could not save shift: ${error.message}`);
      return;
    }
    if (!savedRows?.length) { toast.error("The shift type was not saved. Check your access and try again."); return; }
    setSaved(true);
    await refresh();
    } catch {
      toast.error("Unable to save the shift type. Check your connection and try again.");
    } finally {
      setSavingShift(false);
    }
  };

  return (
    <div className="shift-layout">
      <dialog ref={cancelShiftRef} className="shift-delete-dialog admin-confirm-dialog" aria-labelledby="shift-cancel-title" aria-describedby="shift-cancel-description">
        <div className="admin-confirm-icon" aria-hidden="true"><Icon file="employee-records/back.svg" /></div>
        <h2 id="shift-cancel-title">Discard unsaved changes?</h2>
        <div id="shift-cancel-description" className="admin-confirm-description"><p>Are you sure you want to cancel without saving?</p><p className="admin-confirm-notice">Any unsaved shift information will be lost.</p></div>
        <div className="shift-delete-actions">
          <button type="button" autoFocus onClick={() => cancelShiftRef.current?.close()}>Keep Editing</button>
          <button type="button" className="admin-confirm-submit is-danger" onClick={() => { cancelShiftRef.current?.close(); resetShiftForm(); }}>Discard Changes</button>
        </div>
      </dialog>
      <dialog ref={successShiftRef} className="shift-delete-dialog admin-confirm-dialog" aria-labelledby="shift-success-title" aria-describedby="shift-success-description" onClose={resetShiftForm}>
        <div className="admin-confirm-icon" aria-hidden="true"><Icon file="document-management/check.svg" /></div>
        <h2 id="shift-success-title">Save complete</h2>
        <div id="shift-success-description" className="admin-confirm-description"><p>The shift type has been saved successfully.</p><p>You can now view it in the shift types list.</p></div>
        <div className="shift-delete-actions"><button type="button" autoFocus className="admin-confirm-submit employee-success-back" onClick={() => successShiftRef.current?.close()}>Back to Shift Types</button></div>
      </dialog>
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
                        style={{ backgroundColor: editingShift?.id === shift.id ? toneColors[tone] : shift.color_code }}
                        title={editingShift?.id === shift.id && toneColors[tone].toLowerCase() !== shift.color_code.toLowerCase() ? "Color preview — save to apply" : "Shift color"}
                      />
                    </td>
                    <td>
                      <span
                        className={`status ${shift.is_active ? "" : "inactive"}`}
                      >
                        {shift.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="row-actions">
                      <button
                        aria-label={`Edit ${shift.name}`}
                        type="button"
                        onClick={() => {
                          setEditingShift(shift);
                          formRef.current?.scrollIntoView({
                            behavior: "smooth",
                            block: "center",
                          });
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
                          deleteTriggerRef.current = event.currentTarget;
                          setShiftToDelete(shift);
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
          setShiftToDelete(null);
          deleteTriggerRef.current?.focus();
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
        <h2 id="shift-delete-title">
          {shiftToDelete?.is_active ? "Deactivate" : "Activate"} shift type?
        </h2>
        <p id="shift-delete-description">
          {shiftToDelete?.is_active ? "Deactivate" : "Reactivate"}{" "}
          <strong>{shiftToDelete?.name}</strong>? It will remain in existing
          schedules.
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
                  .update({ is_active: !shiftToDelete.is_active })
                  .eq("id", shiftToDelete.id);
                if (error) toast.error(error.message);
                else await refresh();
              }
              deleteDialogRef.current?.close();
            }}
          >
            {shiftToDelete?.is_active ? "Deactivate" : "Activate"}
          </button>
        </div>
      </dialog>

      <form
        key={`${editingShift?.id ?? "new-shift"}-${formVersion}`}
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
          <TimePicker name="start" label="Start Time*" defaultValue={editingShift?.start_time.slice(0, 5) ?? ""} />
          <TimePicker name="end" label="End Time*" defaultValue={editingShift?.end_time.slice(0, 5) ?? ""} />
          <NumberField label="Unpaid Break (minutes)" name="unpaid_break_minutes" defaultValue={editingShift?.unpaid_break_minutes ?? 0} />
          <NumberField label="Paid Break (minutes)" name="paid_break_minutes" defaultValue={editingShift?.paid_break_minutes ?? 0} />
          <NumberField label="Grace Period (minutes)" name="grace_period_in_minutes" defaultValue={editingShift?.grace_period_in_minutes ?? ""} placeholder="Optional" />
          <NumberField label="Early Out Threshold (minutes)" name="early_out_threshold_minutes" defaultValue={editingShift?.early_out_threshold_minutes ?? ""} placeholder="Optional" />
          <div className="swatch-field">
            <span>Shift Color*</span>
            <div className="swatches">
              {tones.map((item) => (
                <button
                  aria-label={`${item[0].toUpperCase() + item.slice(1)} color`}
                  title={item[0].toUpperCase() + item.slice(1)}
                  aria-pressed={tone === item}
                  style={{ backgroundColor: toneColors[item] }}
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
            onClick={cancelShiftForm}
            disabled={savingShift || saved}
            type="button"
          >
            Cancel
          </button>
          <button className="primary" type="submit" disabled={savingShift || saved}>
            <Icon file="add-employee/save.svg" />{" "}
            {savingShift ? "Saving…" : editingShift ? "Update Shift Type" : "Save Shift Type"}
          </button>
        </div>
      </form>
    </div>
  );
}

function PanelTitle({
  title,
  subtitle,
  icon = "c1b56.svg",
}: {
  title: string;
  subtitle: string;
  icon?: string;
}) {
  return (
    <div className="panel-title">
      <Icon file={icon} />
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
    </div>
  );
}

function ScheduleSelect({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="sched-field">
      <span>{label}</span>
      <Dropdown aria-label={label} defaultValue="">
        <option value="">{children}</option>
      </Dropdown>
    </div>
  );
}

function ShiftPill({ shift }: { shift: string }) {
  return (
    <span className={`shift-pill ${shift.toLowerCase()}`}>
      <strong>{shift}</strong>
      <small>{shiftTimes[shift]?.replace(/\s+(AM|PM)/g, "\u00a0$1")}</small>
    </span>
  );
}

function AssignShifts() {
  const {
    shift_assignments: assignments,
    loading,
    error,
    refresh,
  } = useShiftAssignments();
  const { shift_types } = useShiftTypes();
  const { employees } = useEmployees();
  const [employeeId, setEmployeeId] = useState("");
  const [shiftTypeId, setShiftTypeId] = useState("");
  const [assignmentToRemove, setAssignmentToRemove] = useState<string | null>(
    null,
  );
  const [clearListRequested, setClearListRequested] = useState(false);
  const removeDialogRef = useRef<HTMLDialogElement>(null);
  const clearDialogRef = useRef<HTMLDialogElement>(null);
  const clearTriggerRef = useRef<HTMLButtonElement>(null);
  const removeTriggerRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (
      assignmentToRemove !== null &&
      removeDialogRef.current &&
      !removeDialogRef.current.open
    )
      removeDialogRef.current.showModal();
  }, [assignmentToRemove]);
  useEffect(() => {
    if (
      clearListRequested &&
      clearDialogRef.current &&
      !clearDialogRef.current.open
    )
      clearDialogRef.current.showModal();
  }, [clearListRequested]);
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const offset = new Date(year, month, 1).getDay();
  const numberOfDays = new Date(year, month + 1, 0).getDate();
  const calendarDates = Array.from(
    { length: Math.ceil((offset + numberOfDays) / 7) * 7 },
    (_, index) => new Date(year, month, index - offset + 1),
  );
  const formattedDate = selectedDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const scheduleDate = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`;
  const selectedShift = shift_types.find((shift) => shift.id === shiftTypeId);
  const intervalFor = (
    dateValue: string,
    shift: (typeof shift_types)[number],
  ) => {
    const day = Date.parse(`${dateValue}T00:00:00Z`) / 60000;
    const start = shift.start_time.split(":").map(Number);
    const end = shift.end_time.split(":").map(Number);
    const startMinute = day + start[0] * 60 + start[1];
    let endMinute = day + end[0] * 60 + end[1];
    if (shift.crosses_midnight || endMinute <= startMinute) endMinute += 1440;
    return { start: startMinute, end: endMinute };
  };
  const findConflict = (
    records: { employee: string; shift_type: string; schedule_date: string }[],
  ) => {
    if (!employeeId || !selectedShift) return null;
    const candidate = intervalFor(scheduleDate, selectedShift);
    return (
      records.find((record) => {
        if (record.employee !== employeeId) return false;
        const existingShift = shift_types.find(
          (shift) => shift.id === record.shift_type,
        );
        if (!existingShift) return false;
        const existing = intervalFor(record.schedule_date, existingShift);
        return candidate.start < existing.end && existing.start < candidate.end;
      }) ?? null
    );
  };
  const visibleConflict = findConflict(assignments);
  return (
    <div className="assign-layout sched-pane">
      <section className="card assignment-card">
        <PanelTitle
          title="Assign Employee to Shift"
          subtitle="Select an employee, date, and shift to create schedule assignment."
          icon="dashboard/user-round-check.svg"
        />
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
          <label className="sched-field">
            <span>Date*</span>
            <input
              value={formattedDate}
              readOnly
              aria-label="Selected schedule date"
            />
          </label>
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
                const s = shift_types.find((x) => x.id === shiftTypeId);
                return s
                  ? `${s.unpaid_break_minutes + s.paid_break_minutes} minutes`
                  : "—";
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
                toast.error("Select an employee and shift first.");
                return;
              }
              const previousDate = new Date(
                selectedDate.getFullYear(),
                selectedDate.getMonth(),
                selectedDate.getDate() - 1,
              );
              const nextDate = new Date(
                selectedDate.getFullYear(),
                selectedDate.getMonth(),
                selectedDate.getDate() + 1,
              );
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
                  );
              if (conflictLookupError) {
                toast.error(
                  `Could not check schedule conflicts: ${conflictLookupError.message}`,
                );
                return;
              }
              const conflict = findConflict(nearbyAssignments ?? []);
              if (conflict) {
                const conflictingShift = shift_types.find(
                  (shift) => shift.id === conflict.shift_type,
                );
                toast.error(
                  `Schedule conflict: ${conflictingShift?.name ?? "Existing shift"} on ${new Date(`${conflict.schedule_date}T00:00:00`).toLocaleDateString()} overlaps this shift.`,
                );
                await refresh();
                return;
              }
              const { error } = await supabase
                .from("shift_assignments")
                .insert({
                  employee: employeeId,
                  shift_type: shiftTypeId,
                  schedule_date: scheduleDate,
                });
              if (error)
                toast.error(`Could not assign shift: ${error.message}`);
              else {
                await refresh();
                toast.success("Shift assigned.");
              }
            }}
            disabled={!employeeId || !shiftTypeId}
            type="button"
          >
            ＋ Add To Schedule List
          </button>
        </div>
        <div className="calendar-box">
          <h3>
            <Icon file="sidebar/calendar-days.svg" /> Select Date
          </h3>
          <div className="assign-calendar">
            <div className="assign-calendar-header">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setVisibleMonth(new Date(year, month - 1, 1))}
              >
                ‹
              </button>
              <strong aria-live="polite">
                {visibleMonth.toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </strong>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setVisibleMonth(new Date(year, month + 1, 1))}
              >
                ›
              </button>
            </div>
            <div
              className="assign-calendar-grid"
              role="group"
              aria-label="Select a date"
            >
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <span className="assign-calendar-weekday" key={day}>
                  {day}
                </span>
              ))}
              {calendarDates.map((date) => {
                const selected =
                  date.getFullYear() === selectedDate.getFullYear() &&
                  date.getMonth() === selectedDate.getMonth() &&
                  date.getDate() === selectedDate.getDate();
                return (
                  <button
                    type="button"
                    key={`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`}
                    className={`${date.getMonth() !== month ? "outside " : ""}${selected ? "selected" : ""}`}
                    aria-label={date.toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedDate(date);
                      setVisibleMonth(
                        new Date(date.getFullYear(), date.getMonth(), 1),
                      );
                    }}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="shift-legend">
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
          </div>
        </div>
      </section>
      <aside className="assign-side">
        <section
          className={`card conflict${visibleConflict ? " has-conflict" : ""}`}
        >
          <h3>
            <Icon file="sidebar/shield-user.svg" /> Schedule Conflict Check
          </h3>
          <div
            className={`success-banner${visibleConflict ? " conflict-banner" : ""}`}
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
        <section className="card schedule-list">
          <h3>
            <Icon file="sidebar/calendar-days.svg" /> Assigned Schedule List{" "}
            <b>{assignments.length}</b>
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
              assignments.map((item, index) => {
                const employee = employees.find((e) => e.id === item.employee);
                const shift = shift_types.find((s) => s.id === item.shift_type);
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
                    <span className="shift-pill">
                      <strong>{shift?.name ?? "Unknown shift"}</strong>
                      <small>
                        {shift ? `${shift.start_time} – ${shift.end_time}` : ""}
                      </small>
                    </span>
                    <button
                      aria-label={`Remove ${item.id}`}
                      onClick={(event) => {
                        removeTriggerRef.current = event.currentTarget;
                        setAssignmentToRemove(item.id);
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
                );
              })
            )}
          </div>
          <dialog
            className="shift-delete-dialog"
            ref={removeDialogRef}
            aria-labelledby="assignment-remove-title"
            aria-describedby="assignment-remove-description"
            onClose={() => {
              setAssignmentToRemove(null);
              removeTriggerRef.current?.focus();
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
                      .eq("id", assignmentToRemove);
                    if (error) toast.error(error.message);
                    else await refresh();
                  }
                  removeDialogRef.current?.close();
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
              setClearListRequested(false);
              clearTriggerRef.current?.focus();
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
                onClick={() => clearDialogRef.current?.close()}
              >
                Close
              </button>
            </div>
          </dialog>
          <div className="list-actions">
            <button
              ref={clearTriggerRef}
              onClick={() => setClearListRequested(true)}
              disabled={assignments.length === 0}
              type="button"
            >
              Clear List
            </button>
            <button className="primary" type="button">
              ✓ &nbsp; Assign Schedule
            </button>
          </div>
        </section>
      </aside>
    </div>
  );
}

function ScheduleFilters({ history = false }: { history?: boolean }) {
  return (
    <div className="data-filters">
      <ScheduleSelect label={history ? "Date Range" : "Status"}>
        {history ? "Apr 01, 2025 – Apr 30, 2025" : "All Status"}
      </ScheduleSelect>
      <ScheduleSelect label="Office">All Office</ScheduleSelect>
      {history && (
        <ScheduleSelect label="Employee">All Employee</ScheduleSelect>
      )}
      {!history && (
        <ScheduleSelect label="Date Range">
          Apr 21, 2025 – Apr 27, 2025
        </ScheduleSelect>
      )}
      <ScheduleSelect label={history ? "Change Type" : "Request Type"}>
        All Types
      </ScheduleSelect>
    </div>
  );
}

function DetailLabel({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="detail-item">
      <strong>{label}</strong>
      <span>{children}</span>
    </div>
  );
}

function PersonLine({ name, id }: { name: string; id: string }) {
  return (
    <span className="person-line">
      <Icon file="f397c.svg" />
      <span>
        {name}
        <small>{id}</small>
      </span>
    </span>
  );
}

function TablePagination({ label, pages }: { label: string; pages: number }) {
  return (
    <div className="pagination">
      <span>{label}</span>
      <div>
        <button type="button">‹</button>
        {Array.from({ length: pages }, (_, i) => (
          <button className={i === 0 ? "current" : ""} key={i} type="button">
            {i + 1}
          </button>
        ))}
        <button type="button">›</button>
      </div>
    </div>
  );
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
  const { employees } = useEmployees();
  const [selectedSlice, setSelectedSlice] = useState<string | null>(null);
  const [hoveredSlice, setHoveredSlice] = useState<string | null>(null);
  const [selectedDepartmentBar, setSelectedDepartmentBar] = useState<
    string | null
  >(null);
  const [hoveredDepartmentBar, setHoveredDepartmentBar] = useState<
    string | null
  >(null);
  const activeDepartmentBar = hoveredDepartmentBar ?? selectedDepartmentBar;
  const slices = [
    { label: "Morning", count: 40, color: "#20ad72", offset: 0 },
    { label: "Afternoon", count: 30, color: "#609cf6", offset: 40 },
    { label: "Night", count: 20, color: "#9661ed", offset: 70 },
    { label: "Rest Day", count: 10, color: "#c3cbd0", offset: 90 },
  ];
  const activeSlice = hoveredSlice ?? selectedSlice;
  const toggleSlice = (label: string) =>
    setSelectedSlice((current) => (current === label ? null : label));
  const [department, setDepartment] = useState("");
  const [shift, setShift] = useState("");
  const [search, setSearch] = useState("");
  const departments = [
    ...new Set([
      ...employees.map((employee) => employee.office_name),
      "Sample Department A",
      "Sample Department B",
    ]),
  ].sort();
  const previewRows = Array.from({ length: 8 }, (_, index) => ({
    employee: `Sample Employee ${index + 1}`,
    department: `Sample Department ${index % 2 === 0 ? "A" : "B"}`,
    shift: ["Morning Shift", "Afternoon Shift", "Night Shift"][index % 3],
    date: `Sample Day ${Math.floor(index / 3) + 1}`,
  })).filter(
    (row) =>
      (!department || row.department === department) &&
      (!shift || row.shift === shift) &&
      row.employee.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const now = new Date();
  const localDate = (value: Date) =>
    `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
  const [start, setStart] = useState(() =>
    localDate(new Date(now.getFullYear(), now.getMonth(), 1)),
  );
  const [end, setEnd] = useState(() => localDate(now));
  const [rangeOpen, setRangeOpen] = useState(false);
  const [generatedRange, setGeneratedRange] = useState<{
    start: string;
    end: string;
  } | null>(null);
  const formatRangeDate = (value: string) => {
    if (!value) return "Select date";
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };
  return (
    <div className="report-page">
      <section className="card report-header">
        <PanelTitle
          title="Schedule Reports"
          subtitle="View reports on employee schedules, staffing, and shift distribution."
        />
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
              setGeneratedRange({ start, end });
              setRangeOpen(false);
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
        Charts and table show sample data for preview only. Schedule records are
        not yet connected.
      </div>
      <StatCards
        interactive
        stats={[
          ["Employees Scheduled", "—", "sidebar/users-round.svg", ""],
          ["Departments Scheduled", "—", "sidebar/users-round.svg", ""],
          ["Scheduled Hours", "—", "schedule-management/clock.svg", ""],
          ["Average Staff per Day", "—", "sidebar/calendar-days.svg", ""],
        ]}
      />
      <div className="report-charts">
        <section className="card report-chart">
          <h2>
            Shift Distribution <small>Sample preview</small>
          </h2>
          <div className="report-chart-empty">
            <div className="report-donut-interactive">
              <svg viewBox="0 0 120 120" aria-label="Sample shift distribution">
                {slices.map(({ label, count, color, offset }) => (
                  <circle
                    key={label}
                    className={`report-donut-segment${activeSlice === label ? " is-active" : ""}${activeSlice && activeSlice !== label ? " is-muted" : ""}`}
                    cx="60"
                    cy="60"
                    r="45"
                    fill="none"
                    stroke={color}
                    strokeWidth="20"
                    pathLength="100"
                    strokeDasharray={`${count} ${100 - count}`}
                    strokeDashoffset={-offset}
                    transform="rotate(-90 60 60)"
                    role="button"
                    tabIndex={0}
                    aria-label={`${label}: ${count} sample shifts`}
                    aria-pressed={selectedSlice === label}
                    onPointerEnter={() => setHoveredSlice(label)}
                    onPointerLeave={() => setHoveredSlice(null)}
                    onFocus={() => setHoveredSlice(label)}
                    onBlur={() => setHoveredSlice(null)}
                    onClick={() => toggleSlice(label)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        toggleSlice(label);
                      }
                    }}
                  />
                ))}
              </svg>
              <span className="report-donut-center">
                <strong>
                  {activeSlice
                    ? slices.find((item) => item.label === activeSlice)?.count
                    : 100}
                </strong>
                <small>{activeSlice ?? "Sample shifts"}</small>
              </span>
            </div>
            <div className="report-legend">
              {slices.map(({ label, count, color }) => (
                <button
                  type="button"
                  key={label}
                  className={`report-legend-button${activeSlice === label ? " is-active" : ""}`}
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
            Staff per Department <small>Sample preview</small>
          </h2>
          <div className="report-chart-empty report-bars report-bars-sample">
            {[
              ["Medical", 30],
              ["Admin", 24],
              ["Clinical", 18],
              ["Support", 14],
              ["HR", 10],
            ].map(([label, value], index) => {
              const name = String(label);
              return (
                <button
                  type="button"
                  className={`report-bar-column${activeDepartmentBar === name ? " is-active" : ""}${activeDepartmentBar && activeDepartmentBar !== name ? " is-muted" : ""}`}
                  key={name}
                  aria-label={`${name}: ${value} sample staff`}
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
                      height: `${Number(value) * 3}px`,
                      background: [
                        "#53c990",
                        "#92d9b7",
                        "#609cf6",
                        "#9661ed",
                        "#bba3ee",
                      ][index],
                    }}
                  />
                  <span className="report-bar-label">{label}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
      <section className="card report-detail">
        <div className="report-detail-header">
          <PanelTitle
            title="Detailed Schedule Report"
            subtitle="Sample preview — not actual schedule records."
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
              {initialShifts.map((item) => (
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
              disabled
              title="Available when schedule records are connected"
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
              disabled
              title="Available when schedule records are connected"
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
              {previewRows.length ? (
                previewRows.map((row, index) => (
                  <tr key={row.employee}>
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
                    <td>8 hrs</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="report-empty">
                    No sample rows match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function SchedulePage() {
  const [tab, setTab] = useState<ScheduleTab>("calendar");
  return (
    <div className="page-wrap schedule-management-page">
      <div className="page-heading compact">
        <div>
          <h1>Schedule Management</h1>
          <p>View duty schedules and manage shift assignments.</p>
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
      {tab === "calendar" && <ScheduleCalendar />}
      {tab === "shifts" && <ShiftTypes />}
      {tab === "assign" && <AssignShifts />}
      {/* {tab === "history" && <ScheduleHistory />} */}
      {tab === "report" && <ScheduleReport />}
    </div>
  );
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
  initialSelected?: string | null;
}) {
  const { profiles } = useProfiles();
  const [selected, setSelected] = useState<string | null>(initialSelected);
  const [search, setSearch] = useState("");
  const profile = profiles.find((item) => item.id === selected);

  return (
    <div className="page-wrap admin-page">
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
  );
}

function SettingsPage({
  isAdmin,
  onNavigate,
}: {
  isAdmin: boolean;
  onNavigate: (page: Page) => void;
}) {
  const { profiles } = useProfiles();
  const [email, setEmail] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  useEffect(() => {
    supabase.auth
      .getUser()
      .then(({ data }) => setEmail(data.user?.email ?? ""));
  }, []);

  const me = profiles.find((profile) => profile.email === email);
  const role = me?.role ?? (isAdmin ? "admin" : "staff");

  const accountRows = [
    ["Employee No.", me?.agency_employee_no ?? "-"],
    ["Name", me?.full_name ?? "HR Staff"],
    ["Office", me?.office ?? "-"],
    ["Role", formatStatusLabel(role)],
    ["Status", formatStatusLabel(me?.status ?? "Active")],
  ];

  //for backend:
  //the admin table shows the email from the
  // profiles table, needed backend change like a trigger that syncs it

  const changeEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = newEmail.trim().toLowerCase();
    if (value === email.toLowerCase()) {
      toast.error("That is already your current email address.");
      return;
    }
    setSavingEmail(true);
    const { error } = await supabase.auth.updateUser(
      { email: value },
      { emailRedirectTo: window.location.origin },
    );
    setSavingEmail(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setNewEmail("");
    toast.success(
      `Confirmation link sent to ${value}. Check your inbox to finish the change.`,
    );
  };

  return (
    <div className="page-wrap settings-page">
      <div className="page-heading compact">
        <div>
          <h1>Settings</h1>
          <p>Your account details and portal access.</p>
        </div>
      </div>

      <div className="settings-grid">
        <section className="card settings-card">
          <h2>
            <Icon file="settings/user-round.svg" /> My Account
          </h2>
          {accountRows.map(([label, value]) => (
            <div className="settings-row" key={label}>
              <span>{label}</span>
              <span>{value}</span>
            </div>
          ))}
          <button className="settings-btn primary" type="button" onClick={() => onNavigate("password")}>
            Change Password
          </button>
        </section>

        <section className="card settings-card">
          <h2>
            <Icon file="settings/mail.svg" /> Default Email Address
          </h2>
          <p className="settings-lead">
            The email address you use to log in and receive account messages.
          </p>
          <div className="settings-row">
            <span>Current email</span>
            <span>{email || "-"}</span>
          </div>
          <form className="settings-form" onSubmit={changeEmail}>
            <label>
              <span>New email address</span>
              <input
                type="email"
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
                placeholder="e.g. juan.delacruz@ttrc.doh.gov.ph"
                required
              />
            </label>
            <div className="settings-actions">
              <button
                className="settings-btn primary"
                disabled={savingEmail || !newEmail.trim()}
                type="submit"
              >
                {savingEmail ? "Sending..." : "Change Email"}
              </button>
            </div>
          </form>
        </section>

        {isAdmin && (
          <section className="card settings-card">
            <h2>
              <Icon file="settings/shield-user.svg" /> Administration
            </h2>
            <p className="settings-lead">
              Manage user profiles and access roles.
            </p>
            <button className="settings-btn primary" type="button" onClick={() => onNavigate("admin")}>
              Manage Users
            </button>
          </section>
        )}
      </div>
    </div>
  );
}

function ChangePasswordPage({ onBack }: { onBack: () => void }) {
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const type = show ? "text" : "password";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const current = String(form.get("current_password"));
    const next = String(form.get("new_password"));
    const confirm = String(form.get("confirm_password"));

    setError(null);
    if (next.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (next !== confirm) {
      setError("New passwords do not match.");
      return;
    }
    if (next === current) {
      setError("New password must be different from the current password.");
      return;
    }

    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) {
      setLoading(false);
      setError("Could not verify your account. Please log in again.");
      return;
    }

    // supabase doesnt check the current password on update, pls verify
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: current,
    });
    if (verifyError) {
      setLoading(false);
      setError("Current password is incorrect.");
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: next,
    });
    setLoading(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }

    formEl.reset();
    toast.success("Password updated successfully.");
  }

  return (
    <div className="page-wrap settings-page change-password-page">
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
          <button className="settings-btn" type="button" onClick={onBack}>
            Back to Settings
          </button>
          <button className="settings-btn primary" disabled={loading} type="submit">
            {loading ? "Updating..." : "Update Password"}
          </button>
        </div>
      </form>
    </div>
  );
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

export default function App() {
  const [detailEmployee, setDetailEmployee] = useState<string | null>(null);
  const [page, setPage] = useState<Page>("dashboard");
  const isAdmin = useIsAdmin();
  const navigate = (next: Page) => {
    setPage(next);
    if (next !== "employees") setDetailEmployee(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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
                    />
                    <main>
                      {page === "dashboard" && <DashboardOverview isAdmin={isAdmin} onNavigate={navigate} summary={<StatCards interactive />} />}
                      {page === "employees" && (
                        <RecordsTabPage
                          key={detailEmployee ?? "employees"}
                          initialSelected={detailEmployee}
                        />
                      )}
                      {page === "schedule" && <SchedulePage />}
                      {page === "history" && (
                        <HistoryPage
                          onView={(id) => {
                            setDetailEmployee(id);
                            navigate("employees");
                          }}
                        />
                      )}
                      {page === "documents" && <DocumentsPage />}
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
  );
}
