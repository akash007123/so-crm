import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, Moon, ShieldCheck, Sun, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { trackFormConversion } from '../utils/analytics';
import { BrandLogo } from '../components/ui/BrandLogo';

// Gate demo testing credentials so production launches never expose plaintext staff credentials
const SHOW_DEMO_CREDENTIALS =
  import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_CREDENTIALS === 'true';

const DEMO_ACCOUNTS = [
  {
    role: 'Admin',
    name: 'Elena Vance',
    email: 'admin@vantagecrm.internal',
    pass: 'Admin@123',
    scope: 'Company-wide analytics, all leads & deals, user & role administration, TV mode',
  },
  {
    role: 'Manager',
    name: 'Marcus Sterling',
    email: 'manager@vantagecrm.internal',
    pass: 'Manager@123',
    scope: 'Team dashboard, team leads & deals, lead reassignment, executive tracking',
  },
  {
    role: 'Sales Executive',
    name: 'Alex Chen',
    email: 'alex.chen@vantagecrm.internal',
    pass: 'Sales@123',
    scope: 'Personal dashboard, assigned leads & deals, Kanban stage updates, follow-ups',
  },
  {
    role: 'HR',
    name: 'Nadia Brooks',
    email: 'hr@vantagecrm.internal',
    pass: 'Hr@123456',
    scope: 'HR dashboard, employee directory & onboarding (no customer or revenue access)',
  },
];

