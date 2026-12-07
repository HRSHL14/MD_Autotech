import React, { useState, useEffect } from 'react';
import { 
  User as UserIcon, 
  Lock, 
  Mail, 
  Building2, 
  Eye, 
  EyeOff, 
  LogIn, 
  UserPlus, 
  LogOut, 
  CheckCircle2, 
  AlertCircle, 
  KeyRound, 
  ShieldCheck, 
  ArrowRight,
  ExternalLink,
  Sparkles
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { User } from '@supabase/supabase-js';

interface AuthPageProps {
  onNavigateHome?: () => void;
  onNavigateProducts?: () => void;
  onOpenQuoteModal?: () => void;
  onNavigateAdmin?: () => void;
}

export default function AuthPage({ 
  onNavigateHome, 
  onNavigateProducts, 
  onOpenQuoteModal,
  onNavigateAdmin 
}: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Form fields
  const [identifier, setIdentifier] = useState(''); // User ID or Email
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('Dealer');

  // Monitor auth state
  useEffect(() => {
    async function checkSession() {
      try {
        if (!isSupabaseConfigured) {
          setInitialLoading(false);
          return;
        }
        const { data: { session } } = await supabase.auth.getSession();
        setCurrentUser(session?.user ?? null);
      } catch (err) {
        console.error('Error fetching session:', err);
      } finally {
        setInitialLoading(false);
      }
    }

    checkSession();

    if (isSupabaseConfigured) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        setCurrentUser(session?.user ?? null);
      });

      return () => {
        subscription.unsubscribe();
      };
    }
  }, []);

  // Helper to normalize User ID / Username to email format if user didn't enter an email
  const normalizeEmail = (input: string): string => {
    const trimmed = input.trim();
    if (trimmed.includes('@')) {
      return trimmed.toLowerCase();
    }
    // Clean string to create valid email alias
    const sanitizedId = trimmed.replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase();
    return `${sanitizedId}@portal.mdautotech.com`;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isSupabaseConfigured) {
      setErrorMsg('Supabase is not configured yet. Please provide your Supabase URL & Anon Key to connect authentication.');
      return;
    }

    if (!identifier.trim() || !password) {
      setErrorMsg('Please enter both your User ID / Email and Password.');
      return;
    }

    setLoading(true);
    try {
      const email = normalizeEmail(identifier);
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setErrorMsg(error.message);
      } else if (data.user) {
        setSuccessMsg('Logged in successfully! Welcome back.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'An unexpected error occurred during login.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isSupabaseConfigured) {
      setErrorMsg('Supabase is not configured yet. Please provide your Supabase URL & Anon Key to connect authentication.');
      return;
    }

    if (!identifier.trim() || !password) {
      setErrorMsg('Please enter a User ID / Email and a Password.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter your password.');
      return;
    }

    setLoading(true);
    try {
      const email = normalizeEmail(identifier);
      const username = identifier.includes('@') ? identifier.split('@')[0] : identifier.trim();

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            username,
            userId: identifier.trim(),
            businessName: businessName.trim() || 'MD Auto Partner',
            businessType,
          },
        },
      });

      if (error) {
        setErrorMsg(error.message);
      } else if (data.user) {
        if (data.session) {
          setSuccessMsg('Account created and logged in successfully!');
        } else {
          setSuccessMsg('Registration successful! Please check your email to confirm your account, or ask admin to disable email verification.');
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'An unexpected error occurred during registration.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await supabase.auth.signOut();
      setCurrentUser(null);
      setSuccessMsg('Signed out successfully.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to sign out.');
    } finally {
      setLoading(false);
    }
  };

  if (initialLoading) {
    return (
      <div className="w-full min-h-[calc(100vh-theme(spacing.20))] sm:min-h-screen flex items-center justify-center pt-20">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-600 font-mono text-sm">Checking authentication status...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-[calc(100vh-theme(spacing.20))] sm:min-h-screen flex flex-col justify-center items-center px-4 sm:px-8 pt-20 sm:pt-24 pb-8 bg-slate-50/50">
      <div className={`w-full ${currentUser ? 'max-w-lg' : 'max-w-md'} mx-auto`}>
      
      {/* Configuration Alert Banner if Supabase keys not set */}
      {!isSupabaseConfigured && (
        <div className="max-w-xl mx-auto mb-6 bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 shadow-sm text-amber-900">
          <div className="flex items-start gap-3">
            <KeyRound className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <h4 className="font-bold text-sm text-amber-950 flex items-center gap-2">
                Supabase Credentials Required
              </h4>
              <p className="text-amber-800 leading-relaxed">
                To connect login & registration to your live database, provide your:
              </p>
              <ul className="list-disc list-inside font-mono text-[11px] text-amber-900 space-y-0.5 pt-1 bg-amber-100/60 p-2 rounded-lg border border-amber-200">
                <li><span className="font-semibold text-slate-900">VITE_SUPABASE_URL</span></li>
                <li><span className="font-semibold text-slate-900">VITE_SUPABASE_ANON_KEY</span></li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* When Logged In: Partner Profile Dashboard Card */}
      {currentUser ? (
        <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xl">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-mono tracking-wider text-red-600 font-bold bg-red-50 px-2 py-0.5 rounded-full border border-red-100">
                  Active B2B Session
                </span>
                <h2 className="text-lg font-black text-slate-900 mt-0.5">
                  {currentUser.user_metadata?.businessName || 'Authorized Partner'}
                </h2>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              disabled={loading}
              className="cursor-pointer px-3 py-1.5 border border-slate-200 hover:border-red-200 hover:bg-red-50 text-slate-700 hover:text-red-600 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>

          <div className="py-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <p className="text-[10px] font-mono text-slate-400 font-medium">User ID / Username</p>
                <p className="text-slate-900 font-bold mt-0.5 break-all">
                  {currentUser.user_metadata?.username || currentUser.user_metadata?.userId || currentUser.email?.split('@')[0]}
                </p>
              </div>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <p className="text-[10px] font-mono text-slate-400 font-medium">Partner Category</p>
                <p className="text-slate-900 font-bold mt-0.5">
                  {currentUser.user_metadata?.businessType || 'Wholesale Partner'}
                </p>
              </div>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 sm:col-span-2">
                <p className="text-[10px] font-mono text-slate-400 font-medium">Identifier (Email)</p>
                <p className="text-slate-900 font-mono text-[11px] mt-0.5 break-all">
                  {currentUser.email}
                </p>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              {onOpenQuoteModal && (
                <button
                  onClick={onOpenQuoteModal}
                  className="flex-1 py-2.5 px-3 bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Build Quotation</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              {onNavigateProducts && (
                <button
                  onClick={onNavigateProducts}
                  className="flex-1 py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Browse Catalog</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* When NOT Logged In: Compact Login / Register Form */
        <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
          
          {/* Header Title */}
          <div className="text-center mb-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-red-50 border border-red-200 rounded-full text-red-600 font-mono text-[10px] font-bold tracking-wider mb-1.5">
              <Sparkles className="w-3 h-3 text-red-600" />
              MD Autotech B2B Portal
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {mode === 'login' ? 'Partner Sign In' : 'Register Partner'}
            </h1>
            <p className="text-slate-500 text-xs mt-0.5">
              {mode === 'login'
                ? 'Access trade pricing, order tracking & wholesale quotes'
                : 'Create an authorized dealer or distributor account'}
            </p>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl mb-3 font-bold text-xs">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`cursor-pointer py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Log In</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`cursor-pointer py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Register</span>
            </button>
          </div>

          {/* Feedback Alerts */}
          {errorMsg && (
            <div className="mb-3 p-2.5 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-red-700 text-xs leading-relaxed animate-in fade-in">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-3 p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2 text-emerald-800 text-xs leading-relaxed animate-in fade-in">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={mode === 'login' ? handleLogin : handleRegister} className="space-y-2.5">
            
            {/* User ID or Email */}
            <div>
              <label className="block text-[11px] font-bold tracking-wider text-slate-700 mb-1">
                User ID or Email <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <UserIcon className="w-3.5 h-3.5" />
                </div>
                <input
                  type="text"
                  required
                  placeholder="e.g. dealer_pune or user@example.com"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 focus:border-red-600 rounded-xl text-slate-900 text-xs focus:outline-none transition-all"
                />
              </div>
            </div>

            {/* Additional Fields for Register (compact 2-column grid) */}
            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold tracking-wider text-slate-700 mb-1">
                    Business Name
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Building2 className="w-3.5 h-3.5" />
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. Sai Auto Spares"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      className="w-full pl-9 pr-2.5 py-2 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 focus:border-red-600 rounded-xl text-slate-900 text-xs focus:outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold tracking-wider text-slate-700 mb-1">
                    Partner Type
                  </label>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 focus:border-red-600 rounded-xl text-slate-900 text-xs focus:outline-none transition-all"
                  >
                    <option value="Dealer">Authorized Dealer</option>
                    <option value="Distributor">Regional Distributor</option>
                    <option value="Retailer">Retail Counter</option>
                    <option value="Workshop / Service Centre">Workshop / Garage</option>
                    <option value="Fleet Operator">Fleet Operator</option>
                  </select>
                </div>
              </div>
            )}

            {/* Password Fields */}
            {mode === 'login' ? (
              <div>
                <label className="block text-[11px] font-bold tracking-wider text-slate-700 mb-1">
                  Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-3.5 h-3.5" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-9 py-2 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 focus:border-red-600 rounded-xl text-slate-900 text-xs focus:outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            ) : (
              /* Register Password & Confirm Password in 2-column grid */
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold tracking-wider text-slate-700 mb-1">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-3.5 h-3.5" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-8 py-2 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 focus:border-red-600 rounded-xl text-slate-900 text-xs focus:outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold tracking-wider text-slate-700 mb-1">
                    Confirm <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-3.5 h-3.5" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 focus:border-red-600 rounded-xl text-slate-900 text-xs focus:outline-none transition-all"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-1.5 py-2.5 px-4 bg-gradient-to-r from-red-600 via-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : mode === 'login' ? (
                <>
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Log In to Portal</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Register Partner Account</span>
                </>
              )}
            </button>

            {/* Switch Mode Helper Text */}
            <div className="text-center pt-1.5">
              {mode === 'login' ? (
                <p className="text-xs text-slate-500">
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="text-red-600 font-bold hover:underline cursor-pointer"
                  >
                    Register here
                  </button>
                </p>
              ) : (
                <p className="text-xs text-slate-500">
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="text-red-600 font-bold hover:underline cursor-pointer"
                  >
                    Sign in here
                  </button>
                </p>
              )}
            </div>

            {/* Warehouse Staff / Admin Link */}
            {onNavigateAdmin && (
              <div className="pt-2 mt-1 border-t border-slate-100 text-center">
                <button
                  type="button"
                  onClick={onNavigateAdmin}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                >
                  <Lock className="w-3 h-3 text-red-500" />
                  <span>Staff Admin Portal →</span>
                </button>
              </div>
            )}

          </form>

        </div>
      )}

      </div>
    </div>
  );
}
