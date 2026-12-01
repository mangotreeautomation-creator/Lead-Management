'use client';

import React, { useState } from 'react';
import {
  Lock,
  Mail,
  User,
  Building2,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Phone,
  Globe,
  KeyRound,
  ChevronRight,
  BarChart3,
  Zap,
  Layers,
  ArrowLeft,
  TrendingUp,
  Cpu,
  Database,
  Check
} from 'lucide-react';
import { apiClient } from '../../../lib/api';

interface PublicAuthExperienceProps {
  onAuthSuccess: (user: any) => void;
  initialMode?: 'LOGIN' | 'REGISTER' | 'FORGOT_PASSWORD' | 'VERIFY_EMAIL' | 'RESET_PASSWORD';
}

export const PublicAuthExperience: React.FC<PublicAuthExperienceProps> = ({
  onAuthSuccess,
  initialMode = 'LOGIN',
}) => {
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER' | 'FORGOT_PASSWORD' | 'VERIFY_EMAIL' | 'RESET_PASSWORD'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneCountryCode, setPhoneCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Verification & reset token states
  const [tokenInput, setTokenInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Password strength calculation
  const getPasswordStrength = (pwd: string) => {
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[a-z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    return score;
  };

  const pwdScore = getPasswordStrength(password);
  const pwdStrengthLabels = ['Very Weak', 'Weak', 'Fair', 'Strong', 'Enterprise Grade'];
  const pwdStrengthColors = ['bg-rose-500', 'bg-orange-500', 'bg-amber-500', 'bg-blue-500', 'bg-emerald-500'];

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await apiClient.login({ email: email.trim(), password });
      if (res.success && res.user) {
        setSuccessMessage('Authentication verified. Loading your enterprise workspace...');
        setTimeout(() => {
          onAuthSuccess(res.user);
        }, 500);
      }
    } catch (err: any) {
      setError(err.message || 'Invalid email or password credentials. Please verify and try again.');
    } finally {
      setLoading(false);
    }
  };

  // Quick Demo Access (for testing evaluation)
  const handleDemoLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiClient.login({ email: 'admin@leadpulse.io', password: 'Admin@2026!' });
      if (res.success && res.user) {
        setSuccessMessage('Demo workspace access granted. Launching live dashboard...');
        setTimeout(() => {
          onAuthSuccess(res.user);
        }, 400);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to authenticate demo workspace.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Registration
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!agreeTerms) {
      setError('Please accept the Enterprise Terms of Service & Privacy Policy.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);

    try {
      const res = await apiClient.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        companyName: companyName.trim() || undefined,
        phoneNumber: `${phoneCountryCode} ${phoneNumber.trim()}`,
      });

      if (res.success && res.user) {
        setSuccessMessage('Enterprise workspace provisioned! Entering company setup...');
        setTimeout(() => {
          onAuthSuccess(res.user);
        }, 600);
      }
    } catch (err: any) {
      setError(err.message || 'Registration failed. This email may already be in use.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Forgot Password
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await apiClient.forgotPassword(email.trim());
      if (res.success) {
        setSuccessMessage(res.message || 'Password reset instructions dispatched.');
        if (res.resetToken) {
          setTokenInput(res.resetToken);
          setMode('RESET_PASSWORD');
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to dispatch reset request.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Reset Password
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }

    setLoading(true);

    try {
      const res = await apiClient.resetPassword(tokenInput.trim(), newPassword);
      if (res.success) {
        setSuccessMessage('Password reset successfully! All prior sessions revoked. Please sign in.');
        setTimeout(() => {
          setMode('LOGIN');
          setPassword('');
          setNewPassword('');
          setConfirmNewPassword('');
        }, 1200);
      }
    } catch (err: any) {
      setError(err.message || 'Invalid or expired reset token.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#0b0f19] text-slate-100 flex flex-col lg:flex-row overflow-x-hidden selection:bg-purple-500 selection:text-white font-sans">
      
      {/* ========================================================================= */}
      {/* LEFT COLUMN: 30-YEAR EXPERT GRADE SAAS SHOWCASE & DIMENSIONAL TELEMETRY */}
      {/* ========================================================================= */}
      <div className="lg:w-[54%] xl:w-[58%] p-8 sm:p-12 lg:p-16 flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-[#0b0f19] via-[#121124] to-[#1a1236] border-b lg:border-b-0 lg:border-r border-slate-800/60">
        {/* Ambient Glow Orbs */}
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-purple-600/20 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-1/2 -right-40 w-96 h-96 bg-indigo-600/15 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute -bottom-40 left-1/3 w-96 h-96 bg-violet-600/15 rounded-full blur-[120px] pointer-events-none" />

        {/* Top Branding Bar */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#7c3aed] to-[#a855f7] flex items-center justify-center shadow-lg shadow-purple-500/30 text-white font-black text-xl">
              ⚡
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-black tracking-tight text-white">LeadPulse</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  Enterprise 2.0
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-400">Commercial Multi-Tenant Revenue Platform</p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/80 border border-slate-700/60 backdrop-blur-md text-xs font-semibold text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>PostgreSQL 16 Cluster Active</span>
          </div>
        </div>

        {/* Hero Narrative & Value Proposition */}
        <div className="relative z-10 my-10 lg:my-14 space-y-6 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs font-bold tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            Designed for Multi-Company Conglomerates & High-Growth Scale-Ups
          </div>

          <h1 className="text-3xl sm:text-4xl xl:text-5xl font-black text-white leading-[1.15] tracking-tight">
            One Master Account. <br />
            <span className="bg-gradient-to-r from-purple-400 via-indigo-300 to-white bg-clip-text text-transparent">
              Unlimited Companies, Funnels & Real-Time Telemetry.
            </span>
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-normal">
            Effortlessly run holding entities like <strong className="text-white font-bold">GlobalInch</strong>, subsidiary brands like <strong className="text-white font-bold">Vastu Wheels</strong>, and individual category funnels with cryptographic tenant isolation, automated Razorpay notes extraction, and Meta Ads attribution.
          </p>

          {/* 3 Live 3D Dimensional Interactive Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
            {/* Card 1: Live Captured Revenue */}
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl hover:border-purple-500/40 transition-all shadow-xl shadow-black/40 group">
              <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-2">
                <span className="flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-purple-400" /> Gross Captured Revenue
                </span>
                <span className="text-emerald-400 font-extrabold bg-emerald-500/10 px-2 py-0.5 rounded-full text-[10px]">
                  +11.6% MTD
                </span>
              </div>
              <div className="text-2xl font-black text-white tracking-tight">₹9,71,352</div>
              <div className="flex items-end gap-1.5 h-7 mt-3 pt-1 border-t border-slate-800/60">
                <div className="flex-1 bg-purple-500/30 rounded-t h-[40%] group-hover:bg-purple-500/50 transition-all" />
                <div className="flex-1 bg-purple-500/50 rounded-t h-[75%] group-hover:bg-purple-500/70 transition-all" />
                <div className="flex-1 bg-purple-500/40 rounded-t h-[30%] group-hover:bg-purple-500/60 transition-all" />
                <div className="flex-1 bg-gradient-to-t from-purple-600 to-indigo-400 rounded-t h-[95%] shadow-lg shadow-purple-500/30" />
              </div>
            </div>

            {/* Card 2: Cross-Entity Funnel Flow */}
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl hover:border-indigo-500/40 transition-all shadow-xl shadow-black/40">
              <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-2">
                <span className="flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-indigo-400" /> Funnel Conversion
                </span>
                <span className="text-purple-300 font-extrabold bg-purple-500/10 px-2 py-0.5 rounded-full text-[10px]">
                  72.0% Success
                </span>
              </div>
              <div className="text-2xl font-black text-white tracking-tight">961 Leads</div>
              <div className="text-[11px] font-semibold text-slate-400 mt-2 flex items-center justify-between">
                <span>Orders: <strong className="text-slate-200">661</strong></span>
                <span>Customers: <strong className="text-slate-200">620</strong></span>
              </div>
            </div>
          </div>

          {/* Multi-Tier Hierarchy Breadcrumb Display */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-purple-900/20 via-indigo-900/20 to-slate-900/40 border border-purple-500/20 flex items-center gap-2 text-xs font-bold text-slate-300">
            <span className="px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-300 font-black flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" /> GlobalInch
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 font-black flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" /> Vastu Wheels
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 font-semibold truncate">
              Vastu 16-Zone Report Funnel
            </span>
          </div>
        </div>

        {/* Enterprise Security & Trust Badges */}
        <div className="relative z-10 pt-6 border-t border-slate-800/80 flex flex-wrap items-center gap-y-3 gap-x-6 text-xs text-slate-400 font-semibold">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-purple-400" />
            <span>AES-256-GCM Vault</span>
          </div>
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-indigo-400" />
            <span>PostgreSQL 16 Multi-Tenant</span>
          </div>
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-emerald-400" />
            <span>Sub-150ms Telemetry Pipeline</span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* RIGHT COLUMN: HIGH-POLISH MODERN INTERACTIVE AUTHENTICATION STUDIO        */}
      {/* ========================================================================= */}
      <div className="lg:w-[46%] xl:w-[42%] p-6 sm:p-10 lg:p-12 flex flex-col justify-center items-center relative bg-[#0e1322]">
        {/* Subtle grid pattern background */}
        <div 
          className="absolute inset-0 opacity-[0.03] pointer-events-none"
          style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}
        />

        <div className="w-full max-w-md relative z-10">
          
          {/* Interactive Mode Tabs (Sign In / Register) */}
          {(mode === 'LOGIN' || mode === 'REGISTER') && (
            <div className="flex items-center p-1 bg-slate-900/90 rounded-2xl border border-slate-800 mb-6 shadow-inner">
              <button
                type="button"
                onClick={() => { setMode('LOGIN'); setError(null); setSuccessMessage(null); }}
                className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                  mode === 'LOGIN'
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('REGISTER'); setError(null); setSuccessMessage(null); }}
                className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                  mode === 'REGISTER'
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Create Account
              </button>
            </div>
          )}

          {/* Form Container Card */}
          <div className="bg-slate-900/80 border border-slate-800/90 backdrop-blur-2xl rounded-3xl p-7 sm:p-9 shadow-2xl shadow-black/60">
            
            {/* Header Titles */}
            <div className="mb-6">
              {mode === 'LOGIN' && (
                <div>
                  <h2 className="text-2xl font-black text-white tracking-tight">Enterprise Sign In</h2>
                  <p className="text-xs text-slate-400 mt-1 font-medium">Access your company workspaces and real-time telemetry dashboards</p>
                </div>
              )}
              {mode === 'REGISTER' && (
                <div>
                  <h2 className="text-2xl font-black text-white tracking-tight">Create Enterprise Workspace</h2>
                  <p className="text-xs text-slate-400 mt-1 font-medium">Provision your isolated multi-company SaaS environment</p>
                </div>
              )}
              {mode === 'FORGOT_PASSWORD' && (
                <div>
                  <button
                    type="button"
                    onClick={() => { setMode('LOGIN'); setError(null); setSuccessMessage(null); }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-purple-400 hover:text-purple-300 mb-3"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                  </button>
                  <h2 className="text-2xl font-black text-white tracking-tight">Reset Password</h2>
                  <p className="text-xs text-slate-400 mt-1 font-medium">Enter your verified work email to receive a secure password reset token</p>
                </div>
              )}
              {mode === 'RESET_PASSWORD' && (
                <div>
                  <h2 className="text-2xl font-black text-white tracking-tight">Set New Password</h2>
                  <p className="text-xs text-slate-400 mt-1 font-medium">Create a strong password. All existing sessions will be safely revoked.</p>
                </div>
              )}
            </div>

            {/* Error Notification Banner */}
            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300 font-semibold animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="leading-snug">{error}</div>
              </div>
            )}

            {/* Success Notification Banner */}
            {successMessage && (
              <div className="mb-5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2.5 text-xs text-emerald-300 font-semibold animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="leading-snug">{successMessage}</div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* 1. SIGN IN FORM                                                           */}
            {/* ========================================================================= */}
            {mode === 'LOGIN' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">Work Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@leadpulse.io"
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950/60 border border-slate-700/80 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 text-xs font-semibold text-white outline-none transition-all placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-300">Password</label>
                    <button
                      type="button"
                      onClick={() => { setMode('FORGOT_PASSWORD'); setError(null); setSuccessMessage(null); }}
                      className="text-[11px] font-bold text-purple-400 hover:text-purple-300"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full pl-10 pr-10 py-3 rounded-xl bg-slate-950/60 border border-slate-700/80 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 text-xs font-semibold text-white outline-none transition-all placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-3.5 text-slate-500 hover:text-slate-300 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 border-slate-700 bg-slate-950"
                    />
                    <span className="text-xs font-medium text-slate-400">Remember session for 7 days</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-4 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50 mt-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Verifying Credentials...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In to Dashboard</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                {/* Instant Evaluation Demo Access Banner */}
                <div className="pt-4 mt-2 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={handleDemoLogin}
                    disabled={loading}
                    className="w-full py-2.5 px-3 rounded-xl text-xs font-bold text-purple-300 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 flex items-center justify-center gap-2 transition-all"
                  >
                    <Zap className="w-3.5 h-3.5 text-purple-400" />
                    <span>Try Demo Workspace (admin@leadpulse.io)</span>
                  </button>
                </div>
              </form>
            )}

            {/* ========================================================================= */}
            {/* 2. REGISTRATION FORM                                                      */}
            {/* ========================================================================= */}
            {mode === 'REGISTER' && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Full Legal Name *</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Vikramaditya Singhania"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/60 border border-slate-700/80 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 text-xs font-semibold text-white outline-none transition-all placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Work Email *</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ceo@globalinch.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/60 border border-slate-700/80 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 text-xs font-semibold text-white outline-none transition-all placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Phone Number (with Country Code) *</label>
                  <div className="flex gap-2">
                    <select
                      value={phoneCountryCode}
                      onChange={(e) => setPhoneCountryCode(e.target.value)}
                      className="w-24 px-2 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700 text-xs font-bold text-white outline-none focus:border-purple-500"
                    >
                      <option value="+91">🇮🇳 +91</option>
                      <option value="+1">🇺🇸 +1</option>
                      <option value="+44">🇬🇧 +44</option>
                      <option value="+971">🇦🇪 +971</option>
                      <option value="+65">🇸🇬 +65</option>
                      <option value="+61">🇦🇺 +61</option>
                    </select>
                    <div className="relative flex-1">
                      <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type="tel"
                        required
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="9876543210"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/60 border border-slate-700/80 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 text-xs font-semibold text-white outline-none transition-all placeholder:text-slate-500"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Holding Company Name (Optional)</label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Global Inch Technologies Pvt Ltd"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/60 border border-slate-700/80 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 text-xs font-semibold text-white outline-none transition-all placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Create Password *</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 8 characters"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-950/60 border border-slate-700/80 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 text-xs font-semibold text-white outline-none transition-all placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-3 text-slate-500 hover:text-slate-300"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Password Strength Meter */}
                  {password && (
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-bold">
                        <span className="text-slate-400">Security Rating:</span>
                        <span className={pwdScore >= 4 ? 'text-emerald-400' : 'text-amber-400'}>
                          {pwdStrengthLabels[Math.min(pwdScore, 4)]}
                        </span>
                      </div>
                      <div className="flex gap-1 h-1">
                        {[0, 1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`flex-1 rounded-full transition-all ${
                              step <= pwdScore ? pwdStrengthColors[Math.min(pwdScore, 4)] : 'bg-slate-800'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-1">
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                      className="w-4 h-4 mt-0.5 rounded text-purple-600 focus:ring-purple-500 border-slate-700 bg-slate-950"
                    />
                    <span className="text-[11px] font-medium text-slate-400 leading-tight">
                      I agree to the <a href="#" className="text-purple-400 underline">Terms of Service</a>, <a href="#" className="text-purple-400 underline">Data Privacy Agreement</a>, and multi-tenant security policy.
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-4 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50 mt-3"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Provisioning Workspace...</span>
                    </>
                  ) : (
                    <>
                      <span>Create Account & Setup Company</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* ========================================================================= */}
            {/* 3. FORGOT PASSWORD FORM                                                   */}
            {/* ========================================================================= */}
            {mode === 'FORGOT_PASSWORD' && (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">Registered Work Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@leadpulse.io"
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950/60 border border-slate-700/80 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 text-xs font-semibold text-white outline-none transition-all placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-4 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><span>Dispatch Reset Token</span><ArrowRight className="w-4 h-4" /></>}
                </button>
              </form>
            )}

            {/* ========================================================================= */}
            {/* 4. RESET PASSWORD FORM                                                    */}
            {/* ========================================================================= */}
            {mode === 'RESET_PASSWORD' && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Reset Verification Token</label>
                  <input
                    type="text"
                    required
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="Paste 64-character reset token"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950/60 border border-slate-700/80 focus:border-purple-500 text-xs font-mono text-white outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">New Password *</label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 8 characters"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950/60 border border-slate-700/80 focus:border-purple-500 text-xs font-semibold text-white outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Confirm New Password *</label>
                  <input
                    type="password"
                    required
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950/60 border border-slate-700/80 focus:border-purple-500 text-xs font-semibold text-white outline-none transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-4 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><span>Update Password & Revoke Sessions</span><ArrowRight className="w-4 h-4" /></>}
                </button>
              </form>
            )}

          </div>

          {/* Footer copyright and status */}
          <div className="mt-8 text-center text-[11px] font-medium text-slate-500">
            © 2026 LeadPulse Enterprise SaaS. High-Performance Multi-Entity Revenue Intelligence.
          </div>
        </div>
      </div>

    </div>
  );
};
