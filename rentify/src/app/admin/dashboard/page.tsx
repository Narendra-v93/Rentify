
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Stats = {
  users: { total: number; owners: number; tenants: number };
  properties: {
    total: number;
    available: number;
    booked: number;
    rented: number;
  };
  rentalRequests: {
    total: number;
    pending: number;
    accepted: number;
    rejected: number;
  };
  visits: {
    total: number;
    pending: number;
    accepted: number;
    rejected: number;
  };
};

function StatCard({
  title,
  value,
  subtitle,
  icon,
  color,
  trend,
}: {
  title: string;
  value: number;
  subtitle: string;
  icon: string;
  color: string;
  trend: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <h3 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
            {value.toLocaleString("en-IN")}
          </h3>
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-2xl text-xl ${color}`}>
          {icon}
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between">
        <p className="text-xs text-slate-500">{subtitle}</p>
        <span className="text-xs font-semibold text-slate-400">{trend}</span>
      </div>
    </div>
  );
}

function ProgressRow({
  label,
  value,
  total,
  color,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
}) {
  const percentage = total > 0 ? Math.round((value / total) * 100) : 0;

  return (
    <div className="mb-5 last:mb-0">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-bold text-slate-800">
          {value} <span className="font-normal text-slate-400">({percentage}%)</span>
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-700 ${color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function RequestSummary({
  title,
  data,
  icon,
}: {
  title: string;
  data: Stats["rentalRequests"];
  icon: string;
}) {
  const statusItems = [
    { label: "Pending", value: data.pending, color: "bg-amber-500", text: "text-amber-700", bg: "bg-amber-50" },
    { label: "Accepted", value: data.accepted, color: "bg-emerald-500", text: "text-emerald-700", bg: "bg-emerald-50" },
    { label: "Rejected", value: data.rejected, color: "bg-rose-500", text: "text-rose-700", bg: "bg-rose-50" },
  ];

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <h3 className="mt-2 text-3xl font-extrabold text-slate-900">
            {data.total}
          </h3>
          <p className="mt-1 text-xs text-slate-400">Total requests</p>
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-xl">
          {icon}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2">
        {statusItems.map((item) => (
          <div key={item.label} className={`${item.bg} rounded-xl p-3`}>
            <p className={`text-xl font-bold ${item.text}`}>{item.value}</p>
            <p className={`mt-1 text-[11px] font-medium ${item.text}`}>
              {item.label}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-5 flex h-2 overflow-hidden rounded-full bg-slate-100">
        {statusItems.map((item) => (
          <div
            key={item.label}
            className={item.color}
            style={{
              width: `${data.total > 0 ? (item.value / data.total) * 100 : 0}%`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError("");

      const userData = localStorage.getItem("rentify_user");

      if (!userData) {
        router.replace("/login");
        return;
      }

      const user = JSON.parse(userData);

      if (user.role !== "ADMIN") {
        router.replace("/login");
        return;
      }

      const response = await fetch("/api/admin/overview", {
        credentials: "same-origin",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          router.replace("/login");
          return;
        }

        throw new Error(data.message || "Dashboard load nahi hua.");
      }

      setStats(data.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
          <p className="mt-4 text-sm font-medium text-slate-500">
            Loading your dashboard...
          </p>
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-2xl bg-white p-8 text-center">
        <div className="text-4xl">⚠️</div>
        <h2 className="mt-4 text-xl font-bold text-slate-800">
          Unable to load dashboard
        </h2>
        <p className="mt-2 text-sm text-red-500">{error || "No data found."}</p>
        <button
          onClick={loadDashboard}
          className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Try Again
        </button>
      </div>
    );
  }

  const totalRequests = stats.rentalRequests.total + stats.visits.total;
  const pendingRequests =
    stats.rentalRequests.pending + stats.visits.pending;

  const quickLinks = [
    {
      title: "Manage Users",
      description: "View registered owners and tenants",
      icon: "♙",
      href: "/admin/users",
      color: "bg-blue-50 text-blue-700",
    },
    {
      title: "Property Management",
      description: "Manage all rental listings",
      icon: "⌂",
      href: "/admin/properties",
      color: "bg-purple-50 text-purple-700",
    },
    {
      title: "Rental Requests",
      description: "Monitor tenant rental applications",
      icon: "▤",
      href: "/admin/rental-requests",
      color: "bg-amber-50 text-amber-700",
    },
    {
      title: "Visit Requests",
      description: "Monitor property visit bookings",
      icon: "◷",
      href: "/admin/visit-requests",
      color: "bg-emerald-50 text-emerald-700",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome section */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#142b55] via-[#1d4380] to-[#2563a9] p-6 text-white shadow-lg md:p-8">
        <div className="relative z-10 max-w-2xl">
          <p className="text-xs font-bold tracking-[2px] text-blue-200">
            RENTIFY CONTROL CENTER
          </p>
          <h1 className="mt-3 text-2xl font-extrabold md:text-3xl">
            Welcome to Admin Dashboard
          </h1>
          <p className="mt-2 text-sm leading-6 text-blue-100">
            Monitor users, properties and rental activity from one central
            workspace. Here is your platform overview.
          </p>
          <Link
            href="/admin/users"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-800 transition hover:bg-blue-50"
          >
            Manage Users <span>→</span>
          </Link>
        </div>
        <div className="pointer-events-none absolute -right-10 -top-24 h-72 w-72 rounded-full border-[35px] border-white/5" />
        <div className="pointer-events-none absolute -bottom-32 right-28 h-64 w-64 rounded-full border-[35px] border-white/5" />
      </section>

      {/* KPI cards */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Platform Overview
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Current platform totals
            </p>
          </div>
          <button
            onClick={loadDashboard}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            ↻ Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Users"
            value={stats.users.total}
            subtitle={`${stats.users.owners} owners · ${stats.users.tenants} tenants`}
            icon="♙"
            color="bg-blue-50 text-blue-700"
            trend="All users"
          />
          <StatCard
            title="Total Properties"
            value={stats.properties.total}
            subtitle={`${stats.properties.available} currently available`}
            icon="⌂"
            color="bg-purple-50 text-purple-700"
            trend="Listings"
          />
          <StatCard
            title="Total Requests"
            value={totalRequests}
            subtitle="Rental + property visits"
            icon="▤"
            color="bg-amber-50 text-amber-700"
            trend="Activity"
          />
          <StatCard
            title="Pending Requests"
            value={pendingRequests}
            subtitle="Awaiting owner response"
            icon="◷"
            color="bg-rose-50 text-rose-700"
            trend="Needs attention"
          />
        </div>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm md:p-6">
          <div className="mb-6">
            <h2 className="font-bold text-slate-900">User Distribution</h2>
            <p className="mt-1 text-xs text-slate-500">
              Registered platform accounts by role
            </p>
          </div>

          <div className="space-y-5">
            <ProgressRow
              label="Property Owners"
              value={stats.users.owners}
              total={stats.users.total}
              color="bg-blue-600"
            />
            <ProgressRow
              label="Tenants"
              value={stats.users.tenants}
              total={stats.users.total}
              color="bg-emerald-500"
            />
            <ProgressRow
              label="Admins"
              value={Math.max(0, stats.users.total - stats.users.owners - stats.users.tenants)}
              total={stats.users.total}
              color="bg-violet-500"
            />
          </div>

          <div className="mt-7 grid grid-cols-3 gap-3 border-t border-slate-100 pt-5">
            <div>
              <p className="text-xl font-bold text-blue-700">{stats.users.owners}</p>
              <p className="text-xs text-slate-500">Owners</p>
            </div>
            <div>
              <p className="text-xl font-bold text-emerald-600">{stats.users.tenants}</p>
              <p className="text-xs text-slate-500">Tenants</p>
            </div>
            <div>
              <p className="text-xl font-bold text-violet-600">
                {Math.max(0, stats.users.total - stats.users.owners - stats.users.tenants)}
              </p>
              <p className="text-xs text-slate-500">Admins</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm md:p-6">
          <div className="mb-6">
            <h2 className="font-bold text-slate-900">Property Distribution</h2>
            <p className="mt-1 text-xs text-slate-500">
              Current listing availability status
            </p>
          </div>

          <div className="space-y-5">
            <ProgressRow
              label="Available"
              value={stats.properties.available}
              total={stats.properties.total}
              color="bg-emerald-500"
            />
            <ProgressRow
              label="Booked"
              value={stats.properties.booked}
              total={stats.properties.total}
              color="bg-amber-500"
            />
            <ProgressRow
              label="Rented"
              value={stats.properties.rented}
              total={stats.properties.total}
              color="bg-blue-600"
            />
          </div>

          <div className="mt-7 rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">
              Total listed properties
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {stats.properties.total}
            </p>
          </div>
        </div>
      </section>

      {/* Request analytics */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900">
            Request Analytics
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Status-wise breakdown of platform requests
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <RequestSummary
            title="Rental Applications"
            data={stats.rentalRequests}
            icon="▤"
          />
          <RequestSummary
            title="Property Visit Requests"
            data={stats.visits}
            icon="◷"
          />
        </div>
      </section>

      {/* Quick navigation */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900">
            Management Shortcuts
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Quickly access admin modules
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {quickLinks.map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className="group flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-md"
            >
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl ${item.color}`}>
                {item.icon}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-slate-800 group-hover:text-blue-700">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {item.description}
                </p>
              </div>
              <span className="text-xl text-slate-300 transition group-hover:translate-x-1 group-hover:text-blue-600">
                →
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Footer note */}
      <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
        <p className="text-sm font-semibold text-blue-900">
          Admin workspace
        </p>
        <p className="mt-1 text-xs leading-5 text-blue-700">
          Dashboard statistics are fetched from your Rentify database. Use
          Refresh to fetch the latest totals.
        </p>
      </div>
    </div>
  );
}
