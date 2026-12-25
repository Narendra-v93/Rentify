
"use client";

// export const instant = false;

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Stats {
  totalProperties: number;
  pendingRequests: number;
  acceptedRequests: number;
  rejectedRequests: number;
}

export default function OwnerDashboard() {
  const router = useRouter();

  const [ownerName, setOwnerName] = useState("Owner");
  const [stats, setStats] = useState<Stats>({
    totalProperties: 0,
    pendingRequests: 0,
    acceptedRequests: 0,
    rejectedRequests: 0,
  });
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const fetchStats = async () => {
      try {
        const userResponse = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        if (!userResponse.ok) {
          router.replace("/login");
          return;
        }

        const userData = await userResponse.json();
        const user = userData.user;

        if (!user || user.role !== "OWNER") {
          router.replace("/login");
          return;
        }

        if (!cancelled) {
          setOwnerName(user.name || "Owner");
        }

        const response = await fetch("/api/owner/stats", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Statistics load nahi hui.");
        }

        if (!cancelled) {
          setStats({
            totalProperties: data.stats.properties.total,
            pendingRequests: data.stats.rentalRequests.pending,
            acceptedRequests: data.stats.rentalRequests.accepted,
            rejectedRequests: data.stats.rentalRequests.rejected,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setStatsError(
            err instanceof Error ? err.message : "Something went wrong."
          );
        }
      } finally {
        if (!cancelled) {
          setStatsLoading(false);
        }
      }
    };

    fetchStats();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const statCards = [
    {
      title: "Total Properties",
      value: stats.totalProperties,
      icon: "🏠",
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      title: "Pending Requests",
      value: stats.pendingRequests,
      icon: "⏳",
      color: "text-yellow-600",
      bg: "bg-yellow-50",
    },
    {
      title: "Accepted Requests",
      value: stats.acceptedRequests,
      icon: "✅",
      color: "text-green-600",
      bg: "bg-green-50",
    },
    {
      title: "Rejected Requests",
      value: stats.rejectedRequests,
      icon: "❌",
      color: "text-red-600",
      bg: "bg-red-50",
    },
  ];

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-10">
          <h2 className="text-3xl font-bold text-gray-900">
            Welcome, {ownerName}!
          </h2>
          <p className="mt-2 text-gray-500">
            Manage your rental properties from your dashboard.
          </p>
        </div>

        <div className="mb-10">
          <h3 className="mb-5 text-xl font-bold text-gray-900">
            Dashboard Overview
          </h3>

          {statsError && (
            <div className="mb-5 rounded-lg bg-red-100 p-4 text-red-700">
              {statsError}
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {statCards.map((card) => (
              <div
                key={card.title}
                className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
              >
                <div
                  className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl text-2xl ${card.bg}`}
                >
                  {card.icon}
                </div>
                <p className="text-sm font-medium text-gray-500">
                  {card.title}
                </p>
                <h3 className={`mt-2 text-3xl font-bold ${card.color}`}>
                  {statsLoading ? "..." : card.value}
                </h3>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-gray-100 bg-white p-7 shadow-sm">
            <div className="mb-4 text-3xl">🏠</div>
            <h3 className="text-xl font-bold text-gray-900">Add New Property</h3>
            <p className="mt-2 text-gray-500">
              List a new property for rent on Rentify.
            </p>
            <button
              onClick={() => router.push("/owner/properties/add")}
              className="mt-6 w-full rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
            >
              Add Property
            </button>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-7 shadow-sm">
            <div className="mb-4 text-3xl">🏢</div>
            <h3 className="text-xl font-bold text-gray-900">My Properties</h3>
            <p className="mt-2 text-gray-500">
              View, edit and delete your listed properties.
            </p>
            <button
              onClick={() => router.push("/owner/properties")}
              className="mt-6 w-full rounded-lg bg-gray-900 px-5 py-3 font-semibold text-white hover:bg-gray-700"
            >
              View Properties
            </button>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-7 shadow-sm">
            <div className="mb-4 text-3xl">📩</div>
            <h3 className="text-xl font-bold text-gray-900">Rental Requests</h3>
            <p className="mt-2 text-gray-500">
              Check tenant requests and accept or reject them.
            </p>
            <button
              onClick={() => router.push("/owner/requests")}
              className="mt-6 w-full rounded-lg bg-green-600 px-5 py-3 font-semibold text-white hover:bg-green-700"
            >
              View Requests
            </button>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-7 shadow-sm">
            <div className="mb-4 text-3xl">📅</div>
            <h3 className="text-xl font-bold text-gray-900">
              Property Visit Requests
            </h3>
            <p className="mt-2 text-gray-500">
              View tenant visit bookings and accept or reject visit requests.
            </p>
            <button
              onClick={() => router.push("/owner/visits")}
              className="mt-6 w-full rounded-lg bg-purple-600 px-5 py-3 font-semibold text-white hover:bg-purple-700"
            >
              View Visit Requests
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
