import { FormEvent, ReactNode, useMemo, useState } from "react";

const A = "/assets";

type Page =
  "dashboard" | "employees" | "add" | "documents" | "history" | "settings";

type Employee = {
  id: string;
  name: string;
  department: string;
  position: string;
  activity: string;
};

const employees: Employee[] = [
  {
    id: "EMP-2025-1049",
    name: "Juan Dela Cruz",
    department: "Medical Services Department",
    position: "Nurse",
    activity: "May 23, 2025 · Document updated",
  },
  {
    id: "EMP-2025-1050",
    name: "Maria Santos",
    department: "Administrative Department",
    position: "Administrative Aide",
    activity: "May 22, 2025 · Record updated",
  },
  {
    id: "EMP-2025-1051",
    name: "Ramon Reyes",
    department: "Clinical Services Department",
    position: "Registered Nurse",
    activity: "May 20, 2025 · New document uploaded",
  },
  {
    id: "EMP-2025-1052",
    name: "Liza Fernandez",
    department: "Medical Services Department",
    position: "Physician",
    activity: "May 19, 2025 · Information updated",
  },
  {
    id: "EMP-2025-1053",
    name: "Carlo Villanueva",
    department: "Support Services Department",
    position: "Utility Worker",
    activity: "May 18, 2025 · Document deleted",
  },
  {
    id: "EMP-2025-1054",
    name: "Angela Ramos",
    department: "Administrative Department",
    position: "HR Staff",
    activity: "May 17, 2025 · Record updated",
  },
  {
    id: "EMP-2025-1055",
    name: "Mark Tamorio",
    department: "Clinical Services Department",
    position: "Medical Technologist",
    activity: "May 16, 2025 · Document uploaded",
  },
];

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
    "Department changed to HR",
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
  { page: "employees", label: "Employees Records", icon: "ac5b0.svg" },
  { page: "add", label: "Add Employee/Record", icon: "9393c.svg" },
  { page: "documents", label: "Document Management", icon: "b71bc.svg" },
  { page: "history", label: "Activity History", icon: "b616e.svg" },
  { page: "settings", label: "Settings", icon: "6793b.svg" },
];

function Icon({ file, alt = "" }: { file: string; alt?: string }) {
  return <img className="icon" src={`${A}/${file}`} alt={alt} />;
}

function Header() {
  return (
    <>
      <div className="gov-ribbon">
        <div>
          <Icon file="7343e.svg" /> Treatment and Rehabilitation Center -
          Tagaytay City
        </div>
        <div className="auth-links">
          <a href="/login">Log in</a>
          <span aria-hidden="true">•</span>
          <a href="/register">Register</a>
        </div>
      </div>
      <header className="site-header">
        <div className="brand">
          <img
            className="brand-seal"
            src={`${A}/018a4.png`}
            alt="Treatment and Rehabilitation Center Tagaytay seal"
          />
          <div>
            <span>Republic of the Philippines</span>
            <strong>Department of Health</strong>
            <small>Treatment and Rehabilitation Center - Tagaytay City</small>
          </div>
        </div>
        <div className="system-tag">
          <b>Employee Portal</b>
          <span>Secure Administrator Workspace</span>
        </div>
      </header>
    </>
  );
}

