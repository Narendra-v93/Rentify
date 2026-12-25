
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type StatsData = {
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

type Activity = {
  id: string;
  type: "RENTAL_REQUEST" | "PROPERTY_VISIT";
  status: string;
  personName: string;
  propertyTitle: string;
  createdAt: string;
  visitDate?: string;
};

type Premium = {
  isActive: boolean;
  planName: string | null;
  interval: string | null;
  startsAt: string | null;
  endsAt: string | null;
};

type DashboardData = {
  stats: StatsData;
  premium: Premium;
  recentActivity: Activity[];
};

const emptyData: DashboardData = {
  stats: {
    properties: { total: 0, available: 0, booked: 0, rented: 0 },
    rentalRequests: { total: 0, pending: 0, accepted: 0, rejected: 0 },
    visits: { total: 0, pending: 0, accepted: 0, rejected: 0 },
  },
  premium: {
    isActive: false,
    planName: null,
    interval: null,
    startsAt: null,
    endsAt: null,
  },
  recentActivity: [],
};

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getStatusStyle(status: string) {
  switch (status) {
    case "ACCEPTED":
      return "bg-emerald-50 text-emerald-700";
    case "REJECTED":
      return "bg-red-50 text-red-700";
    default:
      return "bg-amber-50 text-amber-700";
  }
}

function StatCard({
  title,
  value,
  subtitle,
  icon,
  color,
  delay,
}: {
  title: string;
  value: number;
  subtitle: string;
  icon: string;
  color: string;
  delay: number;
}) {
  return (
    <div
      className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
      style={{ animation: `statsFadeUp .5s ease both`, animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
          <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl text-xl ${color}`}>
          {icon}
        </div>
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
  const percentage = total > 0 ? (value / total) * 100 : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-semibold text-slate-900">{value}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-1000 ease-out ${color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

export default function OwnerStatsPage() {
  const [data, setData] = useState<DashboardData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/owner/stats", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || result.error || "Statistics load nahi ho paayi."
        );
      }

      setData(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const { properties, rentalRequests, visits } = data.stats;

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
          <p className="mt-4 text-sm font-medium text-slate-500">
            Loading your statistics...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
        <div className="text-3xl">⚠️</div>
        <h2 className="mt-3 text-lg font-bold text-red-800">
          Statistics load nahi ho paayi
        </h2>
        <p className="mt-2 text-sm text-red-700">{error}</p>
        <button
          onClick={fetchStats}
          className="mt-5 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-7 pb-10">
      <style jsx global>{`
        @keyframes statsFadeUp {
          from {
            opacity: 0;
            transform: translateY(18px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-blue-600">
            OWNER ANALYTICS
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Statistics Overview
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Track your properties, rental requests and visits.
          </p>
        </div>

        <button
          onClick={fetchStats}
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 sm:self-auto"
        >
          <span>↻</span> Refresh Data
        </button>
      </div>

      {/* Main statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Properties"
          value={properties.total}
          subtitle="Properties listed by you"
          icon="🏠"
          color="bg-blue-50 text-blue-600"
          delay={0}
        />
        <StatCard
          title="Rental Requests"
          value={rentalRequests.total}
          subtitle={`${rentalRequests.pending} waiting for response`}
          icon="📩"
          color="bg-violet-50 text-violet-600"
          delay={80}
        />
        <StatCard
          title="Visit Requests"
          value={visits.total}
          subtitle={`${visits.pending} visits pending`}
          icon="📅"
          color="bg-amber-50 text-amber-600"
          delay={160}
        />
        <StatCard
          title="Accepted Rentals"
          value={rentalRequests.accepted}
          subtitle="Accepted rental requests"
          icon="✓"
          color="bg-emerald-50 text-emerald-600"
          delay={240}
        />
      </div>

      {/* Property overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Property Overview
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Availability of your listed properties
              </p>
            </div>
            <span className="text-2xl">🏘️</span>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-3">
            {[
              { label: "Available", value: properties.available, color: "text-emerald-600", bg: "bg-emerald-50" },
              { label: "Booked", value: properties.booked, color: "text-blue-600", bg: "bg-blue-50" },
              { label: "Rented", value: properties.rented, color: "text-violet-600", bg: "bg-violet-50" },
              { label: "Total", value: properties.total, color: "text-slate-800", bg: "bg-slate-100" },
            ].map((item) => (
              <div key={item.label} className={`rounded-xl p-4 ${item.bg}`}>
                <p className="text-sm text-slate-500">{item.label}</p>
                <p className={`mt-1 text-2xl font-bold ${item.color}`}>
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <ProgressRow
            label="Available properties"
            value={properties.available}
            total={properties.total}
            color="bg-emerald-500"
          />
          <div className="mt-4">
            <ProgressRow
              label="Booked properties"
              value={properties.booked}
              total={properties.total}
              color="bg-blue-500"
            />
          </div>
          <div className="mt-4">
            <ProgressRow
              label="Rented properties"
              value={properties.rented}
              total={properties.total}
              color="bg-violet-500"
            />
          </div>

          <Link
            href="/owner/properties"
            className="mt-6 inline-flex text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            Manage Properties →
          </Link>
        </section>

        {/* Rental requests */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Rental Requests
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Current request status breakdown
              </p>
            </div>
            <span className="text-2xl">📨</span>
          </div>

          <div className="mb-6 flex items-center justify-center">
            <div
              className="relative flex h-40 w-40 items-center justify-center rounded-full"
              style={{
                background: `conic-gradient(
                  #f59e0b 0% ${rentalRequests.total ? rentalRequests.pending / rentalRequests.total * 100 : 0}%,
                  #10b981 ${rentalRequests.total ? rentalRequests.pending / rentalRequests.total * 100 : 0}% ${rentalRequests.total ? (rentalRequests.pending + rentalRequests.accepted) / rentalRequests.total * 100 : 0}%,
                  #ef4444 ${rentalRequests.total ? (rentalRequests.pending + rentalRequests.accepted) / rentalRequests.total * 100 : 0}% 100%
                )`,
              }}
            >
              <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white">
                <span className="text-3xl font-bold text-slate-900">
                  {rentalRequests.total}
                </span>
                <span className="text-xs text-slate-500">Total Requests</span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <ProgressRow
              label="Pending"
              value={rentalRequests.pending}
              total={rentalRequests.total}
              color="bg-amber-500"
            />
            <ProgressRow
              label="Accepted"
              value={rentalRequests.accepted}
              total={rentalRequests.total}
              color="bg-emerald-500"
            />
            <ProgressRow
              label="Rejected"
              value={rentalRequests.rejected}
              total={rentalRequests.total}
              color="bg-red-500"
            />
          </div>

          <Link
            href="/owner/requests"
            className="mt-6 inline-flex text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            View Rental Requests →
          </Link>
        </section>
      </div>

      {/* Visits and premium */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Property Visits
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Visit request status breakdown
              </p>
            </div>
            <span className="text-2xl">🗓️</span>
          </div>

          <div className="mb-6 flex items-end gap-3">
            <p className="text-4xl font-bold text-slate-900">{visits.total}</p>
            <p className="pb-1 text-sm text-slate-500">Total visit requests</p>
          </div>

          <div className="space-y-5">
            <ProgressRow
              label="Pending"
              value={visits.pending}
              total={visits.total}
              color="bg-amber-500"
            />
            <ProgressRow
              label="Accepted"
              value={visits.accepted}
              total={visits.total}
              color="bg-emerald-500"
            />
            <ProgressRow
              label="Rejected"
              value={visits.rejected}
              total={visits.total}
              color="bg-red-500"
            />
          </div>

          <Link
            href="/owner/visits"
            className="mt-6 inline-flex text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            View Visit Requests →
          </Link>
        </section>

        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-blue-800 p-6 text-white shadow-sm">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-blue-400/10 blur-2xl" />
          <div className="relative">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-blue-100">
                OWNER MEMBERSHIP
              </span>
              <span className="text-3xl">✦</span>
            </div>

            <h2 className="mt-6 text-2xl font-bold">
              {data.premium.isActive ? "Premium Active" : "Upgrade to Premium"}
            </h2>

            <p className="mt-2 max-w-sm text-sm leading-6 text-blue-100">
              {data.premium.isActive
                ? `Your ${data.premium.planName} membership is currently active.`
                : "Unlock more opportunities and grow your rental business with Rentify Premium."}
            </p>

            {data.premium.isActive && data.premium.endsAt && (
              <div className="mt-5 rounded-xl border border-white/10 bg-white/10 p-4">
                <p className="text-xs text-blue-200">Membership valid until</p>
                <p className="mt-1 text-lg font-bold">
                  {formatDate(data.premium.endsAt)}
                </p>
              </div>
            )}

            <Link
              href="/premium"
              className="mt-6 inline-flex items-center rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-900 transition hover:bg-blue-50"
            >
              {data.premium.isActive ? "View Membership" : "Explore Premium"} →
            </Link>
          </div>
        </section>
      </div>

      {/* Recent activity */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:p-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Recent Activity
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Latest rental and visit requests
            </p>
          </div>
          <span className="text-sm text-slate-400">
            Latest {data.recentActivity.length} activities
          </span>
        </div>

        {data.recentActivity.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <div className="text-4xl">📭</div>
            <p className="mt-3 font-semibold text-slate-700">
              No activity yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Your latest requests will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.recentActivity.map((activity) => (
              <div
                key={activity.id}
                className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-lg">
                    {activity.type === "RENTAL_REQUEST" ? "🏠" : "📅"}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {activity.personName}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {activity.type === "RENTAL_REQUEST"
                        ? "Rental request"
                        : "Property visit"}{" "}
                      · {activity.propertyTitle}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {formatDate(activity.createdAt)}
                      {activity.visitDate
                        ? ` · Visit: ${formatDate(activity.visitDate)}`
                        : ""}
                    </p>
                  </div>
                </div>

                <span
                  className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(activity.status)}`}
                >
                  {activity.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
