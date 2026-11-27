import { supabase } from "@/lib/supabaseClient";
import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useEnums } from "../backend/EnumsContext";
import { tableFeatures, useTable, type ColumnDef } from "@tanstack/react-table";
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

type Page =
  | "dashboard"
  | "employees"
  | "add"
  | "documents"
  | "schedule"
  | "history"
  | "settings"
  | "admin";

type ScheduleTab =
  // "calendar" | "shifts" | "assign" | "requests" | "history" | "report"; Deprecated requests tab
  "calendar" | "shifts" | "assign" | "history" | "report";

type RecordsTab = "employees" | "offices" | "positions";

type Tone = "mint" | "blue" | "purple" | "yellow" | "red" | "gray";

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
  { page: "dashboard", label: "Dashboard", icon: "90600.svg" },
  { page: "employees", label: "Records Management", icon: "ac5b0.svg" },
  { page: "add", label: "Add Employee/Record", icon: "9393c.svg" },
  { page: "documents", label: "Document Management", icon: "b71bc.svg" },
  { page: "schedule", label: "Schedule Management", icon: "36919.svg" },
  { page: "history", label: "Activity History", icon: "b616e.svg" },
  { page: "settings", label: "Settings", icon: "6793b.svg" },
  { page: "admin", label: "Admin", icon: "11617.svg" },
];

const recordStats: Stat[] = [
  ["Total Employees", "123", "a377b.svg", ""],
  ["Active Employees", "123", "e1b4f.svg", ""],
  ["Documents", "123", "aae3a.svg", ""],
  ["Pending Updates", "9", "86ec4.svg", "warning"],
  ["Employees on Leave", "9", "a377b.svg", ""],
  ["Missing Documents", "9", "aae3a.svg", ""],
];

const scheduleStats: Stat[] = [
  ["Total Employees", "123", "a377b.svg", ""],
  ["Scheduled This Week", "123", "36919.svg", ""],
  ["Unfilled Shifts", "123", "aae3a.svg", "warning"],
  ["Employees on Leave", "9", "86ec4.svg", "warning"],
];

// const requestStats: Stat[] = [
//   ["Total Request", "12", "ca0c3.svg", ""],
//   ["Pending", "3", "685ad.svg", "warning"],
//   ["Approved", "7", "89120.svg", "success"],
//   ["Rejected", "2", "81cff.svg", "danger"],
// ];

const historyStats: Stat[] = [
  ["Total Changes", "42", "ca0c3.svg", ""],
  ["Changed Employees", "28", "11617.svg", ""],
  ["Changed This Month", "12", "69e78.svg", ""],
  ["Latest Change", "Apr. 27, 2025", "eaa05.svg", ""],
];

const scheduleTabs: { id: ScheduleTab; label: string; icon: string }[] = [
  { id: "calendar", label: "Schedule Calendar", icon: "69e78.svg" },
  { id: "shifts", label: "Shift Types", icon: "eaa05.svg" },
  { id: "assign", label: "Assign Shifts", icon: "11617.svg" },
  { id: "history", label: "Schedule History", icon: "96d16.svg" },
  { id: "report", label: "Schedule Report", icon: "b0040.svg" },
];

const recordsTabs: { id: RecordsTab; label: string; icon: string }[] = [
  { id: "employees", label: "Employees", icon: "11617.svg" },
  { id: "offices", label: "Offices", icon: "team-svgrepo-com.svg" },
  { id: "positions", label: "Positions", icon: "ac5b0.svg" },
];

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const dayShifts: [string, Tone][] = [
  ["Morning", "mint"],
  ["Afternoon", "blue"],
  ["Night", "purple"],
  ["Rest Day", "yellow"],
  ["Leave", "red"],
];

const tones: Tone[] = ["mint", "blue", "purple", "yellow", "red", "gray"];

const breakOptions = ["No break", "30 minutes", "1 hour"];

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
          <p className="topbar-label">
            Treatment and Rehabilitation Center - Tagaytay City
          </p>
        </div>
      </div>

      <header className="header">
        <div className="header-content">
          <div className="agency-info">
            <img
              className="agency-logo"
              src={`${A}/018a4.png`}
              alt="Treatment and Rehabilitation Center Tagaytay seal"
            />

            <div className="agency-text">
              <p className="agency-label">Republic of the Philippines</p>
              <p className="agency-name">Treatment and Rehabilitation Center</p>
              <p className="agency-subtitle">Department of Health</p>
            </div>
          </div>

          <div className="header-info">
            <span className="header-badge">HR Portal</span>
            <p className="muted-text">Secure Administrator Workspace</p>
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
      <label className="side-search">
        <input placeholder="Search employee..." />
        <Icon file="69229.svg" />
      </label>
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
        <Icon file="31aea.svg" /> Log Out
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
                <p className="footer-title">
                  Treatment and Rehabilitation Center
                </p>
                <p className="footer-subtitle">
                  Department of Health - Tagaytay City
                </p>
              </div>
            </div>

            <p className="footer-description">
              {request
                ? "The Treatment and Rehabilitation Center is a specialized facility of the Department of Health, serving patients and staff in Tagaytay City and surrounding areas."
                : "The Treatment and Rehabilitation Center provides specialized care and support services in Tagaytay City. This portal is for authorized Human Resource staff only."}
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
              © 2025 Department of Health — Treatment and Rehabilitation Center
              - Tagaytay City. All administrative actions are logged and subject
              to audit.
            </p>
            <p className="font-semi">
              Kaysuyo, Alfonso, Philippines, 4123 • 0917 126 4687 •
              tagaytay@ttrc.doh.gov.ph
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

