
"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SignupPage() {
  const router = useRouter();

  const [role, setRole] = useState<"TENANT" | "OWNER">("TENANT");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSignup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role, phone }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Signup failed");
        return;
      }

      router.push("/login?registered=true");
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-xl md:grid-cols-2">

        <div className="hidden flex-col justify-between bg-gradient-to-br from-blue-950 to-blue-700 p-12 text-white md:flex">
          <Link href="/" className="text-3xl font-extrabold">
            Rent<span className="text-blue-300">ify</span>
          </Link>

          <div>
            <div className="text-6xl">🏡</div>
            <h1 className="mt-8 text-4xl font-extrabold leading-tight">
              Find Your Place.
              <br />
              Start Your Story.
            </h1>
            <p className="mt-5 leading-7 text-blue-100">
              Join Rentify and discover a better way to find your perfect
              rental home or connect with people looking for one.
            </p>
          </div>

          <p className="text-sm text-blue-200">
            Find your space. Feel at home.
          </p>
        </div>

        <div className="p-7 sm:p-10 md:p-12">
          <Link href="/" className="text-2xl font-extrabold text-blue-700 md:hidden">
            Rentify
          </Link>

          <h2 className="mt-5 text-3xl font-extrabold text-slate-900">
            Create Account
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Get started with your free Rentify account.
          </p>

          <form onSubmit={handleSignup} className="mt-8 space-y-4">
            <div>
              <label className="mb-2 block text-sm font-semibold">I want to</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole("TENANT")}
                  className={`rounded-xl border p-3 text-sm font-semibold ${
                    role === "TENANT"
                      ? "border-blue-700 bg-blue-50 text-blue-700"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  🏠 Rent a Property
                </button>
                <button
                  type="button"
                  onClick={() => setRole("OWNER")}
                  className={`rounded-xl border p-3 text-sm font-semibold ${
                    role === "OWNER"
                      ? "border-blue-700 bg-blue-50 text-blue-700"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  🔑 List a Property
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="name" className="mb-2 block text-sm font-semibold">Full Name</label>
              <input
                id="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-semibold">Email Address</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="phone" className="mb-2 block text-sm font-semibold">Phone Number</label>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter phone number (optional)"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-semibold">Password</label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="confirmPassword" className="mb-2 block text-sm font-semibold">Confirm Password</label>
              <input
                id="confirmPassword"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-600"
              />
            </div>

            {error && (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-blue-700 py-3.5 font-bold text-white transition hover:bg-blue-800 disabled:opacity-60"
            >
              {loading ? "Creating Account..." : "Create Account →"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Already have an account?{" "}
            <Link href="/login" className="font-bold text-blue-700 hover:underline">
              Login
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
