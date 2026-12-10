import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Lock, Mail, AlertCircle, CheckCircle2, ArrowRight, Loader2, KeyRound, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from '../components/ui/ThemeToggle';
import Logo from '../components/ui/Logo';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(
    location.state?.sessionExpired 
      ? 'Your session has expired. Please sign in again.' 
      : ''
  );
  const [successMessage, setSuccessMessage] = useState(location.state?.message || '');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [unregisteredEmail, setUnregisteredEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Development-only authentication helper (strictly disabled in production)
  const isDevAuthEnabled = Boolean(
    import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEV_AUTH === 'true'
  );

  const from = location.state?.from?.pathname || '/dashboard';

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
    if (error) setError('');
    if (unverifiedEmail) setUnverifiedEmail('');
    if (unregisteredEmail) setUnregisteredEmail('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      setError('Please enter both work email and password.');
      return;
    }

    setIsLoading(true);
    setError('');
    setSuccessMessage('');
    setUnverifiedEmail('');
    setUnregisteredEmail('');

    try {
      await login({
        email: formData.email,
        password: formData.password
      });
      navigate(from, { replace: true });
    } catch (err) {
      const errMsg = err.message || 'Invalid email or password.';
      const errCode = err.data?.error?.code || err.data?.code;

      if (err.statusCode === 402 || err.data?.requiresSubscription) {
        navigate('/billing', { state: { trialExpired: true, email: formData.email } });
        return;
      }

      // Check unregistered account first
      const isUnregistered = 
        errCode === 'ACCOUNT_NOT_FOUND' || 
        err.data?.suggestRegister === true || 
        err.data?.requiresRegistration === true || 
        errMsg.toLowerCase().includes('no account found') ||
        errMsg.toLowerCase().includes('please register');

      if (isUnregistered) {
        setUnregisteredEmail(err.data?.email || formData.email.trim());
        setError('');
        return;
      }

      // Check unverified account only if account exists
      const isUnverified = 
        errCode === 'EMAIL_NOT_VERIFIED' || 
        err.data?.requiresVerification === true || 
        (errMsg.toLowerCase().includes('verify your email') && !errMsg.toLowerCase().includes('no account'));

      if (isUnverified) {
        setUnverifiedEmail(err.data?.email || formData.email.trim());
        setError('');
        return;
      }

      // Standard error (e.g. INVALID_CREDENTIALS / incorrect password)
      setError(errMsg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div 
      className="relative min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] text-[#0F172A] dark:text-slate-100 flex flex-col justify-center px-4 sm:px-6 lg:px-8 font-sans transition-colors duration-200"
      style={{
        paddingTop: 'max(env(safe-area-inset-top), 1.5rem)',
        paddingBottom: 'max(env(safe-area-inset-bottom), 1.5rem)'
      }}
    >
      {/* Top Right Theme Toggle */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <ThemeToggle />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md my-auto">
        {/* Brand Header */}
        <div className="flex flex-col items-center justify-center gap-1.5 mb-6 text-center">
          <Logo size="md" linkTo="/login" className="max-w-[220px] justify-center" />
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-2">
            Sign in to Workspace
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Enterprise decision intelligence & telemetry console
          </p>
        </div>

        {/* Form Card (Crisp Enterprise Surface) */}
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-7 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
          {unregisteredEmail ? (
            <div className="rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/40 p-4 text-xs text-blue-900 dark:text-blue-200 space-y-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="font-bold">No Account Found</span>
              </div>
              <p className="text-xs text-blue-800 dark:text-blue-300">
                No account found. Please register to create your workspace.
              </p>
              <div>
                <button
                  type="button"
                  id="register-redirect-btn"
                  onClick={() => navigate(`/register?email=${encodeURIComponent(unregisteredEmail)}`, { state: { email: unregisteredEmail } })}
                  className="w-full inline-flex items-center justify-center gap-2 h-12 px-6 text-[14px] font-semibold rounded-xl bg-gradient-to-r from-rose-600 via-rose-600 to-[#E11D48] hover:from-rose-700 hover:to-[#BE123C] active:scale-[0.98] text-white transition-all shadow-md shadow-rose-600/25 cursor-pointer"
                >
                  <span>Register to Create Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : unverifiedEmail ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                <span className="font-bold">Email Verification Required</span>
              </div>
              <p className="text-[11px] text-amber-800">
                Please verify your email address to access your workspace.
              </p>
              <div>
                <Link
                  to="/auth/verify-email"
                  state={{ email: unverifiedEmail }}
                  className="inline-flex items-center font-semibold text-rose-600 hover:text-rose-700 underline py-1"
                >
                  Enter Verification Code / Resend &rarr;
                </Link>
              </div>
            </div>
          ) : error ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span className="font-medium">{error}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="email">
                Work Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="name@company.com"
                value={formData.email}
                onChange={handleChange}
                className="w-full h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 transition hover:border-slate-300 dark:hover:border-slate-600 focus:border-rose-600 focus:outline-none focus:ring-1 focus:ring-rose-600 shadow-xs"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="password">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:underline transition py-1"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-4 pr-11 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 transition hover:border-slate-300 dark:hover:border-slate-600 focus:border-rose-600 focus:outline-none focus:ring-1 focus:ring-rose-600 shadow-xs"
                />
                <button
                  type="button"
                  id="toggle-login-password-visibility"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer focus:outline-none"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              id="login-submit-btn"
              className="w-full h-12 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 via-rose-600 to-[#E11D48] hover:from-rose-700 hover:to-[#BE123C] active:scale-[0.98] px-6 text-[15px] font-semibold text-white shadow-md shadow-rose-600/25 transition-all disabled:opacity-50 mt-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Development-Only Test Credentials Helper (Guarded by VITE_ENABLE_DEV_AUTH) */}
          {isDevAuthEnabled && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 mb-1.5 font-mono">
                [DEV ONLY] Pre-fill Test Credentials:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => setFormData({ email: 'admin@ricoz.test', password: 'admin123' })}
                  className="py-1 px-2 text-[10px] font-bold rounded bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 hover:bg-purple-100 dark:hover:bg-purple-900/40 transition cursor-pointer"
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ email: 'manager@ricoz.test', password: 'manager123' })}
                  className="py-1 px-2 text-[10px] font-bold rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition cursor-pointer"
                >
                  Manager
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ email: 'analyst@ricoz.test', password: 'analyst123' })}
                  className="py-1 px-2 text-[10px] font-bold rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition cursor-pointer"
                >
                  Analyst
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ email: 'viewer@ricoz.test', password: 'viewer123' })}
                  className="py-1 px-2 text-[10px] font-bold rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                >
                  Viewer
                </button>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
            <div>
              New to RicozAnalytics?{' '}
              <Link to="/onboarding" className="font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 transition">
                Explore Onboarding & Features
              </Link>
            </div>
            <div>
              Need an enterprise account?{' '}
              <Link to="/onboarding?mode=register" className="font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 transition">
                Create Workspace
              </Link>
            </div>
          </div>
        </div>

        {/* Security Tag */}
        <p className="mt-6 text-center font-mono text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-wider">
          SOC 2 Type II Certified • 256-Bit TLS Encryption
        </p>

        {/* Compliance & Privacy Links (Google Play Requirement) */}
        <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link to="/privacy" className="py-2.5 px-3 hover:text-rose-600 dark:hover:text-rose-400 transition underline underline-offset-2">
            Privacy Policy
          </Link>
          <span>•</span>
          <Link to="/delete-account" className="py-2.5 px-3 hover:text-rose-600 dark:hover:text-rose-400 transition underline underline-offset-2">
            Account Deletion
          </Link>
        </div>
      </div>
    </div>
  );
}