function StatCards({ stats = recordStats }: { stats?: Stat[] }) {
  return (
    <div className="stats">
      {stats.map(([label, value, icon, kind]) => (
        <div className="stat-card" key={label}>
          <span className={`stat-icon ${kind}`}>
            <Icon file={icon} />
          </span>
          <div>
            <small>{label}</small>
            <strong className={kind}>{value}</strong>
          </div>
        </div>
      ))}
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
  ];
  const table = useTable({
    key: "admin-table",
    features,
    columns,
    data: filtered,
  });

  return (
    <section className="card data-card sched-pane admin-card">
      <div className="data-title-row">
        <PanelTitle
          title="User Profiles"
          subtitle="View and manage portal accounts and their access."
        />
        <label className="table-search">
          <Icon file="bfdda.svg" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search profiles..."
          />
        </label>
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
  { id: "1", code: "OD", name: "Office of the Director", parent_office_code: null, parent_office_name: null, head_employee: "Dr. A. Reyes", address: "TRC Main", created_at: "2025-01-01", updated_at: "2025-05-01", is_active: true },
  { id: "2", code: "ADM", name: "Administrative Division", parent_office_code: "OD", parent_office_name: "Office of the Director", head_employee: "M. Santos", address: "TRC Main", created_at: "2025-01-02", updated_at: "2025-05-02", is_active: true },
  { id: "3", code: "HR", name: "Human Resources Section", parent_office_code: "ADM", parent_office_name: "Administrative Division", head_employee: "L. Fernandez", address: "TRC Main", created_at: "2025-01-03", updated_at: "2025-05-03", is_active: true },
  { id: "4", code: "REC", name: "Records Section", parent_office_code: "ADM", parent_office_name: "Administrative Division", head_employee: "J. Dela Cruz", address: "TRC Main", created_at: "2025-01-04", updated_at: "2025-05-04", is_active: true },
  { id: "5", code: "MED", name: "Medical Services Division", parent_office_code: "OD", parent_office_name: "Office of the Director", head_employee: "Dr. R. Villanueva", address: "TRC Clinic", created_at: "2025-01-05", updated_at: "2025-05-05", is_active: true },
  { id: "6", code: "NUR", name: "Nursing Section", parent_office_code: "MED", parent_office_name: "Medical Services Division", head_employee: "A. Ramos", address: "TRC Clinic", created_at: "2025-01-06", updated_at: "2025-05-06", is_active: true },
  { id: "7", code: "PHA", name: "Pharmacy Section", parent_office_code: "MED", parent_office_name: "Medical Services Division", head_employee: "C. Villanueva", address: "TRC Clinic", created_at: "2025-01-07", updated_at: "2025-05-07", is_active: false },
  { id: "8", code: "FIN", name: "Finance Division", parent_office_code: "OD", parent_office_name: "Office of the Director", head_employee: "R. Tamorio", address: "TRC Main", created_at: "2025-01-08", updated_at: "2025-05-08", is_active: true },
  { id: "9", code: "FAC", name: "Facilities & Maintenance", parent_office_code: "OD", parent_office_name: "Office of the Director", head_employee: "P. Reyes", address: "TRC Main", created_at: "2025-01-09", updated_at: "2025-05-09", is_active: true },
];

function buildOfficeTree(offices: Office[]): OfficeNode[] {
  const nodes = new Map<string, OfficeNode>();
  const kids = new Map<string, OfficeNode[]>();

  offices.forEach((o) => nodes.set(String(o.code), { ...o, children: [] }));
  offices.forEach((o) => {
    const code = String(o.code);
    const parent = o.parent_office_code ? String(o.parent_office_code) : "";
    const key = !parent || parent === code || !nodes.has(parent) ? "__root__" : parent;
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
      childrenRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    wasOpen.current = manualOpen;
  }, [manualOpen]);

  return (
    <div className="office-node">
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
        <label>
          <Icon file="69229.svg" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or code..."
          />
        </label>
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
          <button type="button" className="office-expand-all office-add-btn" onClick={onAdd}>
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
  const formId = "office-edit-form";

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
    ["656b4.svg", "Parent Office", office.parent_office_name ?? "-"],
    ["40bd9.svg", "Head", office.head_employee ?? "-"],
    ["40bd9.svg", "Address", office.address ?? "-"],
    ["8f4bb.svg", "Created at", office.created_at],
    ["8bd69.svg", "Last updated at", office.updated_at],
    ["5c01a.svg", "Status", office.is_active ? "Active" : "Inactive"],
  ];
  const docs = [
    ["Resume.pdf", "Apr 12, 2025"],
    ["Contract.pdf", "Apr 10, 2025"],
    ["Certificate.pdf", "Mar 28, 2025"],
  ];

    const subOffices = officeList.filter(
    (item) => String(item.parent_office_code ?? "") === String(office.code),
  );

  async function remove() {
    if (subOffices.length > 0) {
      setError(
        `Can't delete ${office.name}: it has ${subOffices.length} sub-office(s). Delete or move them first.`,
      );
      return;
    }
    if (!window.confirm(`Delete ${office.name}? This cannot be undone.`)) return;

    setError(null);
    setDeleting(true);
    const { data, error: deleteError } = await supabase
      .from("offices")
      .delete()
      .eq("id", office.id)
      .select("id");
    setDeleting(false);

    if (deleteError) {
      console.error(deleteError.code, deleteError.message);
      setError(deleteError.message);
      return;
    }
    if (!data?.length) {
      setError(
        "Nothing was deleted. You may not have permission, or the record no longer exists.",
      );
      return;
    }
    await refresh();
    onBack();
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
      setError(updateError.message);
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
    <aside className="detail-card card">
      <form id={formId} hidden onSubmit={save} />
      <div className="detail-person">
        <div>
          <small>{office.code}</small>
          <strong>
            {office.name} <em>{office.is_active ? "Active" : "Inactive"}</em>
          </strong>
          <span>Last updated at · {office.updated_at}</span>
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
              <button className="back-button" onClick={() => setEditing(true)} type="button">
                Edit
              </button>
              <button
                className="back-button danger"
                disabled={deleting}
                onClick={remove}
                type="button"
              >
                {deleting ? "Deleting..." : "Delete"}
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
              <select
                aria-label="Parent office"
                defaultValue={
                  office.parent_office_code
                    ? String(office.parent_office_code)
                    : ""
                }
                form={formId}
                name="parent_office_code"
              >
                <option value="">None (top-level office)</option>
                {parentOptions.map((item) => (
                  <option key={item.id} value={String(item.code)}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Icon file="40bd9.svg" />
              <b>Head</b>
              <input
                aria-label="Office head"
                defaultValue={office.head_employee ?? ""}
                form={formId}
                name="head_employee"
                placeholder="Enter office head"
              />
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
              <select
                aria-label="Status"
                defaultValue={office.is_active ? "true" : "false"}
                form={formId}
                name="is_active"
              >
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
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
      <div className="linked-title">
        Attached Documents <b>3</b>
      </div>
      <div className="documents">
        {docs.map(([name, date]) => (
          <div key={name}>
            <span className="doc-icon">
              <Icon file="e1322.svg" />
            </span>
            <span>
              <strong>{name}</strong>
              <small>Uploaded on {date}</small>
            </span>
            <button>
              <Icon file="ed1dd.svg" /> View
            </button>
            <button>
              <Icon file="d40ea.svg" /> Remove
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
}

function AddOffice({ onClose }: { onClose: () => void }) {
  const { offices, refresh } = useOffices();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const live = offices ?? [];
  const officeList = live.length ? live : MOCK_OFFICES;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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

    await refresh();
    onClose();
  }

  return (
    <form className="employee-form card office-add-form" onSubmit={submit}>
      <FormSection title="Add Office" icon="team-svgrepo-com.svg">
        <Field
          name="code"
          label="Office Code*"
          placeholder="e.g. HR"
        />
        <label>
          <span>Parent Office</span>
          <select name="parent_office_code" defaultValue="">
            <option value="">None (top-level office)</option>
            {officeList.map((item) => (
              <option key={item.id} value={String(item.code)}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Status*</span>
          <select name="is_active" defaultValue="true" required>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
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
  );
}

function EmployeeList({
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
  const { employees, loading, error } = useEmployees();
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return employees;
    return employees.filter((employee) =>
      `${employee.agency_employee_no} ${employee.name} ${employee.office_name}`
        .toLowerCase()
        .includes(query),
    );
  }, [search, employees]);

  return (
    <section className="employee-list card">
      <div className="list-filters">
        <label>
          <Icon file="69229.svg" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, ID, or office..."
          />
        </label>
        <select aria-label="Office">
          <option>All Offices</option>
          <option>Medical Services</option>
          <option>Administrative</option>
        </select>
      </div>
      <div className="employee-rows">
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
          >
            <span className="avatar">
              <Icon file="35a49.svg" />
            </span>
            <span className="employee-copy">
              <small>{employee.agency_employee_no}</small>
              <strong>{employee.name}</strong>
              <span>
                {employee.office_name} · {employee.position}
              </span>
            </span>
            <span className="status">{employee.status}</span>
            <b className="chevron">›</b>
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
  const { refresh } = useEmployees();
  const { offices } = useOffices();
  const enums = useEnums();
  const { positions } = usePositions();
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formId = "employee-edit-form";

  const live = offices ?? [];
  const officeList = live.length ? live : MOCK_OFFICES;
  const currentOfficeCode = String(
    officeList.find((item) => item.name === employee.office_name)?.code ?? "",
  );
  
  const [selOffice, setSelOffice] = useState(currentOfficeCode);
  const selOfficeId = officeList.find(
    (item) => String(item.code) === selOffice,
  )?.id;
  const positionOptions = positions.filter(
    (p) =>
      p.office_id === selOfficeId &&
      (p.is_active || p.id === employee.position_id),
  );

  const statusOptions = Array.from(
    new Set([employee.status, ...(enums.employee_status_type ?? [])]),
  );

  const info = [
    ["656b4.svg", "Contact No.", employee.mobile ?? "-"],
    ["40bd9.svg", "Email", employee.email ?? "-"],
    ["8f4bb.svg", "Office", employee.office_name],
    ["8bd69.svg", "Position", employee.position],
    ["5c01a.svg", "Status", employee.status],
  ];
  const docs = [
    ["Resume.pdf", "Apr 12, 2025"],
    ["Contract.pdf", "Apr 10, 2025"],
    ["Certificate.pdf", "Mar 28, 2025"],
  ];

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const officeCode = text(form.get("office_code"));

    setError(null);
    setSaving(true);

    // for backend
    // check these column names
    const { data, error: updateError } = await supabase
      .from("employees")
      .update({
        mobile: text(form.get("mobile")),
        email: text(form.get("email")),
        position_id: text(form.get("position_id")),
        employee_status: text(form.get("employee_status")),
        ...(officeCode ? { office_code: officeCode } : {}),
      })
      .eq("id", employee.id)
      .select("id");

    setSaving(false);

    if (updateError) {
      console.error(updateError.code, updateError.message);
      setError(updateError.message);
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

  async function remove() {
    if (
      !window.confirm(
        `Delete ${employee.name} (${employee.agency_employee_no})? This cannot be undone.`,
      )
    )
      return;

    setError(null);
    setDeleting(true);
    const { data, error: deleteError } = await supabase
      .from("employees")
      .delete()
      .eq("id", employee.id)
      .select("id");
    setDeleting(false);

    if (deleteError) {
      console.error(deleteError.code, deleteError.message);
      setError(deleteError.message);
      return;
    }
    if (!data?.length) {
      setError(
        "Nothing was deleted. You may not have permission, or the record no longer exists.",
      );
      return;
    }
    await refresh();
    onBack();
  }

  return (
    <aside className="detail-card card">
      <form id={formId} hidden onSubmit={save} />
      <div className="detail-person">
        <span className="avatar large">
          <Icon file="0df35.svg" />
        </span>
        <div>
          <small>{employee.agency_employee_no}</small>
          <strong>
            {employee.name} <em>Active</em>
          </strong>
          <span>
            {employee.position} · {employee.office_name}
          </span>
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
              <button className="back-button" onClick={() => {
                  setSelOffice(currentOfficeCode);
                  setEditing(true);
                }}
              type="button">
                Edit
              </button>
              <button className="back-button danger" disabled={deleting} onClick={remove} type="button">
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </>
          )}
        </div>
      </div>
      <div className="detail-info">
        {editing ? (
          <>
            <div>
              <Icon file="656b4.svg" />
              <b>Contact No.</b>
              <input
                aria-label="Contact No."
                defaultValue={employee.mobile ?? ""}
                form={formId}
                name="mobile"
                placeholder="Enter contact number"
                type="tel"
              />
            </div>
            <div>
              <Icon file="40bd9.svg" />
              <b>Email</b>
              <input
                aria-label="Email"
                defaultValue={employee.email ?? ""}
                form={formId}
                name="email"
                placeholder="Enter email address"
                type="email"
              />
            </div>
            <div>
              <Icon file="8f4bb.svg" />
              <b>Office</b>
              <select
                aria-label="Office"
                value={selOffice}
                onChange={(event) => setSelOffice(event.target.value)}
                form={formId}
                name="office_code"
              >
                <option value="">Select office</option>
                {officeList.map((item) => (
                  <option key={item.id} value={String(item.code)}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Icon file="8bd69.svg" />
              <b>Position</b>
              <select
                aria-label="Position"
                key={selOffice}
                defaultValue={
                  positionOptions.some((p) => p.id === employee.position_id)
                    ? (employee.position_id ?? "")
                    : ""
                }
                disabled={!selOffice}
                form={formId}
                name="position_id"
              >
                <option value="">
                  {selOffice ? "Select position" : "Select an office first"}
                </option>
                {positionOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                    {p.is_active ? "" : " (inactive)"}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Icon file="5c01a.svg" />
              <b>Status</b>
              <select
                aria-label="Status"
                defaultValue={employee.status}
                form={formId}
                name="employee_status"
              >
                {statusOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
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
      <div className="linked-title">
        Attached Documents <b>3</b>
      </div>
      <div className="documents">
        {docs.map(([name, date]) => (
          <div key={name}>
            <span className="doc-icon">
              <Icon file="e1322.svg" />
            </span>
            <span>
              <strong>{name}</strong>
              <small>Uploaded on {date}</small>
            </span>
            <button>
              <Icon file="ed1dd.svg" /> View
            </button>
            <button>
              <Icon file="d40ea.svg" /> Remove
            </button>
          </div>
        ))}
      </div>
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
      <StatCards />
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
    <div className="page-wrap">
      <div className="page-heading compact">
        <div>
          <h1>Records Management</h1>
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
      {employee ? (
        <EmployeeDetails employee={employee} onBack={() => setSelected(null)} />
      ) : (
        <div className="records-grid">
          <EmployeeList
            selected={selected}
            setSelected={setSelected}
            search={search}
            setSearch={setSearch}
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
  const { refresh } = usePositions();
  const { offices } = useOffices();
  const officeList = offices ?? [];
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = text(form.get("title"));
    const grade = num(form.get("salary_grade"));

    if (!title) {
      setError("Position title is required.");
      return;
    }
    if (grade !== null && (!Number.isInteger(grade) || grade < 1 || grade > 33)) {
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
    await refresh();
    onClose();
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
          <select
            name="is_active"
            defaultValue={position?.is_active === false ? "false" : "true"}
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </label>
        <label className="wide">
          <span>Office</span>
          <select name="office_id" defaultValue={position?.office_id ?? ""}>
            <option value="">None (not tied to an office)</option>
            {officeList.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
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
      <section className="card data-card sched-pane">
        <div className="data-title-row">
          <PanelTitle
            title="Positions"
            subtitle="Create and manage positions that can be assigned to employees."
          />
          <div className="office-actions">
            <label className="table-search">
              <Icon file="bfdda.svg" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search positions..."
              />
            </label>
            <select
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
            </select>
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
}: {
  label: string;
  placeholder: string;
  name: string;
  options: string[];
  wide?: boolean;
}) {
  return (
    <label className={wide ? "wide" : ""}>
      <span>{label}</span>
      <select name={name} defaultValue="" required={label.includes("*")}>
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formE1 = event.currentTarget;
    const form = new FormData(formE1);

    setError(null);
    setSaved(false);
    setLoading(true);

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

    setLoading(false);

    if (insertError) {
      console.error(insertError.code, insertError.message);
      setError(insertError.message);
      return;
    }

    formE1.reset();
    setSaved(true);
    await refresh();
  }

  return (
    <div className="page-wrap">
      <div className="page-heading compact">
        <div>
          <h1>Add Employee/Records</h1>
        </div>
      </div>
      <div className="form-layout">
        <form className="employee-form card" onSubmit={submit}>
          <FormSection title="Basic Information" icon="a7bbf.svg">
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
            <Field
              name="name_extension"
              label="Suffix"
              placeholder="Select suffix"
            />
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
            <button type="button" onClick={onClose}>
              Close
            </button>
            <button className="primary" type="submit">
              <Icon file="229e1.svg" /> Save Employee
            </button>
          </div>
          {error && (
            <div role="alert" className="text-sm text-red-600">
              {error}
            </div>
          )}
          {saved && (
            <div className="toast" role="status">
              Employee record saved successfully.
            </div>
          )}
        </form>
        <div className="form-side">
          <section className="profile-upload card">
            <h2>
              <Icon file="51766.svg" /> Profile Image
            </h2>
            <label>
              <span className="profile-placeholder">
                <Icon file="6d2d1.svg" />
              </span>
              <input type="file" accept="image/png,image/jpeg" />
              <b>
                <Icon file="15213.svg" /> Upload Image
              </b>
            </label>
            <small>Supported formats: JPG, PNG (Max 2MB)</small>
          </section>
          <section className="required-docs card">
            <h2>
              <Icon file="1cc19.svg" /> Required Documents
            </h2>
            {docs.map((doc) => (
              <div key={doc}>
                <span className="doc-icon">
                  <Icon file="e1322.svg" />
                </span>
                <span>
                  <strong>{doc}</strong>
                  <small>PDF, DOC, DOCX (Max 5MB)</small>
                </span>
                <label>
                  <input type="file" />
                  <Icon file="048d9.svg" /> Upload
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
  return (
    <div className="placeholder-page">
      <div className="card">
        <span className="stat-icon">
          <Icon file="b71bc.svg" />
        </span>
        <h1>Document Management</h1>
        <p>Placeholder palang</p>
      </div>
    </div>
  );
}

function HistoryPage({ onView }: { onView: (id: string) => void }) {
  const { employees } = useEmployees();
  const [query, setQuery] = useState("");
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
        </div>
      </div>
      <div className="history-grid">
        <div className="history-wrap">
          <div className="history-filters card">
            <label>
              <Icon file="69229.svg" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, ID, or document..."
              />
            </label>
            <select>
              <option>All Activities</option>
              <option>Document Uploaded</option>
              <option>Information Updated</option>
            </select>
            <button>
              <Icon file="29ff0.svg" /> View Calendar⌄
            </button>
          </div>
          <section className="activity-log card">
            <header>
              <h2>
                <Icon file="c4d94.svg" /> Employee Activity Log
              </h2>
              <span>Recent⌄</span>
            </header>
            <div className="activity-list">
              {filtered.map((employee) => (
                <div
                  className="activity-employee"
                  key={employee.agency_employee_no}
                >
                  <span className="avatar">
                    <Icon file="06b68.svg" />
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
            {recentActivity.map(([title, person, detail, date, time, type]) => (
              <article key={`${title}-${person}`}>
                <span className="timeline-icon">
                  <Icon
                    file={
                      type === "edit"
                        ? "c1761.svg"
                        : type === "trash"
                          ? "3cc32.svg"
                          : "c2673.svg"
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
            ))}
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
        <Icon file="35a49.svg" />
      </span>
      <span>
        <strong>{name}</strong>
        <small>{detail}</small>
      </span>
    </div>
  );
}

function ScheduleCalendar() {
  const { employees } = useEmployees();
  const [view, setView] = useState("Weekly");
  const filters = [
    ["Offices", "All Offices"],
    ["Employee", "All Employees"],
    ["Shift Type", "All Shift Types"],
  ];
  return (
    <>
      <StatCards stats={scheduleStats} />
      <section className="calendar-card card">
        <div className="calendar-filters">
          {filters.map(([label, all]) => (
            <label key={label}>
              <span>{label}</span>
              <select>
                <option>{all}</option>
              </select>
            </label>
          ))}
          <label className="date-range">
            <span>Date Range</span>
            <input value="Apr 21, 2025 – Apr 27, 2025" readOnly />
          </label>
          <div className="view-toggle">
            {["Daily", "Weekly", "Monthly"].map((option) => (
              <button
                key={option}
                className={view === option ? "active" : ""}
                onClick={() => setView(option)}
                type="button"
              >
                {option}
              </button>
            ))}
          </div>
        </div>
        <div className="legend">
          {dayShifts.map(([label, tone]) => (
            <span key={label}>
              <i className={`color-dot tone-${tone}`} />
              {label}
            </span>
          ))}
          <button type="button">+ Add Schedule</button>
          <button className="primary" type="button">
            Publish Schedule
          </button>
        </div>
        <div className="schedule-content">
          <div className="schedule-table">
            <h3>
              <Icon file="36919.svg" /> Weekly Schedule
            </h3>
            <div className="schedule-grid">
              <div className="schedule-row schedule-head">
                <b>Employee</b>
                {weekDays.map((day, index) => (
                  <span key={day}>
                    {day}
                    <small>Apr {21 + index}</small>
                  </span>
                ))}
              </div>
              {employees.map((employee, row) => (
                <div className="schedule-row" key={employee.agency_employee_no}>
                  <SchedulePerson
                    name={employee.name}
                    detail={employee.position}
                  />
                  {weekDays.map((day, col) => {
                    const [label, tone] = dayShifts[(row + col) % 5];
                    return (
                      <span className={`shift tone-${tone}`} key={day}>
                        {label}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <aside className="on-duty">
            <h3>
              <Icon file="36919.svg" /> Employees on Duty{" "}
              <span>18 scheduled</span>
            </h3>
            {employees.map((employee, index) => {
              const [label, tone] = dayShifts[index % 3];
              return (
                <div className="on-duty-row" key={employee.agency_employee_no}>
                  <SchedulePerson
                    name={employee.name}
                    detail={employee.office_name}
                  />
                  <span className={`shift tone-${tone}`}>{label}</span>
                </div>
              );
            })}
            <button type="button">View All Scheduled Employees</button>
          </aside>
        </div>
      </section>
    </>
  );
}

function ShiftTypes() {
  const [shifts, setShifts] = useState(initialShifts);
  const [tone, setTone] = useState<Tone>("mint");
  const [search, setSearch] = useState("");
  const [saved, setSaved] = useState(false);

  const visible = shifts.filter((shift) =>
    shift.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = (key: string) => String(data.get(key) ?? "");
    setShifts((current) => [
      ...current,
      {
        id: Date.now(),
        name: text("name"),
        start: text("start"),
        end: text("end"),
        breakTime: text("breakTime"),
        hours: text("hours"),
        tone,
        active: text("status") !== "Inactive",
      },
    ]);
    form.reset();
    setTone("mint");
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="shift-layout">
      <section className="shift-list card">
        <div className="title-row">
          <div>
            <h2>
              <Icon file="eaa05.svg" />
              Shift Types
            </h2>
            <p>Create and manage shift types used for employee scheduling.</p>
          </div>
          <label>
            <Icon file="69229.svg" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search shift type..."
            />
          </label>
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
              {visible.map((shift) => (
                <tr key={shift.id}>
                  <td>{shift.name}</td>
                  <td>{shift.start}</td>
                  <td>{shift.end}</td>
                  <td>{shift.breakTime}</td>
                  <td>{shift.hours}</td>
                  <td>
                    <i className={`color-block tone-${shift.tone}`} />
                  </td>
                  <td>
                    <span
                      className={`status ${shift.active ? "" : "inactive"}`}
                    >
                      {shift.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="row-actions">
                    <button aria-label={`Edit ${shift.name}`} type="button">
                      <Icon file="c1761.svg" />
                    </button>
                    <button
                      aria-label={`Delete ${shift.name}`}
                      onClick={() =>
                        setShifts((current) =>
                          current.filter((item) => item.id !== shift.id),
                        )
                      }
                      type="button"
                    >
                      <Icon file="3cc32.svg" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visible.length === 0 && (
            <p className="empty">No shift types match your search.</p>
          )}
        </div>
      </section>

      <form className="shift-form card" onSubmit={submit}>
        <h2>＋ Add New Shift Type</h2>
        <div className="field-grid">
          <Field
            label="Shift Name*"
            name="name"
            placeholder="Enter shift name"
            wide
          />
          <Field label="Start Time*" name="start" placeholder="08:00 AM" />
          <Field label="End Time*" name="end" placeholder="02:00 PM" />
          <SelectField
            label="Break Duration*"
            name="breakTime"
            options={breakOptions}
            placeholder="Select break"
          />
          <Field label="Total Hours*" name="hours" placeholder="8 hours" />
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
                />
              ))}
            </div>
          </div>
          <SelectField
            label="Status*"
            name="status"
            options={["Active", "Inactive"]}
            placeholder="Select status"
            wide
          />
          <label className="wide">
            <span>Description (Optional)</span>
            <textarea
              name="description"
              placeholder="Enter description or notes about this shift..."
            />
          </label>
        </div>
        <div className="form-actions">
          <button onClick={() => setTone("mint")} type="reset">
            Cancel
          </button>
          <button className="primary" type="submit">
            <Icon file="229e1.svg" /> Save Shift Type
          </button>
        </div>
        {saved && (
          <div className="toast" role="status">
            Shift type saved successfully.
          </div>
        )}
      </form>
    </div>
  );
}

function PanelTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="panel-title">
      <Icon file="c1b56.svg" />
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
    <label className="sched-field">
      <span>{label}</span>
      <select defaultValue="">
        <option value="">{children}</option>
      </select>
    </label>
  );
}

function ShiftPill({ shift }: { shift: string }) {
  return (
    <span className={`shift-pill ${shift.toLowerCase()}`}>
      <strong>{shift}</strong>
      <small>{shiftTimes[shift]}</small>
    </span>
  );
}

function AssignShifts() {
  const [assignments, setAssignments] = useState(initialAssignments);
  return (
    <div className="assign-layout sched-pane">
      <section className="card assignment-card">
        <PanelTitle
          title="Assign Employee to Shift"
          subtitle="Select an employee, date, and shift to create schedule assignment."
        />
        <div className="assign-fields">
          <ScheduleSelect label="Office*">Medical Services</ScheduleSelect>
          <ScheduleSelect label="Employee*">
            Juan Dela Cruz (EMP-2025-1049)
          </ScheduleSelect>
          <label className="sched-field">
            <span>Position</span>
            <input value="Nurse" readOnly />
          </label>
          <label className="sched-field">
            <span>Date*</span>
            <input value="April 23, 2025" readOnly />
          </label>
          <ScheduleSelect label="Shift*">
            Morning Shift (6:00 AM - 2:00 PM)
          </ScheduleSelect>
          <label className="sched-field">
            <span>Break Duration</span>
            <input value="1 hour" readOnly />
          </label>
        </div>
        <div className="time-summary">
          <div>
            <strong>Shift Time</strong>
            <span>6:00 AM - 2:00 PM</span>
          </div>
          <div>
            <strong>Break Time</strong>
            <span>1 hour</span>
          </div>
          <div>
            <strong>Total Hours</strong>
            <span>6:00 AM - 2:00 PM</span>
          </div>
          <button
            className="primary"
            onClick={() =>
              setAssignments((list) => [
                ...list,
                {
                  name: "Juan Dela Cruz",
                  id: "EMP-2025-1049",
                  date: "Apr 23, 2025",
                  shift: "Morning",
                },
              ])
            }
            type="button"
          >
            ＋ Add To Schedule List
          </button>
        </div>
        <div className="calendar-box">
          <h3>
            <Icon file="69e78.svg" /> Select Date
          </h3>
          <div className="calendar-placeholder">Calendar</div>
          <div className="shift-legend">
            <strong>Shift Legend</strong>
            {shiftLegend.map(([name, time, color]) => (
              <div className="legend-row" key={name}>
                <i className={color} />
                <span>
                  <b>{name}</b>
                  {time && <small>{time}</small>}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
      <aside className="assign-side">
        <section className="card conflict">
          <h3>
            <Icon file="87fc5.svg" /> Schedule Conflict Check
          </h3>
          <div className="success-banner">
            <b>✓</b>
            <span>
              <strong>No conflict detected</strong>
              <small>
                This employee is available for the selected schedule.
              </small>
            </span>
          </div>
          <ul>
            <li>Employee has no existing schedule for this date.</li>
            <li>No approve leave on this date.</li>
            <li>Meets rest hour requirement.</li>
          </ul>
        </section>
        <section className="card schedule-list">
          <h3>
            <Icon file="87fc5.svg" /> Assigned Schedule List{" "}
            <b>{assignments.length}</b>
          </h3>
          <div className="assigned-head">
            <span>Employee</span>
            <span>Date</span>
            <span>Shift</span>
            <span>Remove</span>
          </div>
          {assignments.map((item, index) => (
            <div className="assigned-row" key={`${item.name}-${index}`}>
              <div>
                <strong>{item.name}</strong>
                <small>{item.id}</small>
              </div>
              <span>{item.date}</span>
              <ShiftPill shift={item.shift} />
              <button
                aria-label={`Remove ${item.name}`}
                onClick={() =>
                  setAssignments((list) => list.filter((_, i) => i !== index))
                }
                type="button"
              >
                <Icon file="8961b.svg" />
              </button>
            </div>
          ))}
          <div className="list-actions">
            <button onClick={() => setAssignments([])} type="button">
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

function ScheduleHistory() {
  return (
    <>
      <StatCards stats={historyStats} />
      <div className="data-layout sched-pane">
        <section className="card data-card">
          <div className="data-title-row">
            <PanelTitle
              title="Schedule History"
              subtitle="View the history of all schedule changes, including who made the changes and the reason."
            />
            <label className="table-search">
              <Icon file="bfdda.svg" />
              <input placeholder="Search history..." />
            </label>
          </div>
          <ScheduleFilters history />
          <div className="empty-table">TABLE</div>
          <TablePagination
            label="Showing 1-8 of 42 history records"
            pages={4}
          />
        </section>
        <aside className="card details history-details">
          <h3>
            <Icon file="87fc5.svg" /> Change Details
          </h3>
          <DetailLabel label="Change ID:">CHG-2025-042</DetailLabel>
          <DetailLabel label="Date & Time:">
            April 27, 2025, 10:32 AM
          </DetailLabel>
          <DetailLabel label="Changed by:">Maria Santos</DetailLabel>
          <DetailLabel label="Employee">
            <PersonLine name="Juan Dela Cruz" id="EMP-2025-1049" />
          </DetailLabel>
          <DetailLabel label="Office">Medical Services</DetailLabel>
          <div className="shift-change">
            <div>
              <strong>Old Shift</strong>
              <ShiftPill shift="Morning" />
            </div>
            <b>→</b>
            <div>
              <strong>New Shift</strong>
              <ShiftPill shift="Afternoon" />
            </div>
          </div>
          <DetailLabel label="Change Type">
            <span className="request-status approved">Shift Change</span>
          </DetailLabel>
          <DetailLabel label="Reason">
            <p className="note">
              Personal appointment. Employee requested to attend to a family
              event.
            </p>
          </DetailLabel>
          <DetailLabel label="Remarks">
            <p className="note">Approved. No schedule conflict detected.</p>
          </DetailLabel>
        </aside>
      </div>
    </>
  );
}

function SchedulePage() {
  const [tab, setTab] = useState<ScheduleTab>("calendar");
  const current = scheduleTabs.find((item) => item.id === tab);
  return (
    <div className="page-wrap">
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
      {tab === "calendar" && <ScheduleCalendar />}
      {tab === "shifts" && <ShiftTypes />}
      {tab === "assign" && <AssignShifts />}
      {tab === "history" && <ScheduleHistory />}
      {/* {tab === "report" && (
        <PlaceholderPage title={current?.label ?? "Schedule"} />
      )} */}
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
  );
}

function SettingsPage() {
  return (
    <div className="placeholder-page">
      <div className="card">
        <span className="stat-icon">
          <Icon file="6793b.svg" />
        </span>
        <h1>Settings</h1>
        <p>Placeholder palang</p>
      </div>
    </div>
  );
}

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="placeholder-page">
      <div className="card">
        <span className="stat-icon">
          <Icon file="aae3a.svg" />
        </span>
        <h1>{title}</h1>
        <p>Placeholder palang</p>
      </div>
    </div>
  );
}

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
            <div className="app">
              <Header isAdmin={isAdmin} />
              <div className="portal-body">
                <Sidebar page={page} setPage={navigate} isAdmin={isAdmin} />
                <main>
                  {page === "dashboard" && <DashboardPage />}
                  {page === "employees" && (
                    <RecordsTabPage
                      key={detailEmployee ?? "employees"}
                      initialSelected={detailEmployee}
                    />
                  )}

                  {page === "add" && (
                    <AddEmployee onClose={() => navigate("dashboard")} />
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
                  {page === "settings" && <SettingsPage />}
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
          </ProfilesProvider>
        </EmployeesProvider>
      </PositionsProvider>
    </OfficesProvider>
  );
}
