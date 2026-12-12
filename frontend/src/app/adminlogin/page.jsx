"use client";

import React, { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Lock,
  User,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  Clock,
  ShieldAlert,
  ArrowLeft,
} from "lucide-react";
import {
  login,
  verifyMfaLogin,
  getAuthSession,
} from "@/lib/services/authService";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // MFA Verification State
  const [mfaStep, setMfaStep] = useState(false);
  const [tempToken, setTempToken] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [targetRole, setTargetRole] = useState("ADMIN");

  // Ensure fresh blank state on mount
  useEffect(() => {
    setUsername("");
    setPassword("");
    setError("");
    setTotpCode("");
    setMfaStep(false);
    setIsLoading(false);
  }, []);

  // Check URL params for session timeout notice
  useEffect(() => {
    const reason = searchParams.get("reason");
    if (reason === "session_timeout" || reason === "session_expired") {
      setNotice("Your session timed out for security. Please sign in again.");
    }
  }, [searchParams]);

  // If already logged in, redirect based on role
  useEffect(() => {
    let mounted = true;
    getAuthSession().then((session) => {
      if (mounted && session) {
        if (session.role === "SUPER_ADMIN") {
          router.replace("/superadmin");
        } else {
          router.replace("/admin");
        }
      }
    });
    return () => {
      mounted = false;
    };
  }, [router]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");

    const trimmedUser = username.trim();
    const inputPass = password;

    if (!trimmedUser || !inputPass) {
      setError("Please enter both username and password.");
      return;
    }

    setIsLoading(true);

    try {
      const result = await login(trimmedUser, inputPass);

      if (result.success) {
        if (result.mfaRequired) {
          setMfaStep(true);
          setTempToken(result.tempToken);
          setTargetRole(result.role);
          setIsLoading(false);
          return;
        }

        setUsername("");
        setPassword("");
        setIsLoading(false);

        const targetPath =
          result.user?.role === "SUPER_ADMIN" ? "/superadmin" : "/admin";
        window.location.href = targetPath;
        return;
      } else {
        setIsLoading(false);
        setError(result.error || "Authentication failed. Please try again.");
      }
    } catch (err) {
      setIsLoading(false);
      setError("Failed to communicate with authentication server.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyMfa = async (e) => {
    e.preventDefault();
    setError("");

    if (!totpCode || totpCode.trim().length !== 6) {
      setError("Please enter your 6-digit authenticator code.");
      return;
    }

    setIsLoading(true);

    try {
      const result = await verifyMfaLogin(tempToken, totpCode);

      if (result.success) {
        setUsername("");
        setPassword("");
        setTotpCode("");
        setIsLoading(false);

        const targetPath = targetRole === "SUPER_ADMIN" ? "/superadmin" : "/admin";
        window.location.href = targetPath;
      } else {
        setIsLoading(false);
        setError(result.error || "MFA verification failed.");
      }
    } catch (err) {
      setIsLoading(false);
      setError("Failed to verify code.");
    } finally {
      setIsLoading(false);
    }
  };

  const fillCredentials = (userVal, passVal) => {
    setUsername(userVal);
    setPassword(passVal);
    setError("");
    setNotice("");
    setMfaStep(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        {/* JDI Wealth Logo */}
        <div className="flex justify-center mb-4">
          <div className="relative h-11 w-44">
            <Image
              src="/jdi-logo.png"
              alt="JDI Wealth"
              fill
              sizes="180px"
              className="object-contain"
              priority
            />
          </div>
        </div>

        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Advisor & Management Portal
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Secured role-based access for Administrators and Super Admins
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 sm:px-10 border border-slate-200 rounded-2xl shadow-xs space-y-6">
          {/* Session timeout notice */}
          {notice && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0 text-amber-600" />
              <span>{notice}</span>
            </div>
          )}

          {/* Error notice */}
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: PASSWORD LOGIN */}
          {!mfaStep ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Username or Email
                </label>
                <div className="relative flex rounded-lg border border-slate-300 focus-within:border-blue-500 overflow-hidden bg-white">
                  <span className="inline-flex items-center px-3 bg-slate-50 text-slate-500 border-r border-slate-200">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    autoComplete="username"
                    placeholder="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white placeholder:text-slate-400 font-semibold focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password
                </label>
                <div className="relative flex rounded-lg border border-slate-300 focus-within:border-blue-500 overflow-hidden bg-white">
                  <span className="inline-flex items-center px-3 bg-slate-50 text-slate-500 border-r border-slate-200">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white placeholder:text-slate-400 font-semibold focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="px-3 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-semibold rounded-lg shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Verifying credentials...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            /* STEP 2: MFA TOTP VERIFICATION */
            <form onSubmit={handleVerifyMfa} className="space-y-4">
              <div className="text-center p-3 bg-blue-50 border border-blue-200 rounded-xl">
                <ShieldCheck className="w-8 h-8 text-blue-600 mx-auto mb-1" />
                <h4 className="text-sm font-bold text-slate-800">
                  Two-Factor Authentication
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Enter the 6-digit code from your Google / Microsoft Authenticator app.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  6-Digit Authenticator Code
                </label>
                <div className="relative flex rounded-lg border border-slate-300 focus-within:border-blue-500 overflow-hidden bg-white">
                  <span className="inline-flex items-center px-3 bg-slate-50 text-slate-500 border-r border-slate-200">
                    <KeyRound className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                    className="w-full px-3.5 py-2.5 text-center tracking-widest text-lg font-mono text-slate-900 bg-white placeholder:text-slate-300 font-bold focus:outline-none"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMfaStep(false)}
                  className="px-3 py-2.5 border border-slate-200 hover:bg-slate-100 text-slate-600 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <button
                  type="submit"
                  disabled={isLoading || totpCode.length !== 6}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-semibold rounded-lg shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Verifying code...</span>
                    </>
                  ) : (
                    <span>Verify & Continue</span>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Quick Demo Credentials Autofill */}
          {!mfaStep && (
            <div className="pt-4 border-t border-slate-100 bg-slate-50 -mx-6 -mb-8 sm:-mx-10 sm:-mb-10 p-4 rounded-b-2xl space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
                <span className="font-semibold flex items-center gap-1.5 text-slate-700">
                  <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                  <span>Preset Accounts (MongoDB):</span>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => fillCredentials("admin@123", "admin@123")}
                  className="p-2 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-lg text-left transition-colors cursor-pointer group"
                >
                  <div className="font-bold text-slate-800 group-hover:text-blue-700 flex items-center justify-between">
                    <span>ADMIN</span>
                    <span className="text-[10px] text-blue-600">Autofill</span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                    admin@123
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    fillCredentials("superadmin@123", "superadmin@123")
                  }
                  className="p-2 bg-white hover:bg-purple-50 border border-slate-200 hover:border-purple-300 rounded-lg text-left transition-colors cursor-pointer group"
                >
                  <div className="font-bold text-slate-800 group-hover:text-purple-700 flex items-center justify-between">
                    <span>SUPER ADMIN</span>
                    <span className="text-[10px] text-purple-600">Autofill</span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                    superadmin@123
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Back to Client Form link */}
        <div className="mt-4 text-center">
          <a
            href="/form"
            className="text-xs font-medium text-slate-500 hover:text-blue-600 transition-colors"
          >
            ← Back to Client Financial Planning Form
          </a>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}
