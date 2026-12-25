
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type User = {
  id: string;
  name: string;
  email: string;
  role: "TENANT" | "OWNER" | "ADMIN";
};

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadCurrentUser() {
      try {
        const response = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        if (!response.ok) {
          router.replace("/login");
          return;
        }

        const data = await response.json();
        const currentUser = data.user as User | undefined;

        if (!currentUser || !currentUser.id || !currentUser.role) {
          router.replace("/login");
          return;
        }

        if (!cancelled) {
          setUser(currentUser);
          localStorage.setItem("rentify_user", JSON.stringify(currentUser));
        }
      } catch (error) {
        console.error("Dashboard authentication check failed:", error);
        router.replace("/login");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadCurrentUser();

    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch (error) {
      console.error("Logout request failed:", error);
    }

    localStorage.removeItem("rentify_token");
    localStorage.removeItem("rentify_user");

    router.replace("/login");
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="font-semibold text-blue-700">Loading Dashboard...</p>
      </div>
    );
  }

  const isOwner = user.role === "OWNER";

  const cards = isOwner
    ? [
        {
          icon: "🏠",
          title: "My Properties",
          description: "Manage your listed rental properties",
          href: "/dashboard/properties",
        },
        {
          icon: "➕",
          title: "Add Property",
          description: "List a new rental property",
          href: "/dashboard/properties/add",
        },
        {
          icon: "📋",
          title: "Booking Requests",
          description: "View tenant booking requests",
          href: "/dashboard/bookings",
        },
        {
          icon: "👤",
          title: "My Profile",
          description: "View your account details",
          href: "/dashboard/profile",
        },
      ]
    : [
        {
          icon: "🔍",
          title: "Browse Properties",
          description: "Find your perfect rental home",
          href: "/properties",
        },
        {
          icon: "📋",
          title: "My Bookings",
          description: "View your booking requests",
          href: "/dashboard/bookings",
        },
        {
          icon: "❤️",
          title: "Saved Properties",
          description: "View properties you like",
          href: "/dashboard/saved",
        },
        {
          icon: "👤",
          title: "My Profile",
          description: "View your account details",
          href: "/dashboard/profile",
        },
      ];

  return (
    <main className="min-h-screen bg-slate-50">
      <nav className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link href="/" className="text-3xl font-extrabold text-blue-700">
            Rent<span className="text-slate-900">ify</span>
          </Link>

          <button
            onClick={handleLogout}
            className="rounded-xl border border-red-200 px-5 py-2.5 font-semibold text-red-600 hover:bg-red-50"
          >
            Logout
          </button>
        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-6 py-12">
        <section className="rounded-3xl bg-gradient-to-r from-blue-950 to-blue-700 p-8 text-white md:p-12">
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-200">
            {isOwner ? "Owner Dashboard" : "Tenant Dashboard"}
          </p>

          <h1 className="mt-4 text-3xl font-extrabold md:text-4xl">
            Welcome back, {user.name}! 👋
          </h1>

          <p className="mt-3 text-blue-100">
            {isOwner
              ? "Manage your rental properties and connect with potential tenants."
              : "Find your dream home and manage your rental journey."}
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl font-extrabold text-slate-900">
            Your Dashboard
          </h2>
          <p className="mt-2 text-slate-500">
            Choose what you would like to do next.
          </p>

          <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((card) => (
              <Link
                key={card.title}
                href={card.href}
                className="rounded-2xl border border-slate-200 bg-white p-7 transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-lg"
              >
                <div className="text-4xl">{card.icon}</div>
                <h3 className="mt-5 text-lg font-bold text-slate-900">
                  {card.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {card.description}
                </p>
                <p className="mt-5 text-sm font-bold text-blue-700">
                  Open →
                </p>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-7">
          <h2 className="text-xl font-bold text-slate-900">Account Details</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-sm text-slate-500">Full Name</p>
              <p className="mt-1 font-semibold">{user.name}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Email Address</p>
              <p className="mt-1 font-semibold">{user.email}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Account Role</p>
              <p className="mt-1 font-semibold">{user.role}</p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
