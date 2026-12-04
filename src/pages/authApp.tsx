import { FormEvent, useEffect, useState } from "react";
import {
  isRememberWorkstationEnabled,
  setRememberWorkstation,
  supabase,
} from "../lib/supabaseClient";

const assets = "/assets";

const icons = {
  arrow: `${assets}/00c97.svg`,
  alert: `${assets}/64f8f.svg`,
  eyeOn: `${assets}/eye-svgrepo-com.svg`,
  eyeOff: `${assets}/eye-closed-svgrepo-com.svg`,
  flag: `${assets}/7343e.svg`,
  line: `${assets}/25e81.svg`,
  restricted: `${assets}/5e1f2.svg`,
  shield: `${assets}/af27a.svg`,
};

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

function Header() {
  const isAdmin = useIsAdmin();
  return (
    <>
      <div className="topbar">
        <div className="topbar-content">
          <img alt="" className="size-3.5" src={icons.flag} />
          <p className="topbar-label">XYZ Government Agency</p>
        </div>
      </div>

      <header className="header">
        <div className="header-content">
          <div className="agency-info">
            <img
              alt="XYZ Government Agency logo"
              className="agency-logo"
              src={`${assets}/018a4.png`}
            />

            <div className="agency-text">
              <p className="agency-label">Republic of the Philippines</p>
              <p className="agency-name">XYZ Government Agency</p>
              <p className="agency-subtitle">Department of Health</p>
            </div>
          </div>

          <div className="header-info">
            <span className="header-badge">
              {isAdmin ? "Admin" : "HR User"}
            </span>
            <p className="muted-text">Secure HR Workspace</p>
          </div>
        </div>
      </header>
    </>
  );
}

type FieldProps = {
  label: string;
  name: string;
  placeholder: string;
  type?: string;
  showPassword?: boolean;
  onTogglePassword?: () => void;
};

function Field({
  label,
  name,
  placeholder,
  type = "text",
  showPassword,
  onTogglePassword,
}: FieldProps) {
  return (
    <div className="form-field">
      <label className="field-label" htmlFor={name}>
        {label} <span className="required-mark">*</span>
      </label>

      <span className="input-wrapper">
        <input
          className="form-input"
          id={name}
          name={name}
          placeholder={placeholder}
          required
          type={showPassword ? "text" : type}
        />

        {onTogglePassword && (
          <button
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-controls={name}
            aria-pressed={Boolean(showPassword)}
            className="password-toggle"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onTogglePassword}
            type="button"
          >
            <span
              aria-hidden="true"
              className={`password-eye${showPassword ? " is-visible" : ""}`}
            >
              <img alt="" className="password-eye-open" src={icons.eyeOn} />
              <img alt="" className="password-eye-off" src={icons.eyeOff} />
            </span>
          </button>
        )}
      </span>
    </div>
  );
}

function Notice({
  children,
  icon,
  action,
}: {
  children: React.ReactNode;
  icon: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="notice">
      <img alt="" className="notice-icon" src={icon} />
      <div className="flex flex-col items-start gap-1.5">
        <p className="notice-text">{children}</p>
        {action}
      </div>
    </div>
  );
}

function LoginForm({ onRequest, onForgot,}: 
{
  onRequest: () => void;
  onForgot: () => void;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const form = new FormData(event.currentTarget);
    setRememberWorkstation(form.get("rememberWorkstation") === "on");
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(form.get("email")).trim(),
      password: String(form.get("password")),
    });

    if (error) {
      setLoading(false);
      setError(error.message);
      return;
    } else if (!data.user) {
      setLoading(false);
      setError("Invalid credentials.");
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("status")
      .eq("id", data.user.id)
      .single();

    console.log({ profile, profileError });

    if (profile?.status !== "approved") {
      await supabase.auth.signOut();
      setLoading(false);
      setError(
        profile?.status === "rejected"
          ? "Your access request was not approved."
          : "Your account is still pending approval.",
      );
      return;
    }

    setLoading(false);
  }

  return (
    <form className="form-card login-card" onSubmit={submit}>
      <div className="section-content">
        <h1 className="form-title">Sign In</h1>
        <p className="form-description">
          Access restricted to registered XYZ Government Agency
          administrators and HR employees.
        </p>
      </div>

      <div className="form-fields">
        <Field
          label="Email address"
          name="email"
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
          <input
            className="form-checkbox workstation-checkbox"
            defaultChecked={isRememberWorkstationEnabled()}
            name="rememberWorkstation"
            type="checkbox"
          />
          Remember this workstation
        </label>

        <button className="text-button" onClick={onForgot} type="button">
          Forgot Password?
        </button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <button className="submit-button" disabled={loading} type="submit">
        {loading ? "Signing in..." : "Sign In to Portal"}
      </button>

      <div className="form-footer">
        <p className="text-[13px] font-regular text-[#4b5563]">
          Do not have active credentials?
        </p>

        <button className="action-link" onClick={onRequest} type="button">
          Submit a Request for Portal Access
          <img alt="" className="size-3" src={icons.arrow} />
        </button>
      </div>
    </form>
  );
}

