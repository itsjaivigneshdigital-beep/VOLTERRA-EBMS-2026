import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, ShieldAlert, Zap } from 'lucide-react';
import { useVolterraStore } from '../hooks/useVolterraStore';

function isDemoCredentials(email: string, password: string): boolean {
  const cleanEmail = email.trim().toLowerCase();
  return (
    (cleanEmail === 'admin@volterra.demo' && password === 'Admin123!') ||
    (cleanEmail === 'consumer@volterra.demo' && password === 'User123!')
  );
}

export function LoginPage() {
  const { loginDemo, loginWithSupabase, authLoading } = useVolterraStore();
  const [email, setEmail] = useState('admin@volterra.demo');
  const [password, setPassword] = useState('Admin123!');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isBusy = submitting || authLoading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;

    setError(null);

    if (isDemoCredentials(email, password)) {
      const res = loginDemo(email, password);
      if (!res.ok) {
        setError(res.error || 'Authentication failed.');
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginWithSupabase(email, password);
      if (!res.ok) {
        setError(res.error || 'Authentication failed.');
      }
    } catch {
      setError('Unable to complete sign-in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (role: 'admin' | 'consumer') => {
    setError(null);
    if (role === 'admin') {
      setEmail('admin@volterra.demo');
      setPassword('Admin123!');
    } else {
      setEmail('consumer@volterra.demo');
      setPassword('User123!');
    }
  };

  const quickLogin = (role: 'admin' | 'consumer') => {
    if (isBusy) return;
    setError(null);
    if (role === 'admin') {
      loginDemo('admin@volterra.demo', 'Admin123!');
    } else {
      loginDemo('consumer@volterra.demo', 'User123!');
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7F8] flex flex-col lg:flex-row">
      {/* Left Brand & Architecture Panel */}
      <div className="lg:w-5/12 bg-[#101C2C] text-white p-8 sm:p-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#1B2A3B] border border-white/10 flex items-center justify-center">
              <Zap className="w-5 h-5 text-[#A3E635]" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-white">VOLTERRA</span>
              <p className="text-xs text-slate-400">Electricity Management System</p>
            </div>
          </div>

          <div className="mt-12 max-w-md space-y-4">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
              Utility billing, metering, and tariff operations.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Complete electricity board demonstration platform covering consumer registration, progressive slab billing, meter reading validation, and simulated settlement receipts.
            </p>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-[#1B2A3B] space-y-4">
          <div className="grid grid-cols-3 gap-4 text-xs">
            <div>
              <p className="text-slate-400">Seeded Accounts</p>
              <p className="text-lg font-semibold font-mono-tabular text-white mt-0.5">15</p>
            </div>
            <div>
              <p className="text-slate-400">Tariff Categories</p>
              <p className="text-lg font-semibold font-mono-tabular text-white mt-0.5">3</p>
            </div>
            <div>
              <p className="text-slate-400">Billing Engine</p>
              <p className="text-lg font-semibold font-mono-tabular text-[#A3E635] mt-0.5">5% Tax</p>
            </div>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Stage 1 Frontend Demonstration · Persisted locally in browser storage with Supabase-ready repository boundaries.
          </p>
        </div>
      </div>

      {/* Right Login & Demo Credentials Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-[#172B3A]">Sign in to Portal</h2>
            <p className="text-sm text-[#718096] mt-1">
              Select a demo account below or enter the demonstration credentials.
            </p>
          </div>

          {/* Demo Security Disclaimer */}
          <div className="flex items-start gap-3 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
            <ShieldAlert className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Demo Login Only:</strong> These credentials unlock local browser demonstration data and are not a production authentication system.
            </p>
          </div>

          {/* Demo Credential Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-white border border-[#E5EAF0] rounded-xl p-4 space-y-2.5">
              <div>
                <p className="text-xs font-semibold text-[#172B3A]">Demo Admin</p>
                <p className="text-xs font-mono-tabular text-[#718096] mt-1">
                  admin@volterra.demo
                </p>
                <p className="text-xs font-mono-tabular text-[#718096]">
                  Pass: Admin123!
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => fillDemo('admin')}
                  className="text-xs font-medium text-[#172B3A] hover:underline whitespace-nowrap"
                >
                  Fill form
                </button>
                <span className="text-[#E5EAF0]" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => quickLogin('admin')}
                  className="text-xs font-semibold text-[#101C2C] hover:underline whitespace-nowrap"
                >
                  Enter Admin
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#E5EAF0] rounded-xl p-4 space-y-2.5">
              <div>
                <p className="text-xs font-semibold text-[#172B3A]">Demo Consumer</p>
                <p className="text-xs font-mono-tabular text-[#718096] mt-1">
                  consumer@volterra.demo
                </p>
                <p className="text-xs font-mono-tabular text-[#718096]">
                  Pass: User123!
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => fillDemo('consumer')}
                  className="text-xs font-medium text-[#172B3A] hover:underline whitespace-nowrap"
                >
                  Fill form
                </button>
                <span className="text-[#E5EAF0]" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => quickLogin('consumer')}
                  className="text-xs font-semibold text-[#101C2C] hover:underline whitespace-nowrap"
                >
                  Enter Consumer
                </button>
              </div>
            </div>
          </div>

          {/* Login Form */}
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#E5EAF0] rounded-xl p-6 shadow-xs space-y-4"
          >
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#EF4444]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-[#172B3A] mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@volterra.demo"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-[#E5EAF0] rounded-lg text-[#172B3A] focus:outline-none focus:ring-2 focus:ring-[#101C2C]/20 focus:border-[#101C2C]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-[#172B3A] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter demo password"
                  className="w-full pl-9 pr-10 py-2.5 text-sm bg-white border border-[#E5EAF0] rounded-lg text-[#172B3A] focus:outline-none focus:ring-2 focus:ring-[#101C2C]/20 focus:border-[#101C2C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#718096] hover:text-[#172B3A]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#101C2C] hover:bg-[#1B2A3B] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg transition-colors"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#A3E635]" />
                  Signing In...
                </>
              ) : (
                <>
                  Sign In to Demo Portal
                  <ArrowRight className="w-4 h-4 text-[#A3E635]" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
