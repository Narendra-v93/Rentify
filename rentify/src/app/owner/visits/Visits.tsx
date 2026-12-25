
"use client";

import { useEffect, useState } from "react";

type PropertyVisit = {
  id: string;
  visitDate: string;
  message: string | null;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: string;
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
  };
};

export default function OwnerVisitsPage() {
  const [visits, setVisits] = useState<PropertyVisit[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<
    "ALL" | "PENDING" | "ACCEPTED" | "REJECTED"
  >("ALL");

  const fetchVisits = async () => {
    try {
      setError("");

      const response = await fetch("/api/property-visits", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        window.location.href = "/login";
        return;
      }

      if (!response.ok) {
        throw new Error(data.error || "Visit requests load nahi hui.");
      }

      setVisits(data.visits || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVisits();
  }, []);

  const updateVisit = async (
    visitId: string,
    status: "ACCEPTED" | "REJECTED"
  ) => {
    try {
      setUpdatingId(visitId);
      setError("");

      const response = await fetch("/api/property-visits", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ visitId, status }),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        window.location.href = "/login";
        return;
      }

      if (!response.ok) {
        throw new Error(data.error || "Visit request update nahi hui.");
      }

      await fetchVisits();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredVisits =
    filter === "ALL"
      ? visits
      : visits.filter((visit) => visit.status === filter);

  const pendingCount = visits.filter(
    (visit) => visit.status === "PENDING"
  ).length;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-lg text-gray-600">Loading visit requests...</p>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Property Visit Requests
            </h1>
            <p className="mt-2 text-gray-500">
              Manage tenant requests to visit your properties.
            </p>
          </div>

          <a
            href="/owner/dashboard"
            className="rounded-lg bg-gray-900 px-5 py-3 text-white hover:bg-gray-700"
          >
            Back to Dashboard
          </a>
        </div>

        {error && (
          <div className="mb-6 rounded-lg bg-red-100 p-4 text-red-700">
            {error}
          </div>
        )}

        <div className="mb-6 grid gap-4 sm:grid-cols-4">
          {[
            { label: "Total Visits", value: visits.length },
            { label: "Pending", value: pendingCount },
            {
              label: "Accepted",
              value: visits.filter((v) => v.status === "ACCEPTED").length,
            },
            {
              label: "Rejected",
              value: visits.filter((v) => v.status === "REJECTED").length,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
            >
              <p className="text-sm text-gray-500">{item.label}</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {item.value}
              </p>
            </div>
          ))}
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          {(["ALL", "PENDING", "ACCEPTED", "REJECTED"] as const).map(
            (status) => (
              <button
                key={status}
                onClick={() => setFilter(status)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                  filter === status
                    ? "bg-gray-900 text-white"
                    : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-100"
                }`}
              >
                {status === "ALL" ? "All Visits" : status}
              </button>
            )
          )}
        </div>

        {filteredVisits.length === 0 ? (
          <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center shadow-sm">
            <div className="mb-3 text-5xl">📅</div>
            <h2 className="text-xl font-semibold text-gray-800">
              No Visit Requests Found
            </h2>
            <p className="mt-2 text-gray-500">
              {filter === "ALL"
                ? "Jab koi tenant visit request bhejega, wo yahan dikhegi."
                : `Abhi koi ${filter.toLowerCase()} visit request nahi hai.`}
            </p>
          </div>
        ) : (
          <div className="grid gap-6">
            {filteredVisits.map((visit) => (
              <div
                key={visit.id}
                className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
              >
                <div className="mb-5 flex flex-wrap justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      {visit.property.title}
                    </h2>
                    <p className="mt-1 text-gray-500">
                      {visit.property.address}, {visit.property.city}
                    </p>
                  </div>

                  <span
                    className={`h-fit rounded-full px-4 py-2 text-sm font-semibold ${
                      visit.status === "PENDING"
                        ? "bg-yellow-100 text-yellow-700"
                        : visit.status === "ACCEPTED"
                        ? "bg-green-100 text-green-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {visit.status}
                  </span>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    {visit.property.images?.[0] ? (
                      <img
                        src={visit.property.images[0]}
                        alt={visit.property.title}
                        className="h-56 w-full rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-56 items-center justify-center rounded-xl bg-gray-100 text-gray-400">
                        No Property Image
                      </div>
                    )}

                    <div className="mt-4 rounded-xl bg-purple-50 p-4">
                      <p className="text-sm font-semibold text-purple-700">
                        Requested Visit Date & Time
                      </p>
                      <p className="mt-2 text-lg font-bold text-gray-900">
                        {new Date(visit.visitDate).toLocaleDateString(
                          "en-IN",
                          {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          }
                        )}
                      </p>
                      <p className="mt-1 font-semibold text-gray-700">
                        {new Date(visit.visitDate).toLocaleTimeString(
                          "en-IN",
                          {
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-lg font-bold text-gray-900">
                      Tenant Details
                    </h3>

                    <div className="flex items-center gap-3">
                      {visit.tenant.image ? (
                        <img
                          src={visit.tenant.image}
                          alt={visit.tenant.name}
                          className="h-14 w-14 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-purple-100 text-xl font-bold text-purple-700">
                          {visit.tenant.name?.charAt(0).toUpperCase() || "T"}
                        </div>
                      )}

                      <div>
                        <p className="font-bold text-gray-900">
                          {visit.tenant.name}
                        </p>
                        <p className="text-sm text-gray-500">Tenant</p>
                      </div>
                    </div>

                    <p className="break-all text-gray-700">
                      <strong>Email:</strong> {visit.tenant.email}
                    </p>

                    <p className="text-gray-700">
                      <strong>Phone:</strong>{" "}
                      {visit.tenant.phone || "Not provided"}
                    </p>

                    <p className="text-gray-700">
                      <strong>Request Date:</strong>{" "}
                      {new Date(visit.createdAt).toLocaleDateString("en-IN")}
                    </p>

                    <div className="rounded-lg bg-gray-50 p-4">
                      <p className="mb-1 font-semibold text-gray-800">
                        Tenant Message
                      </p>
                      <p className="whitespace-pre-wrap text-gray-600">
                        {visit.message || "No message provided."}
                      </p>
                    </div>
                  </div>
                </div>

                {visit.status === "PENDING" && (
                  <div className="mt-6 flex flex-wrap gap-3">
                    <button
                      onClick={() => updateVisit(visit.id, "ACCEPTED")}
                      disabled={updatingId === visit.id}
                      className="rounded-lg bg-green-600 px-6 py-3 font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {updatingId === visit.id
                        ? "Updating..."
                        : "Accept Visit"}
                    </button>

                    <button
                      onClick={() => updateVisit(visit.id, "REJECTED")}
                      disabled={updatingId === visit.id}
                      className="rounded-lg bg-red-600 px-6 py-3 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Reject Visit
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
