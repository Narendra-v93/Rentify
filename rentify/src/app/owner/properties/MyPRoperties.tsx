
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Property {
  id: string;
  title: string;
  price: number;
  city: string;
  address: string;
  bedrooms: number;
  bathrooms: number;
  images: string[];
}

export default function MyPropertiesPage() {
  const router = useRouter();

  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const userData = localStorage.getItem("rentify_user");

    if (!userData) {
      router.replace("/login");
      return;
    }

    try {
      const user = JSON.parse(userData);

      if (user.role !== "OWNER") {
        router.replace("/tenant/dashboard");
        return;
      }
    } catch {
      router.replace("/login");
      return;
    }

    const fetchProperties = async () => {
      try {
        const response = await fetch("/api/properties", {
          credentials: "same-origin",
          cache: "no-store",
        });

        const data = await response.json();

        if (response.status === 401) {
          router.replace("/login");
          return;
        }

        if (!response.ok) {
          throw new Error(data.error || data.message || "Failed to load properties");
        }

        setProperties(data.properties || []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProperties();
  }, [router]);

  const handleDelete = async (property: Property) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${property.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(property.id);
    setError("");

    try {
      const response = await fetch("/api/properties", {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: property.id }),
      });

      const data = await response.json();

      if (response.status === 401) {
        router.replace("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(data.error || data.message || "Failed to delete property");
      }

      setProperties((currentProperties) =>
        currentProperties.filter((item) => item.id !== property.id)
      );

      alert("Property deleted successfully!");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete property"
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return <div className="p-10 text-center">Loading properties...</div>;
  }

  return (
    <main className="min-h-screen bg-gray-50 p-6 md:p-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              My Properties
            </h1>
            <p className="mt-2 text-gray-500">
              Manage all your rental properties.
            </p>
          </div>

          <button
            onClick={() => router.push("/owner/properties/add")}
            className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
          >
            + Add Property
          </button>
        </div>

        {error && (
          <p className="mb-5 rounded-lg bg-red-100 p-4 text-red-700">
            {error}
          </p>
        )}

        {properties.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center">
            <h2 className="text-xl font-semibold text-gray-800">
              No properties found
            </h2>
            <p className="mt-2 text-gray-500">
              Start by adding your first rental property.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {properties.map((property) => (
              <div
                key={property.id}
                className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
              >
                {property.images?.[0] ? (
                  <img
                    src={property.images[0]}
                    alt={property.title}
                    className="h-52 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-52 items-center justify-center bg-gray-200 text-gray-500">
                    No Image
                  </div>
                )}

                <div className="p-5">
                  <h2 className="text-xl font-bold text-gray-900">
                    {property.title}
                  </h2>

                  <p className="mt-2 text-sm text-gray-500">
                    {property.address}, {property.city}
                  </p>

                  <p className="mt-4 text-2xl font-bold text-blue-600">
                    ₹{property.price.toLocaleString("en-IN")}
                    <span className="text-sm font-normal text-gray-500">
                      {" "}/ month
                    </span>
                  </p>

                  <div className="mt-4 flex gap-5 text-sm text-gray-600">
                    <span>{property.bedrooms} Bedrooms</span>
                    <span>{property.bathrooms} Bathrooms</span>
                  </div>

                  <div className="mt-5 flex gap-3">
                    <button
                      onClick={() =>
                        router.push(`/owner/properties/edit/${property.id}`)
                      }
                      className="flex-1 rounded-xl bg-amber-500 px-3 py-3 font-semibold text-white transition hover:bg-amber-600"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() => handleDelete(property)}
                      disabled={deletingId === property.id}
                      className="flex-1 rounded-xl bg-red-600 px-3 py-3 font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {deletingId === property.id ? "Deleting..." : "Delete"}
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