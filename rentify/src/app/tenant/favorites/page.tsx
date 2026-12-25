
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

interface Property {
  id: string;
  title: string;
  description: string;
  price: number;
  address: string;
  city: string;
  bedrooms: number;
  bathrooms: number;
  images: string[];
  propertyType?: string;
}

interface Favorite {
  id: string;
  propertyId: string;
  property: Property;
}

export default function FavoritesPage() {
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const fetchFavorites = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/favorites", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load favorites.");
      }

      setFavorites(data.favorites || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFavorites();
  }, [fetchFavorites]);

  const removeFavorite = async (propertyId: string) => {
    setRemovingId(propertyId);
    setError("");

    try {
      const response = await fetch("/api/favorites", {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ propertyId }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to remove favorite.");
      }

      setFavorites((previous) =>
        previous.filter((item) => item.propertyId !== propertyId)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setRemovingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-lg font-semibold text-gray-600">
          Loading your favorites...
        </p>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900">
              My Favorites ❤️
            </h1>
            <p className="mt-2 text-gray-600">
              All your saved properties in one place.
            </p>
          </div>

          <Link
            href="/tenant/dashboard"
            className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
          >
            Browse Properties
          </Link>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        {favorites.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white px-5 py-16 text-center shadow-sm">
            <div className="mb-4 text-6xl">💔</div>
            <h2 className="text-2xl font-bold text-gray-800">
              No Favorites Yet
            </h2>
            <p className="mt-2 text-gray-500">
              You haven't saved any properties yet.
            </p>
            <Link
              href="/tenant/dashboard"
              className="mt-6 inline-block rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700"
            >
              Explore Properties
            </Link>
          </div>
        ) : (
          <>
            <p className="mb-5 font-semibold text-gray-700">
              {favorites.length} saved{" "}
              {favorites.length === 1 ? "property" : "properties"}
            </p>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {favorites.map((favorite) => {
                const property = favorite.property;

                return (
                  <div
                    key={favorite.id}
                    className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:shadow-lg"
                  >
                    <div className="relative h-56 bg-gray-200">
                      {property.images?.length > 0 ? (
                        <img
                          src={property.images[0]}
                          alt={property.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-gray-500">
                          No Image Available
                        </div>
                      )}

                      <button
                        onClick={() => removeFavorite(property.id)}
                        disabled={removingId === property.id}
                        aria-label="Remove from favorites"
                        title="Remove from favorites"
                        className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-2xl shadow-md transition hover:scale-110 disabled:opacity-50"
                      >
                        {removingId === property.id ? "..." : "❤️"}
                      </button>

                      {property.propertyType && (
                        <span className="absolute bottom-3 left-3 rounded-full bg-white px-3 py-1 text-xs font-bold text-blue-700 shadow">
                          {property.propertyType}
                        </span>
                      )}
                    </div>

                    <div className="p-5">
                      <h2 className="truncate text-xl font-bold text-gray-900">
                        {property.title}
                      </h2>

                      <p className="mt-2 text-sm text-gray-500">
                        📍 {property.city}, {property.address}
                      </p>

                      <p className="mt-3 text-2xl font-extrabold text-blue-600">
                        ₹{property.price.toLocaleString("en-IN")}
                        <span className="text-sm font-medium text-gray-500">
                          {" "}/ month
                        </span>
                      </p>

                      <div className="mt-4 flex gap-4 border-t pt-4 text-sm text-gray-600">
                        <span>🛏️ {property.bedrooms} Bedrooms</span>
                        <span>🚿 {property.bathrooms} Bathrooms</span>
                      </div>

                      <Link
                        href={`/tenant/properties/${property.id}`}
                        className="mt-5 block rounded-lg bg-blue-600 py-3 text-center font-semibold text-white hover:bg-blue-700"
                      >
                        View Details
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
