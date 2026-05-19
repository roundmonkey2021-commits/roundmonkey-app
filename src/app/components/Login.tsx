import { useState } from "react";
import { useNavigate } from "react-router";
import { supabase } from "../lib/supabase";

import { Button } from "./ui/button";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "./ui/card";

import { Eye, EyeOff } from "lucide-react";

export function Login() {
  const navigate = useNavigate();

  const [isLogin, setIsLogin] = useState(true);

  const [email, setEmail] = useState("");

  const [password, setPassword] = useState("");

  const [name, setName] = useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [error, setError] = useState("");

  const [loading, setLoading] = useState(false);

  const [verificationSent, setVerificationSent] =
    useState(false);

  const handleEmailAuth = async (
    e: React.FormEvent,
  ) => {
    e.preventDefault();

    setError("");

    setLoading(true);

    try {
      // LOGIN
      if (isLogin) {
        const { data, error } =
          await supabase.auth.signInWithPassword({
            email,
            password,
          });

        if (error) throw error;

        if (!data.user.email_confirmed_at) {
          await supabase.auth.signOut();

          throw new Error(
            "Please verify your email before logging in.",
          );
        }

        if (data.session) {
          navigate("/dashboard/performance-metrics");
        }
      }

// SIGNUP
else {
  const { data, error } =
    await supabase.auth.signUp({
      email,
      password,

      options: {
        data: {
          full_name: name,
        },

        emailRedirectTo:
          window.location.origin +
          "/login",
      },
    });

  if (error) throw error;

  setVerificationSent(true);

  setPassword("");

}
    } catch (err: any) {
      setError(
        err.message || "Authentication failed",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification =
    async () => {
      try {
        const { error } =
          await supabase.auth.resend({
            type: "signup",
            email,
          });

        if (error) throw error;

        setError(
          "Verification email resent successfully.",
        );
      } catch (err: any) {
        setError(
          err.message ||
            "Failed to resend verification email",
        );
      }
    };
  const handleResetPassword = async () => {
  if (!email) {
    setError(
      "Please enter your email first.",
    );

    return;
  }

  try {
    const { error } =
      await supabase.auth.resetPasswordForEmail(
        email,
        {
          redirectTo:
            window.location.origin +
            "/reset-password",
        },
      );

    if (error) throw error;

    setError(
      "Password reset email sent.",
    );
  } catch (err: any) {
    setError(
      err.message ||
        "Failed to send reset email",
    );
  }
};

  const handleGoogleAuth = async () => {
    setError("");

    setLoading(true);

    try {
      const { error } =
        await supabase.auth.signInWithOAuth({
          provider: "google",

          options: {
            redirectTo:
              window.location.origin +
              "/dashboard/performance-metrics",
          },
        });

      if (error) throw error;
    } catch (err: any) {
      setError(
        err.message ||
          "Google authentication failed",
      );

      setLoading(false);
    }
  };

  const inputClass =
    "w-full h-11 px-4 bg-zinc-900 border border-zinc-700 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all";

  // ============================================
  // VERIFICATION SUCCESS SCREEN
  // ============================================

  if (verificationSent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 p-4">
        <Card className="w-full max-w-md rounded-3xl border border-zinc-800 bg-zinc-900/90 text-white shadow-2xl">
          <CardContent className="p-8 space-y-6 text-center">
            <div className="space-y-3">
              <div className="text-xs tracking-[0.35em] text-indigo-300 font-semibold">
                RMC JOURNAL • PRO
              </div>

              <h2 className="text-3xl font-bold">
                Verification Email Sent
              </h2>

              <p className="text-zinc-400 text-sm">
                We’ve sent a verification link to:
              </p>

              <p className="text-indigo-400 font-medium break-all">
                {email}
              </p>

              <p className="text-sm text-zinc-500 pt-2 leading-relaxed">
                Please verify your email before
                logging in.
              </p>
            </div>

            {error && (
              <div className="px-4 py-3 rounded-xl border border-red-500/30 bg-red-500/10 text-sm text-red-300">
                {error}
              </div>
            )}

            <div className="space-y-3">
              <Button
                onClick={
                  handleResendVerification
                }
                className="w-full h-11 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-500 text-white"
              >
                Resend Email
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  setVerificationSent(false);

                  setIsLogin(true);

                  setError("");
                }}
                className="w-full h-11 rounded-xl border-zinc-700 bg-zinc-900 text-white hover:bg-slate-800"
              >
                Back to Login
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ============================================
  // MAIN AUTH SCREEN
  // ============================================

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 p-4 relative overflow-hidden">
      <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_top_right,_#27272a,_transparent_35%),radial-gradient(circle_at_bottom_left,_#18181b,_transparent_30%)]" />

      <div className="relative z-10 w-full max-w-lg animate-[fadeIn_0.8s_ease-out]">
        <Card className="w-full rounded-3xl border border-zinc-800 bg-zinc-900/80 backdrop-blur-xl shadow-2xl hover:-translate-y-1 hover:shadow-2xl transition-all duration-500 ease-out">
          <CardHeader className="space-y-3 pb-2">
            <div className="text-center text-xs tracking-[0.35em] text-indigo-300 font-semibold animate-fade-in">
              RMC JOURNAL • PRO
            </div>

            <CardTitle className="text-3xl md:text-4xl text-center font-bold tracking-tight text-white">
              {isLogin
                ? "Welcome Back"
                : "Create Account"}
            </CardTitle>

            <p className="text-sm text-center text-zinc-100 animate-[pulse_6s_ease-in-out_infinite]">
              Review trades. Sharpen execution.
              Build edge with consistency.
            </p>
          </CardHeader>

          <CardContent className="space-y-4">
            <form
              onSubmit={handleEmailAuth}
              className="space-y-4"
            >
              {!isLogin && (
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Name
                  </label>

                  <input
                    type="text"
                    value={name}
                    onChange={(e) =>
                      setName(e.target.value)
                    }
                    required={!isLogin}
                    className={inputClass}
                    placeholder="Your name"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Email
                </label>

                <input
                  type="email"
                  value={email}
                  onChange={(e) =>
                    setEmail(e.target.value)
                  }
                  required
                  className={inputClass}
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Password
                </label>

                <div className="relative">
                  <input
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    value={password}
                    onChange={(e) =>
                      setPassword(
                        e.target.value,
                      )
                    }
                    required
                    minLength={6}
                    className={`${inputClass} pr-10`}
                    placeholder="••••••••"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(
                        !showPassword,
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              {isLogin && (
  <div className="flex justify-end mt-2">
    <button
      type="button"
      onClick={handleResetPassword}
      className="text-xs text-indigo-400 hover:text-indigo-300"
    >
      Forgot Password?
    </button>
  </div>
)}

              {error && (
                <div className="px-4 py-3 rounded-xl border border-red-500/30 bg-red-500/10 text-sm text-red-300">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-500 hover:scale-[1.015] active:scale-[0.985] text-white font-semibold transition-all duration-200 shadow-lg shadow-indigo-900/40"
              >
                {loading
                  ? "Please wait..."
                  : isLogin
                    ? "Enter Dashboard"
                    : "Create Account"}
              </Button>

              <p className="text-xs text-center text-slate-500">
                Secure Login • Synced Data •
                Private Journal
              </p>
            </form>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-700"></div>
              </div>

              <div className="relative flex justify-center text-xs uppercase tracking-widest">
                <span className="px-3 text-slate-500 bg-transparent">
                  Quick Access
                </span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={handleGoogleAuth}
              disabled={loading}
              className="w-full h-11 rounded-xl border-zinc-700 bg-zinc-900 text-white hover:bg-slate-800 transition-all duration-300 ease-out"
            >
              Sign in with Google
            </Button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsLogin(!isLogin);

                  setError("");
                }}
                className="text-sm text-indigo-400 hover:text-indigo-300 font-medium"
              >
                {isLogin
                  ? "Don't have an account? Sign up"
                  : "Already have an account? Sign in"}
              </button>
            </div>

            <p className="text-xs text-center text-zinc-300 italic animate-[pulse_6s_ease-in-out_infinite]">
              Consistency compounds.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}