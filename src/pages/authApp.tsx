import { FormEvent, useState } from "react"

const assets = "/assets"

const icons = {
  arrow: `${assets}/00c97.svg`,
  alert: `${assets}/64f8f.svg`,
  eyeOff: `${assets}/b905a.svg`,
  flag: `${assets}/7343e.svg`,
  line: `${assets}/25e81.svg`,
  restricted: `${assets}/5e1f2.svg`,
  shield: `${assets}/af27a.svg`,
}

function Header() {
  return (
    <>
      <div className="topbar">
        <div className="topbar-content">
          <img alt="" className="size-[14px]" src={icons.flag} />
          <p className="topbar-label">
            Treatment and Rehabilitation Center - Tagaytay City
          </p>
        </div>
      </div>

      <header className="header">
        <div className="header-content">
          <div className="agency-info">
            <img
              alt="Treatment and Rehabilitation Center Tagaytay logo"
              className="agency-logo"
              src={`${assets}/018a4.png`}
            />

            <div className="agency-text">
              <p className="agency-label">
                Republic of the Philippines
              </p>
              <p className="agency-name">Department of Health</p>
              <p className="agency-subtitle">
                Treatment and Rehabilitation Center - Tagaytay City
              </p>
            </div>
          </div>

          <div className="header-info">
            <span className="header-badge">Employee Portal</span>
            <p className="muted-text">
              Secure Administrator Workspace
            </p>
          </div>
        </div>
      </header>
    </>
  )
}

type FieldProps = {
  label: string
  name: string
  placeholder: string
  type?: string
  showPassword?: boolean
  onTogglePassword?: () => void
}

function Field({
  label,
  name,
  placeholder,
  type = "text",
  showPassword,
  onTogglePassword,
}: FieldProps) {
  return (
    <label className="form-field">
      <span className="field-label">
        {label} <span className="required-mark">*</span>
      </span>

      <span className="input-wrapper">
        <input
          className="form-input"
          name={name}
          placeholder={placeholder}
          required
          type={showPassword ? "text" : type}
        />

        {onTogglePassword && (
          <button
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="password-toggle"
            onClick={onTogglePassword}
            type="button"
          >
            <img alt="" className="size-4" src={icons.eyeOff} />
          </button>
        )}
      </span>
    </label>
  )
}

function Notice({
  children,
  icon,
}: {
  children: React.ReactNode
  icon: string
}) {
  return (
    <div className="notice">
      <img alt="" className="notice-icon" src={icon} />
      <p className="notice-text">{children}</p>
    </div>
  )
}

function LoginForm({ onRequest }: { onRequest: () => void }) {
  const [showPassword, setShowPassword] = useState(false)

  function submit(event: FormEvent) {
    event.preventDefault()
  }

  return (
    <form
      className="form-card login-card"
      onSubmit={submit}
    >
      <div className="section-content">
        <h1 className="form-title">
          Sign In to Employee Portal
        </h1>
        <p className="form-description">
          Access restricted to registered Treatment and Rehabilitation Center
          administrators and internal employees.
        </p>
      </div>

      <Notice icon={icons.shield}>
        Unauthorized access attempts are monitored and prosecutable under
        Philippine cybercrime laws.
      </Notice>

      <div className="form-fields">
        <Field
          label="Employee ID or DOH Email"
          name="employeeId"
          placeholder="e.g. EMP-2025-1049"
        />

        <Field
          label="Password"
          name="password"
          onTogglePassword={() => setShowPassword((value) => !value)}
          placeholder="••••••••"
          showPassword={showPassword}
          type="password"
        />
      </div>

      <div className="form-options">
        <label className="checkbox-label">
          <input className="form-checkbox" type="checkbox" />
          Remember this workstation
        </label>

        <button className="text-button" type="button">
          Forgot Password?
        </button>
      </div>

      <button className="submit-button" type="submit">
        Sign In to Portal
      </button>

      <div className="form-footer">
        <p className="text-[13px] font-regular text-[#4b5563]">
          Do not have active credentials?
        </p>

        <button
          className="action-link"
          onClick={onRequest}
          type="button"
        >
          Submit a Request for Portal Access
          <img alt="" className="size-3" src={icons.arrow} />
        </button>
      </div>
    </form>
  )
}