function RequestForm({ onLogin }: { onLogin: () => void }) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const form = new FormData(event.currentTarget);
    const password = String(form.get("newPassword"));

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== form.get("confirmPassword")) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: String(form.get("email")).trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/?verified=1`,
        data: {
          full_name: String(form.get("fullName")).trim(),
          employee_number: String(form.get("employeeNumber")).trim(),
          department: String(form.get("department")).trim(),
        },
      },
    });

    // If email confirmation is off, signUp logs the user in. Pending users shouldn't be.
    // await supabase.auth.signOut();
    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="form-card request-card">
        <h1 className="form-title">Email Pending Verification</h1>
        <p className="form-description">
          Your email needs to be verified, check your inbox.
        </p>
        <button className="text-button" onClick={onLogin} type="button">
          Return to Login
        </button>
      </div>
    );
  }

  return (
    <form className="form-card request-card" onSubmit={submit}>
      <div className="section-content">
        <h1 className="form-title">Account Request Form</h1>
        <p className="form-description">
          Create a request for XYZ Government Agency workspace
          access. All submissions are verified.
        </p>
      </div>

      <Notice icon={icons.alert}>
        Notice: Account creation requires approval from the XYZ Government
        Agency administration.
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
          onTogglePassword={() => setShowConfirmation((value) => !value)}
          placeholder="Re-enter desired password"
          showPassword={showConfirmation}
          type="password"
        />
      </div>

      <label className="checkbox-description">
        <input className="form-checkbox mt-px" required type="checkbox" />
        <span>
          I certify that I am a bona fide employee under the Human Resource
          Department of XYZ Government Agency
          and agree to abide by the agency’s information security policy.
        </span>
      </label>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <button className="submit-button" type="submit">
        {loading ? "Submitting Request..." : "Submit Account Request"}
      </button>

      <div className="form-footer-row">
        <p className="font-regular text-[#4b5563]">
          Already have authorized access credentials?
        </p>

        <button className="text-button" onClick={onLogin} type="button">
          Return to Login
        </button>
      </div>
    </form>
  );
}

// function FooterLinks({ links, title }: { links: string[]; title: string }) {
//   return (
//     <div className="footer-link-group">
//       <p className="footer-heading">{title}</p>

//       {links.map((link) => (
//         <a className="footer-link" href="#" key={link}>
//           {link}
//         </a>
//       ))}
//     </div>
//   );
// }

function Footer({ request }: { request: boolean }) {
  return (
    <footer className={`footer ${request ? "footer-request" : ""}`}>
      <div className="footer-content">
        <div className="footer-columns">
          <div className="footer-info">
            <div className="footer-info-header">
              <img alt="" className="footer-logo" src={`${assets}/018a4.png`} />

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
              © 2025 XYZ Government Agency. All administrative actions are logged and subject
              to audit.
            </p>
            <p className="font-semi">
              ABC, XYZ, Philippines, 1234 • 099 555 5555 •
              ABC@ttrc.doh.gov.ph
            </p>
          </div>

          <div className="access-label">
            <img alt="" className="size-3.5" src={icons.restricted} />
            <p>Restricted Access</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

function VerifiedCard() {
  return (
    <div className="form-card verified-card">
      <div className="section-content">
        <h1 className="form-title">You have been verified.</h1>
        <p className="form-description">
          Your email address has been confirmed. Your account is now waiting
          for approval by the center administration.
        </p>
      </div>

      <a className="action-link" href="/">
        Back to Login
        <img alt="" className="size-3" src={icons.arrow} />
      </a>
    </div>
  );
}

function ForgotPasswordForm({ onLogin }: { onLogin: () => void }) {
  const [showPasswords, setShowPasswords] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const currentPassword = String(form.get("currentPassword"));
    const password = String(form.get("newPassword"));

    if (password.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (password !== form.get("confirmPassword")) {
      setError("New passwords do not match.");
      return;
    }
    if (password === currentPassword) {
      setError("New password must be different from the current password.");
      return;
    }

    setLoading(true);
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    });
    if (verifyError) {
      setLoading(false);
      setError("Email or current password is incorrect.");
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    await supabase.auth.signOut();
    setUpdated(true);
  }

  if (updated) {
    return (
      <div className="form-card login-card">
        <div className="section-content">
          <h1 className="form-title">Password Updated</h1>
          <p className="form-description">
            Your password has been changed. You can now sign in with your new password.
          </p>
        </div>

        <button className="text-button" onClick={onLogin} type="button">
          Return to Login
        </button>
      </div>
    );
  }

  return (
    <form className="form-card login-card" onSubmit={submit}>
      <div className="section-content">
        <h1 className="form-title">Forgot Password</h1>
        <p className="form-description">
          Verify your account with your current password, then choose a new password.
        </p>
      </div>

      <div className="form-fields">
        <Field
          label="Account Email Address"
          name="email"
          placeholder="e.g. alfonso.kaysuyo@ttrc.doh.gov.ph"
          type="email"
        />
        <Field
          label="Current Password"
          name="currentPassword"
          placeholder="Enter current password"
          type={showPasswords ? "text" : "password"}
        />
        <Field
          label="New Password"
          name="newPassword"
          placeholder="At least 8 characters"
          type={showPasswords ? "text" : "password"}
        />
        <Field
          label="Confirm New Password"
          name="confirmPassword"
          placeholder="Re-enter new password"
          type={showPasswords ? "text" : "password"}
        />
      </div>

      <label className="checkbox-label">
        <input
          className="form-checkbox"
          checked={showPasswords}
          onChange={(event) => setShowPasswords(event.target.checked)}
          type="checkbox"
        />
        Show passwords
      </label>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <button className="submit-button" disabled={loading} type="submit">
        {loading ? "Updating password..." : "Update Password"}
      </button>

      <div className="form-footer">
        <button className="action-link" onClick={onLogin} type="button">
          Return to Login
        </button>
      </div>
    </form>
  );
}

function ResetPasswordForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    // for backend
    // the reset link signs the user in temporarily, check if it worked
    supabase.auth
      .getSession()
      .then(({ data }) => setHasSession(Boolean(data.session)));
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session) setHasSession(true);
      },
    );
    return () => listener.subscription.unsubscribe();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const form = new FormData(event.currentTarget);
    const password = String(form.get("newPassword"));

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== form.get("confirmPassword")) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setLoading(false);
      setError(error.message);
      return;
    }

    // note:
    // make the user log in again with new password
    await supabase.auth.signOut();
    setLoading(false);
    setDone(true);
  }

  if (hasSession === null) {
    return (
      <div className="form-card login-card">
        <p className="form-description">Verifying your reset link...</p>
      </div>
    );
  }

  if (!hasSession) {
    return (
      <div className="form-card login-card">
        <div className="section-content">
          <h1 className="form-title">Reset Link Invalid</h1>
          <p className="form-description">
            This password reset link is invalid or has expired. Go back to the
            login page and use Forgot Password to request a new one.
          </p>
        </div>

        <a className="action-link" href="/">
          Back to Login
          <img alt="" className="size-3" src={icons.arrow} />
        </a>
      </div>
    );
  }

  if (done) {
    return (
      <div className="form-card login-card">
        <div className="section-content">
          <h1 className="form-title">Password Updated</h1>
          <p className="form-description">
            Your password has been changed. You can now log in with your new
            password.
          </p>
        </div>

        <a className="action-link" href="/">
          Back to Login
          <img alt="" className="size-3" src={icons.arrow} />
        </a>
      </div>
    );
  }

  return (
    <form className="form-card login-card" onSubmit={submit}>
      <div className="section-content">
        <h1 className="form-title">Reset Password</h1>
        <p className="form-description">
          Choose a new password for your account.
        </p>
      </div>

      <div className="form-fields">
        <Field
          label="New Password"
          name="newPassword"
          onTogglePassword={() => setShowPassword((value) => !value)}
          placeholder="At least 8 characters"
          showPassword={showPassword}
          type="password"
        />

        <Field
          label="Confirm New Password"
          name="confirmPassword"
          onTogglePassword={() => setShowConfirmation((value) => !value)}
          placeholder="Re-enter new password"
          showPassword={showConfirmation}
          type="password"
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <button className="submit-button" disabled={loading} type="submit">
        {loading ? "Updating..." : "Update Password"}
      </button>
    </form>
  );
}

export default function App() {
  const [request, setRequest] = useState(false);
  const [forgot, setForgot] = useState(false);
  const reset = new URLSearchParams(window.location.search).get("reset") === "1";

    const verified =
    new URLSearchParams(window.location.search).get("verified") === "1";

  useEffect(() => {
    if (verified) supabase.auth.signOut();
  }, [verified]);

  return (
    <div className="page">
      <Header />

      <main className="content">
        {verified ? (
          <VerifiedCard />
        ) : reset ? (
          <ResetPasswordForm />
        ) : forgot ? (
          <ForgotPasswordForm onLogin={() => setForgot(false)} />
        ) : request ? (
          <RequestForm onLogin={() => setRequest(false)} />
        ) : (
          <LoginForm
            onRequest={() => setRequest(true)}
            onForgot={() => setForgot(true)}
          />
        )}
      </main>

      <Footer request={request} />
    </div>
  );
}
