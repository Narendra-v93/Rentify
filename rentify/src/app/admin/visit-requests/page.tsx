
"use client";

import { useCallback, useEffect, useState } from "react";

type VisitRequest = {
  id: string;
  tenantId: string;
  propertyId: string;
  visitDate: string;
  message: string | null;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: string;
  updatedAt: string;
  tenant: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    image: string | null;
  };
  property: {
    id: string;
    title: string;
    address: string;
    city: string;
    images: string[];
    owner: {
      id: string;
      name: string;
      email: string;
      phone: string | null;
      image: string | null;
    };
  };
};

type Stats = {
  total: number;
  pending: number;
  accepted: number;
  rejected: number;
};

const emptyStats: Stats = {
  total: 0,
  pending: 0,
  accepted: 0,
  rejected: 0,
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PENDING: "bg-amber-50 text-amber-700 border-amber-200",
    ACCEPTED: "bg-emerald-50 text-emerald-700 border-emerald-200",
    REJECTED: "bg-rose-50 text-rose-700 border-rose-200",
  };

  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${
        styles[status] || "bg-gray-100 text-gray-700"
      }`}
    >
      {status}
    </span>
  );
}

function Avatar({
  image,
  name,
}: {
  image: string | null;
  name: string;
}) {
  if (image) {
    return (
      <img
        src={image}
        alt={name}
        className="h-11 w-11 rounded-full object-cover"
      />
    );
  }

  return (
    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
      {name?.charAt(0)?.toUpperCase() || "U"}
    </div>
  );
}

export default function AdminVisitRequestsPage() {
  const [visits, setVisits] = useState<VisitRequest[]>([]);
  const [stats, setStats] = useState<Stats>(emptyStats);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedVisit, setSelectedVisit] =
    useState<VisitRequest | null>(null);

  const fetchVisits = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const userData = localStorage.getItem("rentify_user");

      if (!userData) {
        setError("Please login as an admin.");
        return;
      }

      let user;

      try {
        user = JSON.parse(userData);
      } catch {
        localStorage.removeItem("rentify_user");
        setError("Invalid login data. Please login again.");
        return;
      }

      if (user.role !== "ADMIN") {
        setError("Admin access required.");
        return;
      }

      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (status !== "ALL") params.set("status", status);

      const response = await fetch(
        `/api/admin/visit-requests?${params.toString()}`,
        {
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load visit requests.");
      }

      setVisits(data.visits || []);
      setStats(data.stats || emptyStats);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchVisits();
    }, 300);

    return () => clearTimeout(timer);
  }, [fetchVisits]);

  const statusOptions = [
    { label: "All Visits", value: "ALL", count: stats.total },
    { label: "Pending", value: "PENDING", count: stats.pending },
    { label: "Accepted", value: "ACCEPTED", count: stats.accepted },
    { label: "Rejected", value: "REJECTED", count: stats.rejected },
  ];

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold text-indigo-600">
            MANAGEMENT / VISIT REQUESTS
          </p>
          <h1 className="mt-2 text-2xl font-black text-slate-900 sm:text-3xl">
            Property Visit Requests
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor property visit bookings submitted by tenants.
          </p>
        </div>

        <button
          onClick={fetchVisits}
          disabled={loading}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:opacity-50"
        >
          ↻ Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Visits",
            value: stats.total,
            icon: "◷",
            color: "bg-indigo-50 text-indigo-700",
          },
          {
            label: "Pending",
            value: stats.pending,
            icon: "⏳",
            color: "bg-amber-50 text-amber-700",
          },
          {
            label: "Accepted",
            value: stats.accepted,
            icon: "✓",
            color: "bg-emerald-50 text-emerald-700",
          },
          {
            label: "Rejected",
            value: stats.rejected,
            icon: "✕",
            color: "bg-rose-50 text-rose-700",
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  {item.label}
                </p>
                <p className="mt-2 text-3xl font-black text-slate-900">
                  {item.value}
                </p>
              </div>
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl text-xl ${item.color}`}
              >
                {item.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row">
          <div className="relative flex-1">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
              🔍
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tenant, property, owner, email or city..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {statusOptions.map((option) => (
            <button
              key={option.value}
              onClick={() => setStatus(option.value)}
              className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                status === option.value
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {option.label} ({option.count})
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 sm:flex-row sm:items-center">
          <p>{error}</p>
          <button onClick={fetchVisits} className="font-bold underline">
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-16 text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
          <p className="mt-4 text-sm font-medium text-slate-500">
            Loading visit requests...
          </p>
        </div>
      ) : !error && visits.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="text-4xl">📭</div>
          <h3 className="mt-4 text-lg font-bold text-slate-800">
            No visit requests found
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Try changing your search or status filter.
          </p>
        </div>
      ) : (
        !error && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="font-bold text-slate-800">
                Visit Applications
              </h2>
              <span className="text-xs font-semibold text-slate-500">
                {visits.length} records
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Tenant</th>
                    <th className="px-5 py-4">Property</th>
                    <th className="px-5 py-4">Owner</th>
                    <th className="px-5 py-4">Visit Date</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {visits.map((visit) => (
                    <tr
                      key={visit.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar
                            image={visit.tenant.image}
                            name={visit.tenant.name}
                          />
                          <div>
                            <p className="font-bold text-slate-800">
                              {visit.tenant.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {visit.tenant.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <p className="max-w-[200px] truncate font-bold text-slate-800">
                          {visit.property.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {visit.property.city}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-700">
                          {visit.property.owner.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {visit.property.owner.email}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {formatDate(visit.visitDate)}
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge status={visit.status} />
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => setSelectedVisit(visit)}
                          className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {selectedVisit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
          onClick={() => setSelectedVisit(null)}
        >
          <div
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Visit Request Details
                </p>
                <h2 className="mt-1 text-lg font-black text-slate-900">
                  Property Visit Booking
                </h2>
              </div>
              <button
                onClick={() => setSelectedVisit(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xl text-slate-600 hover:bg-slate-200"
              >
                ×
              </button>
            </div>

            <div className="space-y-6 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">Visit Request ID</p>
                  <p className="mt-1 break-all text-sm font-semibold text-slate-700">
                    {selectedVisit.id}
                  </p>
                </div>
                <StatusBadge status={selectedVisit.status} />
              </div>

              <section>
                <h3 className="mb-3 font-bold text-slate-900">
                  Property Information
                </h3>
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  {selectedVisit.property.images?.[0] && (
                    <img
                      src={selectedVisit.property.images[0]}
                      alt={selectedVisit.property.title}
                      className="h-48 w-full object-cover"
                    />
                  )}
                  <div className="space-y-2 p-4">
                    <h4 className="text-lg font-bold text-slate-900">
                      {selectedVisit.property.title}
                    </h4>
                    <p className="text-sm text-slate-500">
                      {selectedVisit.property.address},{" "}
                      {selectedVisit.property.city}
                    </p>
                  </div>
                </div>
              </section>

              <div className="grid gap-5 sm:grid-cols-2">
                <section className="rounded-xl border border-slate-200 p-4">
                  <h3 className="mb-3 font-bold text-slate-900">
                    Tenant Details
                  </h3>
                  <div className="flex items-center gap-3">
                    <Avatar
                      image={selectedVisit.tenant.image}
                      name={selectedVisit.tenant.name}
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800">
                        {selectedVisit.tenant.name}
                      </p>
                      <p className="break-all text-xs text-slate-500">
                        {selectedVisit.tenant.email}
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm text-slate-600">
                    Phone: {selectedVisit.tenant.phone || "Not provided"}
                  </p>
                </section>

                <section className="rounded-xl border border-slate-200 p-4">
                  <h3 className="mb-3 font-bold text-slate-900">
                    Property Owner
                  </h3>
                  <div className="flex items-center gap-3">
                    <Avatar
                      image={selectedVisit.property.owner.image}
                      name={selectedVisit.property.owner.name}
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800">
                        {selectedVisit.property.owner.name}
                      </p>
                      <p className="break-all text-xs text-slate-500">
                        {selectedVisit.property.owner.email}
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm text-slate-600">
                    Phone: {selectedVisit.property.owner.phone || "Not provided"}
                  </p>
                </section>
              </div>

              <section className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-indigo-50 p-4">
                  <p className="text-xs font-semibold text-indigo-600">
                    Scheduled Visit Date
                  </p>
                  <p className="mt-1 text-sm font-bold text-indigo-900">
                    {formatDate(selectedVisit.visitDate)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    Request Submitted
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-800">
                    {formatDate(selectedVisit.createdAt)}
                  </p>
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 p-4">
                <h3 className="font-bold text-slate-900">
                  Tenant Message
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                  {selectedVisit.message || "No message provided."}
                </p>
              </section>

              <section className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-500">
                  Last Updated
                </p>
                <p className="mt-1 text-sm font-bold text-slate-800">
                  {formatDate(selectedVisit.updatedAt)}
                </p>
              </section>

              <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-800">
                <strong>Admin monitoring mode:</strong> Visit decisions are
                managed by the property owner. Admin can view the booking but
                cannot change its status here.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
