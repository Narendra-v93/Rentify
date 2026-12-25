
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type RentalRequest = {
  id: string;
  message: string | null;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: string;
  property: {
    id: string;
    title: string;
    price: number;
    city: string;
    address: string;
    images: string[];
  };
};

export default function TenantRequestsPage() {
  const router = useRouter();
  const [requests, setRequests] = useState<RentalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchRequests = async () => {
      try {
        const userData = localStorage.getItem("rentify_user");

        if (!userData) {
          router.replace("/login");
          return;
        }

        try {
          const user = JSON.parse(userData);

          if (user.role !== "TENANT") {
            router.replace("/login");
            return;
          }
        } catch {
          router.replace("/login");
          return;
        }

        const response = await fetch("/api/rental-requests/tenant", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        const data = await response.json();

        if (response.status === 401) {
          router.replace("/login");
          return;
        }

        if (!response.ok) {
          throw new Error(
            data.error || data.message || "Requests load nahi hui."
          );
        }

        setRequests(data.requests || []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchRequests();
  }, [router]);

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">Loading your rental requests...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              My Rental Requests
            </h1>
            <p className="mt-2 text-gray-500">
              Track the status of your property rental requests.
            </p>
          </div>

          <button
            onClick={() => router.push("/tenant/dashboard")}
            className="rounded-lg bg-gray-900 px-5 py-3 text-white hover:bg-gray-700"
          >
            Back to Dashboard
          </button>
        </div>

        {error && (
          <div className="mb-6 rounded-lg bg-red-100 p-4 text-red-700">
            {error}
          </div>
        )}

        {requests.length === 0 ? (
          <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
            <div className="text-5xl mb-4">📩</div>
            <h2 className="text-xl font-bold text-gray-800">
              No Rental Requests Yet
            </h2>
            <p className="mt-2 text-gray-500">
              Aapne abhi tak kisi property ke liye request nahi bheji hai.
            </p>
            <button
              onClick={() => router.push("/tenant/dashboard")}
              className="mt-6 rounded-lg bg-blue-600 px-6 py-3 text-white hover:bg-blue-700"
            >
              Browse Properties
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {requests.map((request) => (
              <div
                key={request.id}
                className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm"
              >
                <div className="grid md:grid-cols-[240px_1fr]">
                  {request.property.images?.[0] ? (
                    <img
                      src={request.property.images[0]}
                      alt={request.property.title}
                      className="h-56 w-full object-cover md:h-full"
                    />
                  ) : (
                    <div className="flex h-56 items-center justify-center bg-gray-100 text-gray-400 md:h-full">
                      No Image
                    </div>
                  )}

                  <div className="p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <h2 className="text-xl font-bold text-gray-900">
                        {request.property.title}
                      </h2>

                      <span
                        className={`rounded-full px-4 py-2 text-sm font-semibold ${
                          request.status === "PENDING"
                            ? "bg-yellow-100 text-yellow-700"
                            : request.status === "ACCEPTED"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {request.status}
                      </span>
                    </div>

                    <p className="mt-2 text-gray-500">
                      {request.property.address}, {request.property.city}
                    </p>

                    <p className="mt-3 text-xl font-bold text-blue-600">
                      ₹{request.property.price.toLocaleString("en-IN")}
                      <span className="text-sm font-normal text-gray-500">
                        {" "}/ month
                      </span>
                    </p>

                    <div className="mt-5 rounded-lg bg-gray-50 p-4">
                      <p className="font-semibold text-gray-800">
                        Your Message
                      </p>
                      <p className="mt-1 text-gray-600">
                        {request.message || "No message provided."}
                      </p>
                    </div>

                    <p className="mt-4 text-sm text-gray-500">
                      Requested on:{" "}
                      {new Date(request.createdAt).toLocaleDateString("en-IN")}
                    </p>

                    <button
                      onClick={() =>
                        router.push(
                          `/tenant/properties/${request.property.id}`
                        )
                      }
                      className="mt-5 rounded-lg border border-blue-600 px-5 py-2 font-semibold text-blue-600 hover:bg-blue-50"
                    >
                      View Property
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
