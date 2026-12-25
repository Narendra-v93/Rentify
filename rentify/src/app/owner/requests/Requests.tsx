
"use client";

import { useEffect, useState } from "react";

type RentalRequest = {
  id: string;
  message: string | null;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: string;
  tenant: {
    id: string;
    name: string;
    phone: string | null;
  };
  property: {
    id: string;
    title: string;
    price: number;
    city: string;
    address: string;
    images: string[];
  };
};

export default function OwnerRequestsPage() {
  const [requests, setRequests] = useState<RentalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const fetchRequests = async () => {
    try {
      const response = await fetch("/api/rental-requests/owner", {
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
        throw new Error(data.message || "Requests load nahi ho payi.");
      }

      setRequests(data.requests || []);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const updateRequest = async (
    id: string,
    status: "ACCEPTED" | "REJECTED"
  ) => {
    try {
      setUpdatingId(id);
      setError("");

      const response = await fetch(`/api/rental-requests/${id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        window.location.href = "/login";
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Request update nahi hui.");
      }

      await fetchRequests();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-lg">Loading rental requests...</p>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Rental Requests
            </h1>
            <p className="text-gray-500 mt-2">
              Manage tenant requests for your properties.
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

        {requests.length === 0 ? (
          <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
            <h2 className="text-xl font-semibold text-gray-800">
              No Rental Requests Yet
            </h2>
            <p className="text-gray-500 mt-2">
              Jab koi tenant aapki property ke liye request bhejega,
              wo yahan dikhegi.
            </p>
          </div>
        ) : (
          <div className="grid gap-6">
            {requests.map((request) => (
              <div
                key={request.id}
                className="rounded-2xl bg-white p-6 shadow-sm border border-gray-100"
              >
                <div className="flex flex-wrap justify-between gap-3 mb-5">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      {request.property.title}
                    </h2>
                    <p className="text-gray-500 mt-1">
                      {request.property.address}, {request.property.city}
                    </p>
                  </div>

                  <span
                    className={`h-fit rounded-full px-4 py-2 text-sm font-semibold ${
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

                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    {request.property.images?.[0] && (
                      <img
                        src={request.property.images[0]}
                        alt={request.property.title}
                        className="w-full h-52 object-cover rounded-xl"
                      />
                    )}

                    <p className="text-xl font-bold text-blue-600 mt-3">
                      ₹{request.property.price.toLocaleString("en-IN")}
                      <span className="text-sm font-normal text-gray-500">
                        {" "}/ month
                      </span>
                    </p>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-lg font-bold text-gray-900">
                      Tenant Details
                    </h3>

                    <p className="text-gray-700">
                      <strong>Name:</strong> {request.tenant.name}
                    </p>

                    <p className="text-gray-700">
                      <strong>Phone:</strong>{" "}
                      {request.tenant.phone || "Not provided"}
                    </p>

                    <p className="text-gray-700">
                      <strong>Request Date:</strong>{" "}
                      {new Date(request.createdAt).toLocaleDateString("en-IN")}
                    </p>

                    <div className="rounded-lg bg-gray-50 p-4">
                      <p className="font-semibold text-gray-800 mb-1">
                        Tenant Message
                      </p>
                      <p className="text-gray-600">
                        {request.message || "No message provided."}
                      </p>
                    </div>
                  </div>
                </div>

                {request.status === "PENDING" && (
                  <div className="flex flex-wrap gap-3 mt-6">
                    <button
                      onClick={() =>
                        updateRequest(request.id, "ACCEPTED")
                      }
                      disabled={updatingId === request.id}
                      className="rounded-lg bg-green-600 px-6 py-3 font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                    >
                      {updatingId === request.id
                        ? "Updating..."
                        : "Accept Request"}
                    </button>

                    <button
                      onClick={() =>
                        updateRequest(request.id, "REJECTED")
                      }
                      disabled={updatingId === request.id}
                      className="rounded-lg bg-red-600 px-6 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      Reject Request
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
