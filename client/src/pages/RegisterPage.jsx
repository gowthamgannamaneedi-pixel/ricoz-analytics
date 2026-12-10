import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AlertCircle, ArrowRight, ArrowLeft, Loader2, Mail, CheckCircle2, RefreshCw, KeyRound, ShieldCheck, Eye, EyeOff, Check, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { evaluatePasswordStrength } from '../utils/passwordSecurity';
import ThemeToggle from '../components/ui/ThemeToggle';
import Logo from '../components/ui/Logo';

export default function RegisterPage() {
  const { register, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const queryEmail = new URLSearchParams(location.search).get('email') || '';

  // Mode: 'register' | 'verify'
  const [step, setStep] = useState(location.state?.verifyEmail ? 'verify' : 'register');

  const [formData, setFormData] = useState({
    name: location.state?.name || '',
    email: (location.state?.email || location.state?.verifyEmail || queryEmail || '').trim(),
    organization_name: '',
    password: '',
    confirmPassword: ''
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const passwordStrength = evaluatePasswordStrength(formData.password);

  // Sync pre-filled email if navigation state or query param changes
  useEffect(() => {
    const qEmail = new URLSearchParams(location.search).get('email') || '';
    const stateEmail = location.state?.email || location.state?.verifyEmail || '';
    const incomingEmail = (stateEmail || qEmail).trim();
    if (incomingEmail && (!formData.email || formData.email !== incomingEmail)) {
      setFormData((prev) => ({
        ...prev,
        email: incomingEmail
      }));
    }
  }, [location.search, location.state]);

  // 6 separate digits for OTP
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const inputRefs = useRef([]);

  const [error, setError] = useState('');
  const [errorData, setErrorData] = useState(null);
  const [infoMessage, setInfoMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // 60-second cooldown timer for resending OTP
  const [resendCountdown, setResendCountdown] = useState(60);

  // Timer interval effect
  useEffect(() => {
    let timer = null;
    if (step === 'verify' && resendCountdown > 0 && !isSuccess) {
      timer = setInterval(() => {
        setResendCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [step, resendCountdown, isSuccess]);

  // Focus the first empty OTP input when entering the verify step
  useEffect(() => {
    if (step === 'verify' && !isSuccess) {
      const firstEmptyIndex = otpDigits.findIndex((digit) => !digit);
      const targetIndex = firstEmptyIndex !== -1 ? firstEmptyIndex : 0;
      if (inputRefs.current[targetIndex]) {
        setTimeout(() => {
          inputRefs.current[targetIndex]?.focus();
        }, 100);
      }
    }
  }, [step, isSuccess]);

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
    if (error) {
      setError('');
      setErrorData(null);
    }
  };

  // Handle Form Registration
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      setError('Please enter your full name.');
      return;
    }

    if (!formData.email.trim()) {
      setError('Please enter a valid work email.');
      return;
    }

    if (!formData.organization_name.trim()) {
      setError('Please enter your company or organization name.');
      return;
    }

    if (!passwordStrength.isValid) {
      setError(passwordStrength.feedback || 'Please choose a stronger password. Weak passwords are not accepted.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    setError('');
    setErrorData(null);
    setInfoMessage('');

    try {
      const result = await register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        organization_name: formData.organization_name.trim(),
        password: formData.password
      });

      // Clear any previous OTP inputs and reset countdown
      setOtpDigits(['', '', '', '', '', '']);
      setStep('verify');
      if (result?.email_delivery && !result.email_delivery.success) {
        setError(result?.message || 'Your account was created, but we could not deliver the verification email. Please click Resend Code to try again.');
        setResendCountdown(0);
      } else {
        setResendCountdown(60);
        setInfoMessage(result?.message || 'A 6-digit verification code has been sent to your email.');
      }
    } catch (err) {
      if (err.data?.code === 'EMAIL_ALREADY_VERIFIED' || err.data?.isVerified) {
        setError('This email address is already verified and active. Please sign in directly.');
        setErrorData(err.data || { code: 'EMAIL_ALREADY_VERIFIED', isVerified: true });
      } else if (err.data?.code === 'EMAIL_ALREADY_EXISTS' && err.data?.isVerified === false) {
        setError('An unverified account already exists for this email. Click Verify account below to receive your verification code.');
        setErrorData(err.data || { code: 'EMAIL_ALREADY_EXISTS', isVerified: false, isExistingUnverified: true });
      } else {
        setError(err.message || 'Failed to create account.');
        setErrorData(err.data || null);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Handle explicit "Verify account" action
  const handleVerifyAccountAction = async () => {
    const cleanEmail = formData.email.trim();
    if (!cleanEmail) {
      setError('Please enter your work email address first.');
      return;
    }

    // Case A: Account already verified and active — redirect directly to sign in with guidance
    if (errorData?.code === 'EMAIL_ALREADY_VERIFIED' || errorData?.isVerified || (error && error.toLowerCase().includes('already verified'))) {
      navigate('/login', {
        state: {
          email: cleanEmail,
          message: 'This email address is already verified and active. Please sign in directly with your password.'
        }
      });
      return;
    }

    // Case B: Account exists but is unverified — verify with backend before navigating to OTP page
    setIsLoading(true);
    setError('');
    setInfoMessage('');

    try {
      const res = await resendOtp({ email: cleanEmail });
      if (res?.alreadyVerified) {
        navigate('/login', {
          state: {
            email: cleanEmail,
            message: 'This email address is already verified and active. Please sign in directly.'
          }
        });
        return;
      }

      if (res?.email_delivery && !res.email_delivery.success) {
        setError(res?.message || 'Failed to dispatch verification email. Please check your email configuration or click to retry.');
        return;
      }

      // Backend confirmed successful dispatch! Now show OTP entry page
      setOtpDigits(['', '', '', '', '', '']);
      setStep('verify');
      setResendCountdown(60);
      setInfoMessage(res?.message || `A fresh 6-digit verification code has been dispatched to ${cleanEmail}.`);
    } catch (err) {
      if (err.data?.code === 'EMAIL_ALREADY_VERIFIED' || err.data?.alreadyVerified) {
        navigate('/login', {
          state: {
            email: cleanEmail,
            message: 'This account is already verified and active. Please sign in directly.'
          }
        });
      } else if (err.status === 429 || err.data?.code === 'RATE_LIMITED') {
        setError(err.message || 'A verification code was recently sent. Please wait before requesting another.');
      } else {
        setError(err.message || 'Failed to send verification code. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // OTP Input Handlers
  const handleDigitChange = (index, value) => {
    // Only accept numeric input
    const cleanValue = value.replace(/\D/g, '');
    if (!cleanValue && value !== '') return;

    const newDigits = [...otpDigits];

    if (cleanValue.length > 1) {
      // User pasted or typed multiple digits
      const digitsArr = cleanValue.slice(0, 6).split('');
      for (let i = 0; i < 6; i++) {
        newDigits[i] = digitsArr[i] || '';
      }
      setOtpDigits(newDigits);
      const nextIdx = Math.min(digitsArr.length, 5);
      inputRefs.current[nextIdx]?.focus();
    } else {
      newDigits[index] = cleanValue;
      setOtpDigits(newDigits);

      if (cleanValue && index < 5) {
        inputRefs.current[index + 1]?.focus();
      }
    }

    if (error) setError('');
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (!otpDigits[index] && index > 0) {
        const newDigits = [...otpDigits];
        newDigits[index - 1] = '';
        setOtpDigits(newDigits);
        inputRefs.current[index - 1]?.focus();
      } else if (otpDigits[index]) {
        const newDigits = [...otpDigits];
        newDigits[index] = '';
        setOtpDigits(newDigits);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pastedData) return;

    const newDigits = [...otpDigits];
    for (let i = 0; i < 6; i++) {
      newDigits[i] = pastedData[i] || '';
    }
    setOtpDigits(newDigits);

    const targetIndex = Math.min(pastedData.length, 5);
    inputRefs.current[targetIndex]?.focus();
    if (error) setError('');
  };

  // Verify OTP submission
  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();

    const otpCode = otpDigits.join('');
    if (otpCode.length !== 6) {
      setError('Please enter all 6 digits of your verification code.');
      return;
    }

    setIsVerifying(true);
    setError('');
    setInfoMessage('');

    try {
      await verifyOtp({
        email: formData.email.trim(),
        otp: otpCode
      });

      setIsSuccess(true);

      // Redirect to login with success state after brief feedback delay
      setTimeout(() => {
        navigate('/login', {
          replace: true,
          state: {
            message: 'Email verified successfully! You can now sign in with your credentials.'
          }
        });
      }, 1500);
    } catch (err) {
      setError(err.message || 'Invalid or expired verification code. Please try again.');
    } finally {
      setIsVerifying(false);
    }
  };

  // Resend OTP handler
  const handleResendOtp = async () => {
    if (resendCountdown > 0 || isResending) return;

    setIsResending(true);
    setError('');
    setInfoMessage('');

    try {
      const res = await resendOtp({ email: formData.email.trim() });
      if (res?.alreadyVerified) {
        setIsSuccess(true);
        setInfoMessage('Your email address is already verified! Redirecting to sign in...');
        setTimeout(() => {
          navigate('/login', {
            replace: true,
            state: { message: 'Your email address is already verified. Please sign in.' }
          });
        }, 1500);
        return;
      }
      if (res?.email_delivery && !res.email_delivery.success) {
        setError(res?.message || 'Failed to dispatch verification email. Please click Resend Code to try again.');
        setResendCountdown(0);
      } else {
        setResendCountdown(60);
        setInfoMessage(res?.message || 'A new 6-digit verification code has been sent to your email.');
        setOtpDigits(['', '', '', '', '', '']);
        inputRefs.current[0]?.focus();
      }
    } catch (err) {
      setError(err.message || 'Failed to resend verification code. Please click Resend Code to try again.');
      setResendCountdown(0);
    } finally {
      setIsResending(false);
    }
  };

  const isOtpComplete = otpDigits.every((d) => d.length === 1);

  return (
    <div className="relative min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] text-[#0F172A] dark:text-slate-100 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans transition-colors duration-200">
      {/* Top Right Theme Toggle */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <ThemeToggle />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        {/* Brand Header */}
        <div className="flex flex-col items-center justify-center gap-3 mb-6">
          <Logo size="2xl" linkTo="/" />
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 font-mono">
              Analytics Workspace
            </span>
            <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
              ENTERPRISE
            </span>
          </div>
        </div>

        {/* STEP 1: Registration Form */}
        {step === 'register' && (
          <>
            <div className="text-center mb-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                Create Enterprise Account
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Start your 14-day free trial. Full enterprise admin access with isolated workspace.
              </p>
            </div>

            {/* Trial Banner */}
            <div className="mb-4 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-gradient-to-r from-rose-50 to-pink-50 dark:from-rose-950/30 dark:to-pink-950/30 p-3.5 shadow-2xs">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">14-Day Free Enterprise Trial</p>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5 text-[11px]">
                    No credit card required. A completely isolated, secure tenant workspace is provisioned instantly.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-5">
              {error && (
                <div className="rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 p-3.5 text-xs text-rose-800 dark:text-rose-200 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                    <span className="font-medium leading-relaxed">{error}</span>
                  </div>

                  {/* Contextual actions if email already exists or is unverified */}
                  {(error.toLowerCase().includes('already exists') || error.toLowerCase().includes('already verified') || errorData?.code === 'EMAIL_ALREADY_VERIFIED' || errorData?.isVerified || errorData?.isExistingUnverified) && (
                    <div className="pt-2 flex flex-wrap items-center gap-3 border-t border-rose-200/60 dark:border-rose-800/60 text-[11px]">
                      <Link
                        to="/login"
                        state={{ email: formData.email }}
                        id="already-verified-signin-btn"
                        className="font-semibold text-rose-700 dark:text-rose-300 hover:underline flex items-center gap-1"
                      >
                        Sign in to account &rarr;
                      </Link>
                      <Link
                        to="/forgot-password"
                        state={{ email: formData.email }}
                        id="already-verified-reset-btn"
                        className="text-slate-600 dark:text-slate-400 hover:underline"
                      >
                        Reset password
                      </Link>
                      <button
                        type="button"
                        id="verify-account-action-btn"
                        onClick={handleVerifyAccountAction}
                        disabled={isLoading}
                        className="font-semibold text-rose-700 dark:text-rose-300 hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        {isLoading && <Loader2 className="w-3 h-3 animate-spin" />}
                        <span>Verify account &rarr;</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="name">
                    Full Name
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    required
                    placeholder="Aarav Sharma"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 transition hover:border-slate-300 dark:hover:border-slate-600 focus:border-rose-600 focus:outline-none focus:ring-1 focus:ring-rose-600 shadow-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="organization_name">
                    Company / Organization Name
                  </label>
                  <input
                    id="organization_name"
                    name="organization_name"
                    type="text"
                    required
                    placeholder="Acme Analytics Corp"
                    value={formData.organization_name}
                    onChange={handleChange}
                    className="w-full h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 transition hover:border-slate-300 dark:hover:border-slate-600 focus:border-rose-600 focus:outline-none focus:ring-1 focus:ring-rose-600 shadow-xs"
                  />
                </div>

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
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="password">
                    Password (min. 8 characters)
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      placeholder="••••••••"
                      value={formData.password}
                      onChange={handleChange}
                      className="w-full h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-4 pr-11 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 transition hover:border-slate-300 dark:hover:border-slate-600 focus:border-rose-600 focus:outline-none focus:ring-1 focus:ring-rose-600 shadow-xs"
                    />
                    <button
                      type="button"
                      id="toggle-register-password-visibility"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer focus:outline-none"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  {/* Real-time Password Strength Meter & Guidance */}
                  {formData.password.length > 0 && (
                    <div className="mt-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-2.5 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-600 dark:text-slate-400 text-[11px]">
                          Password Strength:
                        </span>
                        <span
                          id="password-strength-badge"
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                            passwordStrength.strength === 'weak'
                              ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                              : passwordStrength.strength === 'moderate'
                              ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                              : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          }`}
                        >
                          {passwordStrength.strength}
                        </span>
                      </div>

                      {/* 3-Bar Visual Indicator */}
                      <div className="grid grid-cols-3 gap-1.5 h-1.5">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            passwordStrength.strength === 'weak'
                              ? 'bg-rose-500'
                              : passwordStrength.strength === 'moderate'
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                        />
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            passwordStrength.strength === 'moderate'
                              ? 'bg-amber-500'
                              : passwordStrength.strength === 'strong'
                              ? 'bg-emerald-500'
                              : 'bg-slate-200 dark:bg-slate-700'
                          }`}
                        />
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            passwordStrength.strength === 'strong'
                              ? 'bg-emerald-500'
                              : 'bg-slate-200 dark:bg-slate-700'
                          }`}
                        />
                      </div>

                      {/* Concise Requirements Guidance */}
                      <div className="pt-1 space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <div className={`flex items-center gap-1.5 ${passwordStrength.requirements.minLength ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}`}>
                          {passwordStrength.requirements.minLength ? <Check className="w-3 h-3 shrink-0" /> : <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-600 mx-0.5" />}
                          <span>At least 8 characters</span>
                        </div>
                        <div className={`flex items-center gap-1.5 ${passwordStrength.requirements.hasUpper && passwordStrength.requirements.hasLower ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}`}>
                          {passwordStrength.requirements.hasUpper && passwordStrength.requirements.hasLower ? <Check className="w-3 h-3 shrink-0" /> : <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-600 mx-0.5" />}
                          <span>Uppercase & lowercase letters</span>
                        </div>
                        <div className={`flex items-center gap-1.5 ${passwordStrength.requirements.hasNumber ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}`}>
                          {passwordStrength.requirements.hasNumber ? <Check className="w-3 h-3 shrink-0" /> : <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-600 mx-0.5" />}
                          <span>At least one number (0-9)</span>
                        </div>
                        <div className={`flex items-center gap-1.5 ${passwordStrength.requirements.hasSymbol ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}`}>
                          {passwordStrength.requirements.hasSymbol ? <Check className="w-3 h-3 shrink-0" /> : <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-600 mx-0.5" />}
                          <span>At least one symbol (!@#$%^&*)</span>
                        </div>
                        {!passwordStrength.requirements.notPredictable && (
                          <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-medium">
                            <X className="w-3 h-3 shrink-0" />
                            <span>Avoid common words or predictable patterns</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="confirmPassword">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      placeholder="••••••••"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      className="w-full h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-4 pr-11 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 transition hover:border-slate-300 dark:hover:border-slate-600 focus:border-rose-600 focus:outline-none focus:ring-1 focus:ring-rose-600 shadow-xs"
                    />
                    <button
                      type="button"
                      id="toggle-register-confirm-password-visibility"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer focus:outline-none"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {formData.confirmPassword.length > 0 && (
                    <div className="mt-1">
                      {formData.password === formData.confirmPassword ? (
                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <Check className="w-3 h-3" /> Passwords match
                        </p>
                      ) : (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1">
                          <X className="w-3 h-3" /> Passwords do not match
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={
                    isLoading ||
                    !passwordStrength.isValid ||
                    formData.password !== formData.confirmPassword ||
                    !formData.name.trim() ||
                    !formData.email.trim() ||
                    !formData.organization_name.trim()
                  }
                  id="register-submit-btn"
                  className="w-full h-12 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 via-rose-600 to-[#E11D48] hover:from-rose-700 hover:to-[#BE123C] active:scale-[0.98] px-6 text-[15px] font-semibold text-white shadow-md shadow-rose-600/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-2 cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Creating Account...</span>
                    </>
                  ) : (
                    <>
                      <span>Register</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                Already have credentials?{' '}
                <Link to="/login" className="font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 transition">
                  Sign in
                </Link>
              </div>
            </div>
          </>
        )}

        {/* STEP 2: OTP Email Verification Screen */}
        {step === 'verify' && (
          <>
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/50 mb-3 shadow-xs">
                <KeyRound className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                Verify your email
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
                We've sent a 6-digit code to your email address:
              </p>
              <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-medium text-slate-800 dark:text-slate-200">
                <Mail className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>{formData.email}</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-5">
              {/* Success Notification */}
              {isSuccess && (
                <div className="flex items-center gap-3 rounded-lg border border-emerald-200 dark:border-emerald-850 bg-emerald-50 dark:bg-emerald-950/50 p-4 text-xs text-emerald-800 dark:text-emerald-300 animate-in fade-in">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <p className="font-bold text-emerald-900 dark:text-emerald-200">Email verified successfully!</p>
                    <p className="text-emerald-700 dark:text-emerald-400 text-[11px] mt-0.5">Redirecting you to sign in...</p>
                  </div>
                </div>
              )}

              {/* Informational Notification */}
              {infoMessage && !error && !isSuccess && (
                <div className="flex items-start gap-2.5 rounded-lg border border-rose-100 dark:border-rose-900/50 bg-rose-50/80 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-300">
                  <Mail className="h-4 w-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                  <span>{infoMessage}</span>
                </div>
              )}

              {/* Error Notification */}
              {error && !isSuccess && (
                <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                  <span className="font-medium">{error}</span>
                </div>
              )}

              {!isSuccess && (
                <form onSubmit={handleVerifyOtp} className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5 text-center">
                      Enter 6-Digit Verification Code
                    </label>

                    {/* 6 Separate OTP Input Boxes */}
                    <div 
                      className="grid grid-cols-6 gap-2 sm:gap-2.5 justify-center max-w-sm mx-auto"
                      onPaste={handlePaste}
                    >
                      {otpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => (inputRefs.current[idx] = el)}
                          type="text"
                          inputMode="numeric"
                          autoComplete={idx === 0 ? "one-time-code" : "off"}
                          pattern="[0-9]*"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleDigitChange(idx, e.target.value)}
                          onKeyDown={(e) => handleKeyDown(idx, e)}
                          id={`otp-input-${idx}`}
                          className="h-12 w-full text-center font-mono text-lg font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 transition hover:border-slate-300 dark:hover:border-slate-600 focus:border-rose-600 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-600/20"
                          disabled={isVerifying || isSuccess}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Verify OTP Button */}
                  <button
                    type="submit"
                    disabled={!isOtpComplete || isVerifying || isSuccess}
                    id="verify-otp-btn"
                    className="w-full h-12 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 via-rose-600 to-[#E11D48] hover:from-rose-700 hover:to-[#BE123C] active:scale-[0.98] px-6 text-[15px] font-semibold text-white shadow-md shadow-rose-600/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isVerifying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Verifying Code...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        <span>Verify OTP</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Resend OTP & Change Email Controls */}
              {!isSuccess && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Didn't receive the code?</span>
                    {resendCountdown > 0 ? (
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded font-medium">
                        Resend in {resendCountdown}s
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResendOtp}
                        disabled={isResending}
                        id="resend-otp-btn"
                        className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 transition disabled:opacity-50 cursor-pointer"
                      >
                        {isResending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        <span>Resend OTP</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-50 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setInfoMessage('');
                        setStep('register');
                      }}
                      className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Edit registration details</span>
                    </button>

                    <Link to="/login" className="font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 transition">
                      Sign in
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Security Tag */}
        <p className="mt-6 text-center font-mono text-[11px] text-slate-400 dark:text-slate-500">
          TLS 1.3 End-to-End Encrypted Session · Standalone Production Auth
        </p>

        {/* Compliance & Privacy Links (Google Play Requirement) */}
        <div className="mt-4 flex items-center justify-center gap-4 text-xs text-slate-500 dark:text-slate-400">
          <Link to="/privacy" className="hover:text-rose-600 dark:hover:text-rose-400 transition underline underline-offset-2">
            Privacy Policy
          </Link>
          <span>•</span>
          <Link to="/delete-account" className="hover:text-rose-600 dark:hover:text-rose-400 transition underline underline-offset-2">
            Account Deletion
          </Link>
        </div>
      </div>
    </div>
  );
}
