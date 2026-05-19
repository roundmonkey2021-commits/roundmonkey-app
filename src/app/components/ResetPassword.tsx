import { useState } from "react";
import { supabase } from "../lib/supabase";
import { Lock } from "lucide-react";

export default function ResetPassword() {
  const [password, setPassword] =
    useState("");

  const [
    confirmPassword,
    setConfirmPassword,
  ] = useState("");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState(false);

  const handleUpdatePassword =
    async (e: React.FormEvent) => {
      e.preventDefault();

      setError("");

      if (
        password !==
        confirmPassword
      ) {
        setError(
          "Passwords do not match",
        );

        return;
      }

      if (password.length < 6) {
        setError(
          "Password must be at least 6 characters",
        );

        return;
      }

      try {
        setLoading(true);

        const { error } =
          await supabase.auth.updateUser(
            {
              password,
            },
          );

        if (error) throw error;

        setSuccess(true);

        setTimeout(() => {
          window.location.href =
            "/login";
        }, 2000);
      } catch (err: any) {
        setError(
          err.message ||
            "Failed to update password",
        );
      } finally {
        setLoading(false);
      }
    };

  return (
    <div className="min-h-screen bg-[#070B14] flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-8 shadow-2xl">
        <div className="text-center mb-8">
          <p className="text-[11px] tracking-[0.35em] text-indigo-300 uppercase mb-4">
            RMC Journal • Pro
          </p>

          <h1 className="text-4xl font-bold text-white mb-3">
            Reset Password
          </h1>

          <p className="text-slate-400">
            Enter your new password.
          </p>
        </div>

        {success ? (
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-center">
            <p className="text-emerald-300 font-medium">
              Password updated successfully.
            </p>

            <p className="text-sm text-slate-400 mt-1">
              Redirecting to login...
            </p>
          </div>
        ) : (
          <form
            onSubmit={
              handleUpdatePassword
            }
            className="space-y-5"
          >
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                New Password
              </label>

              <div className="relative">
                <input
                  type="password"
                  value={password}
                  onChange={(e) =>
                    setPassword(
                      e.target.value,
                    )
                  }
                  required
                  className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none focus:border-indigo-500"
                  placeholder="••••••••"
                />

                <Lock className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-slate-500" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Confirm Password
              </label>

              <div className="relative">
                <input
                  type="password"
                  value={
                    confirmPassword
                  }
                  onChange={(e) =>
                    setConfirmPassword(
                      e.target.value,
                    )
                  }
                  required
                  className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none focus:border-indigo-500"
                  placeholder="••••••••"
                />

                <Lock className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-slate-500" />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-blue-500 py-3 font-medium text-white transition hover:opacity-90 disabled:opacity-50"
            >
              {loading
                ? "Updating..."
                : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}