function RequestForm({ onLogin }: { onLogin: () => void }) {
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)

  function submit(event: FormEvent) {
    event.preventDefault()
  }

  return (
    <form
      className="form-card request-card"
      onSubmit={submit}
    >
      <div className="section-content">
        <h1 className="form-title">Account Request Form</h1>
        <p className="form-description">
          Create a request for Treatment and Rehabilitation Center admin portal
          access. All submissions are verified.
        </p>
      </div>

      <Notice icon={icons.alert}>
        Notice: Account creation requires approval from the Treatment and
        Rehabilitation Center administration.
      </Notice>

      <div className="form-fields">
        <Field
          label="Full Name (Last, First, M.I.)"
          name="fullName"
          placeholder="e.g. dela Cruz, Juan"
        />

        <Field
          label="DOH Employee ID Number"
          name="employeeNumber"
          placeholder="e.g. TTRC-2025-1049"
        />

        <Field
          label="Department"
          name="department"
          placeholder="e.g. Human Resource"
        />

        <Field
          label="Official DOH Email Address"
          name="email"
          placeholder="e.g. alfonso.kaysuyo@ttrc.doh.gov.ph"
          type="email"
        />

        <Field
          label="Password"
          name="newPassword"
          onTogglePassword={() => setShowPassword((value) => !value)}
          placeholder="At least 8 characters"
          showPassword={showPassword}
          type="password"
        />

        <Field
          label="Confirm Password"
          name="confirmPassword"
          onTogglePassword={() =>
            setShowConfirmation((value) => !value)
          }
          placeholder="Re-enter desired password"
          showPassword={showConfirmation}
          type="password"
        />
      </div>

      <label className="checkbox-description">
        <input
          className="form-checkbox mt-px"
          required
          type="checkbox"
        />
        <span>
          I certify that I am a bona fide employee of the Treatment and
          Rehabilitation Center in Tagaytay City and agree to abide by the
          center’s information security policy.
        </span>
      </label>

      <button className="submit-button" type="submit">
        Submit Account Request
      </button>

      <div className="form-footer-row">
        <p className="font-regular text-[#4b5563]">
          Already have authorized access credentials?
        </p>

        <button
          className="text-button"
          onClick={onLogin}
          type="button"
        >
          Return to Login
        </button>
      </div>
    </form>
  )
}

function FooterLinks({
  links,
  title,
}: {
  links: string[]
  title: string
}) {
  return (
    <div className="footer-link-group">
      <p className="footer-heading">{title}</p>

      {links.map((link) => (
        <a
          className="footer-link"
          href="#"
          key={link}
        >
          {link}
        </a>
      ))}
    </div>
  )
}

function Footer({ request }: { request: boolean }) {
  return (
    <footer
      className={`footer ${request ? "footer-request" : ""}`}
    >
      <div className="footer-content">
        <div className="footer-columns">
          <div className="footer-info">
            <div className="footer-info-header">
              <img
                alt=""
                className="footer-logo"
                src={`${assets}/018a4.png`}
              />

              <div className="flex flex-col gap-0.5">
                <p className="footer-title">Department of Health</p>
                <p className="footer-subtitle">
                  Treatment and Rehabilitation Center - Tagaytay City
                </p>
              </div>
            </div>

            <p className="footer-description">
              {request
                ? "The Treatment and Rehabilitation Center is a specialized facility of the Department of Health, serving patients and staff in Tagaytay City and surrounding areas."
                : "The Treatment and Rehabilitation Center provides specialized care and support services in Tagaytay City. This portal is for authorized center staff only."}
            </p>
          </div>

          <div className="footer-resources">
            <FooterLinks
              links={[
                "Center Intranet",
                "Center Helpdesk",
                "Document Tracking",
              ]}
              title="Internal Resources"
            />

            <FooterLinks
              links={[
                "Data Privacy Act (NPC)",
                "Terms of Use",
                "Acceptable Use Policy",
              ]}
              title="Security & Rules"
            />
          </div>
        </div>

        <div className="footer-divider">
          <img
            alt=""
            className="block max-w-none"
            src={icons.line}
          />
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
            <img
              alt=""
              className="size-3.5"
              src={icons.restricted}
            />
            <p>Restricted Access</p>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default function App() {
  const [request, setRequest] = useState(false)

  return (
    <div className="page">
      <Header />

      <main className="content">
        {request ? (
          <RequestForm onLogin={() => setRequest(false)} />
        ) : (
          <LoginForm onRequest={() => setRequest(true)} />
        )}
      </main>

      <Footer request={request} />
    </div>
  )
}