function Sidebar({
  page,
  setPage,
}: {
  page: Page;
  setPage: (page: Page) => void;
}) {
  return (
    <aside className="sidebar">
      <label className="side-search">
        <input placeholder="Search employee..." />
        <Icon file="69229.svg" />
      </label>
      <nav aria-label="Employee portal">
        {navItems.map((item) => (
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
      <a className="logout" href="/login">
        <Icon file="31aea.svg" /> Log Out
      </a>
    </aside>
  );
}

function Footer() {
  return (
    <footer>
      <div className="footer-main">
        <div className="footer-brand">
          <img src={`${A}/018a4.png`} alt="" />
          <div>
            <strong>Department of Health</strong>
            <span>Treatment and Rehabilitation Center Tagaytay City</span>
          </div>
        </div>
        <p>
          The Treatment and Rehabilitation Center provides specialized care and
          support services in Tagaytay City. This portal is for authorized
          center staff only.
        </p>
        <div>
          <strong>Internal Resources</strong>
          <a href="#">Center Intranet</a>
          <a href="#">Center Helpdesk</a>
          <a href="#">Document Tracking</a>
        </div>
        <div>
          <strong>Security &amp; Rules</strong>
          <a href="#">Terms of Use</a>
          <a href="#">Data Privacy Act (NPC)</a>
          <a href="#">Acceptable Use Policy</a>
        </div>
      </div>
      <div className="footer-bottom">
        <span>
          © 2025 Department of Health — Treatment and Rehabilitation Center -
          Tagaytay City. All administrative actions are logged and subject to
          audit.
          <br />
          <b>
            Kaysuyo, Alfonso, Philippines, 4123 • 0917 126 4687 •
            tagaytay@ttrc.doh.gov.ph
          </b>
        </span>
        <strong>⊗ Restricted Access</strong>
      </div>
    </footer>
  );
}

function StatCards() {
  const stats = [
    ["Total Employees", "123", "a377b.svg", ""],
    ["Active Employees", "123", "e1b4f.svg", ""],
    ["Documents", "123", "aae3a.svg", ""],
    ["Pending Updates", "9", "86ec4.svg", "warning"],
  ];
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
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return employees.slice(0, 6);
    return employees.filter((employee) =>
      `${employee.id} ${employee.name} ${employee.department}`
        .toLowerCase()
        .includes(query),
    );
  }, [search]);

  return (
    <section className="employee-list card">
      <div className="list-filters">
        <label>
          <Icon file="69229.svg" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, ID, or department..."
          />
        </label>
        <select aria-label="Department">
          <option>All Departments</option>
          <option>Medical Services</option>
          <option>Administrative</option>
        </select>
      </div>
      <div className="employee-rows">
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
              <small>{employee.id}</small>
              <strong>{employee.name}</strong>
              <span>
                {employee.department} · {employee.position}
              </span>
            </span>
            <span className="status">Active</span>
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

function EmployeeDetails({ employee }: { employee: Employee }) {
  const info = [
    ["656b4.svg", "Contact No.", "+63 912 345 6789"],
    ["40bd9.svg", "Email", "juan.delacruz@doh.gov.ph"],
    ["8f4bb.svg", "Department", employee.department],
    ["8bd69.svg", "Position", employee.position],
    ["5c01a.svg", "Status", "Active"],
  ];
  const docs = [
    ["Resume.pdf", "Apr 12, 2025"],
    ["Contract.pdf", "Apr 10, 2025"],
    ["Certificate.pdf", "Mar 28, 2025"],
  ];
  return (
    <aside className="detail-card card">
      <div className="detail-person">
        <span className="avatar large">
          <Icon file="0df35.svg" />
        </span>
        <div>
          <small>{employee.id}</small>
          <strong>
            {employee.name} <em>Active</em>
          </strong>
          <span>
            {employee.position} · {employee.department}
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

function RecordsPage({
  initialSelected = null,
}: {
  initialSelected?: string | null;
}) {
  const [selected, setSelected] = useState<string | null>(initialSelected);
  const [search, setSearch] = useState("");
  const employee = employees.find((item) => item.id === selected);
  return (
    <div className="records-page">
      <div className="page-heading">
        <div>
          <h1>Employee Records</h1>
          <p>
            View and manage employee information and documents in a<br />{" "}
            centralized system.
          </p>
        </div>
        {employee && (
          <div className="heading-meta">
            <span>
              Department <b>{employee.department}</b>
            </span>
            <span>
              Position <b>{employee.position}</b>
            </span>
          </div>
        )}
      </div>
      <StatCards />
      <div className={`records-grid ${employee ? "with-detail" : ""}`}>
        <EmployeeList
          selected={selected}
          setSelected={setSelected}
          search={search}
          setSearch={setSearch}
        />
        {employee && <EmployeeDetails employee={employee} />}
      </div>
    </div>
  );
}

function Field({
  label,
  placeholder,
  type = "text",
  wide = false,
}: {
  label: string;
  placeholder: string;
  type?: string;
  wide?: boolean;
}) {
  return (
    <label className={wide ? "wide" : ""}>
      <span>{label}</span>
      <input
        type={type}
        placeholder={placeholder}
        required={label.includes("*")}
      />
    </label>
  );
}

function SelectField({
  label,
  placeholder,
}: {
  label: string;
  placeholder: string;
}) {
  return (
    <label>
      <span>{label}</span>
      <select defaultValue="" required>
        <option value="" disabled>
          {placeholder}
        </option>
        <option>Medical Services Department</option>
        <option>Administrative Department</option>
        <option>Clinical Services Department</option>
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
  const [saved, setSaved] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  };
  const docs = [
    "Resume",
    "Contract",
    "Certificate",
    "Medical License",
    "Government ID",
  ];
  return (
    <div className="green-stage">
      <form className="employee-form card" onSubmit={submit}>
        <FormSection title="Basic Information" icon="a7bbf.svg">
          <Field label="Employee ID*" placeholder="Enter employee ID" />
          <Field label="First Name*" placeholder="Enter first name" />
          <Field label="Last Name*" placeholder="Enter last name" />
          <Field label="Middle Name*" placeholder="Enter middle name" />
          <SelectField label="Suffix*" placeholder="Select suffix" />
          <Field label="Date of Birth*" placeholder="mm/dd/yyyy" type="date" />
        </FormSection>
        <FormSection title="Job Information" icon="801ad.svg">
          <SelectField label="Department*" placeholder="Select department" />
          <SelectField label="Position*" placeholder="Select position" />
          <SelectField label="Employment Status*" placeholder="Select status" />
          <Field label="Date Hired*" placeholder="mm/dd/yyyy" type="date" />
        </FormSection>
        <FormSection title="Contact Information" icon="2ea4e.svg">
          <Field
            label="Email Address*"
            placeholder="Enter email"
            type="email"
          />
          <Field
            label="Contact Number*"
            placeholder="Enter contact number"
            type="tel"
          />
        </FormSection>
        <FormSection title="Address Information" icon="602dd.svg">
          <Field label="Address*" placeholder="Enter complete address" wide />
          <Field label="City*" placeholder="Enter city" />
          <SelectField label="Province*" placeholder="Select province" />
          <Field label="ZIP Code*" placeholder="Enter ZIP code" />
        </FormSection>
        <div className="form-actions">
          <button type="button" onClick={onClose}>
            Close
          </button>
          <button className="primary" type="submit">
            <Icon file="229e1.svg" /> Save Employee
          </button>
        </div>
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
  );
}

function HistoryPage({ onView }: { onView: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const filtered = employees.filter((employee) =>
    `${employee.name} ${employee.id}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <div className="green-stage history-stage">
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
              <div className="activity-employee" key={employee.id}>
                <span className="avatar">
                  <Icon file="06b68.svg" />
                </span>
                <span>
                  <small>{employee.id}</small>
                  <strong>{employee.name}</strong>
                  <span>
                    {employee.department} · {employee.position}
                  </span>
                  <em>Last activity: {employee.activity}</em>
                </span>
                <button onClick={() => onView(employee.id)}>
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
  const [page, setPage] = useState<Page>("dashboard");
  const [detailEmployee, setDetailEmployee] = useState<string | null>(null);
  const showShell = page !== "add" && page !== "history";
  const navigate = (next: Page) => {
    setPage(next);
    if (next !== "employees") setDetailEmployee(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="app">
      {showShell && <Header />}
      {showShell ? (
        <>
          <div className="portal-body">
            <Sidebar page={page} setPage={navigate} />
            <main>
              {(page === "dashboard" || page === "employees") && (
                <RecordsPage
                  key={detailEmployee ?? page}
                  initialSelected={detailEmployee}
                />
              )}
              {page === "documents" && (
                <PlaceholderPage title="Document Management" />
              )}
              {page === "settings" && <PlaceholderPage title="Settings" />}
            </main>
          </div>
          <Footer />
        </>
      ) : page === "add" ? (
        <AddEmployee onClose={() => navigate("dashboard")} />
      ) : (
        <HistoryPage
          onView={(id) => {
            setDetailEmployee(id);
            navigate("employees");
          }}
        />
      )}
      {!showShell && (
        <button className="floating-back" onClick={() => navigate("dashboard")}>
          ← Back to portal
        </button>
      )}
    </div>
  );
}