export function LoginPage({
  onNavigate,
  onAccessRequested,
}: {
  onNavigate?: (path: string) => void;
  onAccessRequested?: (topic: string) => void;
} = {}) {
  const { login, theme, toggleTheme } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState(SHOW_DEMO_CREDENTIALS ? 'admin@vantagecrm.internal' : '');
  const [password, setPassword] = useState(SHOW_DEMO_CREDENTIALS ? 'Admin@123' : '');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [website, setWebsite] = useState(''); // Anti-spam honeypot field

  // Registration state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteToken, setInviteToken] = useState('');

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotNotice, setForgotNotice] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password, rememberMe);
      toast.success('Signed in to Sosapient CRM');
      onNavigate?.('/app/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (regPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (regPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string; pendingApproval: boolean }>(
        '/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({
            firstName,
            lastName,
            email: regEmail,
            mobile,
            password: regPassword,
            inviteToken,
            website,
          }),
        },
        false
      );
      toast.success(res.message);
      if (res.pendingApproval && onNavigate) {
        trackFormConversion({ formName: 'employee_access_request', topic: 'Internal Access Request' });
        onAccessRequested?.('Internal Access Request');
        onNavigate('/thank-you');
        return;
      }
      setMode('login');
      setEmail(regEmail);
      setPassword('');
    } catch (err: any) {
      setError(err?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>(
        '/auth/forgot-password',
        { method: 'POST', body: JSON.stringify({ email: forgotEmail, website }) },
        false
      );
      setForgotNotice(res.message);
    } catch (err: any) {
      setError(err?.message || 'Unable to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillAndSignIn = async (acct: (typeof DEMO_ACCOUNTS)[number]) => {
    setMode('login');
    setEmail(acct.email);
    setPassword(acct.pass);
    setError('');
    setSubmitting(true);
    try {
      await login(acct.email, acct.pass, true);
      toast.success(`Signed in as ${acct.name} (${acct.role})`);
      onNavigate?.('/app/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-col">
      <header className="flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-10 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <a
            href="/"
            onClick={(e) => {
              if (!onNavigate) return;
              e.preventDefault();
              onNavigate('/');
            }}
            className="flex items-center min-w-0 shrink-0"
          >
            <BrandLogo size="md" />
          </a>
          {onNavigate && (
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#635BDB]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Overview</span>
            </a>
          )}
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
          <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </header>

      <main
        id="main-content"
        className={`flex-1 w-full mx-auto px-6 py-10 lg:py-14 grid grid-cols-1 gap-8 items-stretch ${
          SHOW_DEMO_CREDENTIALS ? 'max-w-6xl lg:grid-cols-12' : 'max-w-xl'
        }`}
      >
        {/* Left Auth Form */}
        <section
          className={`${
            SHOW_DEMO_CREDENTIALS ? 'lg:col-span-6' : ''
          } bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-7 lg:p-9 flex flex-col justify-between`}
        >
          <div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg mb-7 w-fit">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Employee Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Invite / Request Access
              </button>
            </div>

            {mode === 'login' && (
              <>
                <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
                  Sign in to Sosapient CRM
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                  Centralized workspace for Admin, Sales Managers, Sales Executives, and HR.
                </p>

                <form onSubmit={handleLogin} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Company Email
                    </label>
                    <div className="relative">
                      <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        id="login-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@company.com"
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-slate-300 text-[#635BDB] focus:ring-[#635BDB]"
                      />
                      <span>Keep me signed in</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setForgotEmail(email);
                        setForgotNotice('');
                        setError('');
                      }}
                      className="text-xs font-medium text-[#635BDB] hover:underline whitespace-nowrap"
                    >
                      Forgot password?
                    </button>
                  </div>

                  {error && (
                    <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    {submitting ? 'Signing in...' : 'Sign In'}
                  </button>
                </form>
              </>
            )}

            {mode === 'register' && (
              <>
                <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
                  Admin-Controlled Registration
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                  Use an Admin invitation code for instant activation, or request standard access for Admin approval.
                </p>

                <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="reg-website">Leave empty</label>
                    <input
                      id="reg-website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-first-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        First Name
                      </label>
                      <input
                        id="reg-first-name"
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-last-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Last Name
                      </label>
                      <input
                        id="reg-last-name"
                        type="text"
                        required
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Company Email
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-mobile" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Mobile Number
                      </label>
                      <input
                        id="reg-mobile"
                        type="tel"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="+1 (415) 555-0199"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-invite-token" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Admin Invitation Code (optional)
                    </label>
                    <input
                      id="reg-invite-token"
                      type="text"
                      value={inviteToken}
                      onChange={(e) => setInviteToken(e.target.value)}
                      placeholder="e.g. VNT-A1B2C3D4E5F6 (leave blank to request Admin approval)"
                      className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Password (min 8 chars)
                      </label>
                      <input
                        id="reg-password"
                        type="password"
                        required
                        minLength={8}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-confirm-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Confirm Password
                      </label>
                      <input
                        id="reg-confirm-password"
                        type="password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>{submitting ? 'Submitting...' : inviteToken ? 'Activate Invited Account' : 'Request Internal Access'}</span>
                  </button>
                </form>
              </>
            )}

            {mode === 'forgot' && (
              <>
                <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
                  Reset Password
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                  Enter your internal company email to initiate an IT-verified password reset.
                </p>
                <form onSubmit={handleForgot} className="mt-6 space-y-4">
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="name@vantagecrm.internal"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
                  />
                  {forgotNotice && (
                    <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
                      {forgotNotice}
                    </div>
                  )}
                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-sm font-medium transition-colors"
                    >
                      Submit Reset Request
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('login')}
                      className="px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>

          <div className="mt-8 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#635BDB] shrink-0" aria-hidden="true" />
              <span>Role permissions are verified on every backend API request.</span>
            </div>
            {onNavigate && (
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/privacy');
                }}
                className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
              >
                Privacy Policy
              </a>
            )}
          </div>
        </section>

        {/* Right Demo Credentials Panel — visible only in dev or when VITE_SHOW_DEMO_CREDENTIALS=true */}
        {SHOW_DEMO_CREDENTIALS && (
          <section className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-7 lg:p-9 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC]">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Role-Based Testing Credentials (Dev / Preview Mode)</span>
              </div>
              <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100 mt-2">
                Test All Four Internal Roles
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Select any seeded account below to sign in immediately and verify role-scoped dashboards, data isolation, and permissions. Automatically hidden in production builds unless explicitly enabled.
              </p>

              <div className="mt-6 divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
                {DEMO_ACCOUNTS.map((acct) => (
                  <div
                    key={acct.email}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        <span>{acct.role}</span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                        <span className="font-normal text-slate-600 dark:text-slate-300">{acct.name}</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{acct.scope}</p>
                      <p className="text-xs font-mono text-slate-600 dark:text-slate-300 mt-1">
                        {acct.email} <span className="text-slate-400">/</span> {acct.pass}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => fillAndSignIn(acct)}
                      className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#635BDB] hover:text-[#635BDB] dark:hover:border-[#818CF8] dark:hover:text-[#A5B4FC] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
                    >
                      Sign in as {acct.role}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
              Additional Sales Executive test account: <span className="font-mono text-slate-700 dark:text-slate-300">priya.patel@vantagecrm.internal / Sales@123</span>
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
