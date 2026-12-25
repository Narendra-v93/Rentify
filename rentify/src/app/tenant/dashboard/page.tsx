
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

interface Property {
  id: string;
  title: string;
  description: string;
  propertyType: string;
  availability: string;
  furnishing?: string;
  amenities?: string[];
  price: number;
  address: string;
  city: string;
  bedrooms: number;
  bathrooms: number;
  images: string[];
  createdAt?: string;
}

const propertyTypeLabels: Record<string, string> = {
  FLAT: "Flat / Apartment",
  HOUSE: "Independent House",
  VILLA: "Villa",
  PG: "PG",
  ROOM: "Room",
};

const availabilityLabels: Record<string, string> = {
  AVAILABLE: "Available",
  BOOKED: "Booked",
  RENTED: "Rented",
};

const availabilityStyles: Record<string, string> = {
  AVAILABLE: "bg-green-100 text-green-700",
  BOOKED: "bg-yellow-100 text-yellow-700",
  RENTED: "bg-red-100 text-red-700",
};

const furnishingLabels: Record<string, string> = {
  FURNISHED: "Furnished",
  SEMI_FURNISHED: "Semi Furnished",
  UNFURNISHED: "Unfurnished",
};

export default function TenantDashboard() {
  const router = useRouter();

  const [properties, setProperties] = useState<Property[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [favoriteLoading, setFavoriteLoading] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isPremium, setIsPremium] = useState(false);
  const [showComparison, setShowComparison] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedType, setSelectedType] = useState("");
  const [minRent, setMinRent] = useState("");
  const [maxRent, setMaxRent] = useState("");
  const [sortBy, setSortBy] = useState("latest");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialCity = params.get("city")?.trim().slice(0, 80) ?? "";
    const initialType = params.get("type")?.trim().toUpperCase() ?? "";
    if (initialCity) setSelectedCity(initialCity);
    if (["FLAT", "HOUSE", "VILLA", "PG", "ROOM"].includes(initialType)) {
      setSelectedType(initialType);
    }
    if (initialCity || initialType) {
      setSearch("");
    }
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // The server session is authoritative; localStorage is only client-controlled data.
        const sessionResponse = await fetch("/api/auth/me", {
          credentials: "same-origin",
          cache: "no-store",
        });

        if (!sessionResponse.ok) {
          router.replace("/login");
          return;
        }

        const sessionData = await sessionResponse.json();
        const role = sessionData?.user?.role;

        if (role !== "TENANT") {
          if (role === "OWNER") router.replace("/owner/dashboard");
          else if (role === "ADMIN") router.replace("/admin/dashboard");
          else router.replace("/login");
          return;
        }

        const [propertyResponse, favoriteResponse, premiumResponse] =
          await Promise.all([
            fetch("/api/properties/browse", {
              credentials: "same-origin",
              cache: "no-store",
            }),
            fetch("/api/favorites", {
              credentials: "same-origin",
              cache: "no-store",
            }),
            fetch("/api/premium/me", {
              credentials: "same-origin",
              cache: "no-store",
            }),
          ]);

        if (propertyResponse.status === 401 || propertyResponse.status === 403) {
          router.replace("/login");
          return;
        }

        if (favoriteResponse.status === 401 || favoriteResponse.status === 403) {
          router.replace("/login");
          return;
        }

        const propertyData = await propertyResponse.json();
        const favoriteData = await favoriteResponse.json();
        const premiumData = premiumResponse.ok
          ? await premiumResponse.json()
          : null;

        if (!propertyResponse.ok) {
          throw new Error(propertyData.error || "Failed to load properties");
        }

        if (!favoriteResponse.ok) {
          throw new Error(favoriteData.error || "Failed to load favorites");
        }

        setProperties(propertyData.properties || []);
        setIsPremium(premiumData?.premium?.isPremium === true);

        setFavoriteIds(
          (favoriteData.favorites || []).map(
            (favorite: { propertyId: string }) => favorite.propertyId
          )
        );
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router]);

  const toggleFavorite = async (propertyId: string) => {
    if (favoriteLoading.includes(propertyId)) return;

    const isFavorite = favoriteIds.includes(propertyId);

    setFavoriteLoading((prev) => [...prev, propertyId]);

    try {
      const response = await fetch("/api/favorites", {
        method: isFavorite ? "DELETE" : "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ propertyId }),
      });

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Favorite action failed");
      }

      setFavoriteIds((prev) =>
        isFavorite
          ? prev.filter((id) => id !== propertyId)
          : [...prev, propertyId]
      );
    } catch (err) {
      alert(
        err instanceof Error ? err.message : "Something went wrong"
      );
    } finally {
      setFavoriteLoading((prev) =>
        prev.filter((id) => id !== propertyId)
      );
    }
  };

  const toggleCompare = (propertyId: string) => {
    // If already selected, always allow removing it.
    if (compareIds.includes(propertyId)) {
      setCompareIds((prev) => prev.filter((id) => id !== propertyId));
      return;
    }

    // Keep the Free plan limit check outside the state updater.
    if (!isPremium && compareIds.length >= 3) {
      alert(
        "Free plan में आप अधिकतम 3 properties compare कर सकते हैं। Unlimited comparison के लिए Tenant Premium लें।"
      );
      return;
    }

    setCompareIds((prev) => {
      // Prevent adding the same property twice.
      if (prev.includes(propertyId)) return prev;
      return [...prev, propertyId];
    });
  };

  const compareProperties = useMemo(
    () =>
      compareIds
        .map((id) => properties.find((property) => property.id === id))
        .filter((property): property is Property => Boolean(property)),
    [compareIds, properties]
  );

  const cities = useMemo(() => {
    return [...new Set(properties.map((p) => p.city).filter(Boolean))].sort();
  }, [properties]);

  const filteredProperties = useMemo(() => {
    const result = properties.filter((property) => {
      const searchText = search.trim().toLowerCase();

      const matchesSearch =
        !searchText ||
        property.title.toLowerCase().includes(searchText) ||
        property.city.toLowerCase().includes(searchText) ||
        property.address.toLowerCase().includes(searchText);

      const matchesCity =
        !selectedCity || property.city === selectedCity;

      const matchesType =
        !selectedType || property.propertyType === selectedType;

      const matchesMin =
        minRent === "" || property.price >= Number(minRent);

      const matchesMax =
        maxRent === "" || property.price <= Number(maxRent);

      return (
        matchesSearch &&
        matchesCity &&
        matchesType &&
        matchesMin &&
        matchesMax
      );
    });

    if (sortBy === "lowToHigh") {
      result.sort((a, b) => a.price - b.price);
    } else if (sortBy === "highToLow") {
      result.sort((a, b) => b.price - a.price);
    } else {
      result.sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
      );
    }

    return result;
  }, [
    properties,
    search,
    selectedCity,
    selectedType,
    minRent,
    maxRent,
    sortBy,
  ]);

  const resetFilters = () => {
    setSearch("");
    setSelectedCity("");
    setSelectedType("");
    setMinRent("");
    setMaxRent("");
    setSortBy("latest");
  };

  const comparisonRows = [
    {
      label: "Monthly Rent",
      value: (p: Property) => `₹${p.price.toLocaleString("en-IN")}`,
    },
    {
      label: "Property Type",
      value: (p: Property) =>
        propertyTypeLabels[p.propertyType] || p.propertyType || "—",
    },
    {
      label: "Availability",
      value: (p: Property) =>
        availabilityLabels[p.availability] || p.availability || "—",
    },
    {
      label: "Furnishing",
      value: (p: Property) =>
        furnishingLabels[p.furnishing || ""] || "Not specified",
    },
    {
      label: "Location",
      value: (p: Property) => `${p.address}, ${p.city}`,
    },
    {
      label: "Bedrooms",
      value: (p: Property) => String(p.bedrooms),
    },
    {
      label: "Bathrooms",
      value: (p: Property) => String(p.bathrooms),
    },
    {
      label: "Amenities",
      value: (p: Property) =>
        p.amenities?.length ? p.amenities.join(", ") : "Not specified",
    },
    {
      label: "Description",
      value: (p: Property) => p.description || "—",
    },
  ];

  return (
    <main className="min-h-screen bg-gray-50">
      <section className="relative overflow-hidden bg-slate-950 px-5 py-10 text-white sm:px-8 lg:py-14">
        <div className="pointer-events-none absolute -right-24 -top-28 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 left-1/3 h-96 w-96 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative mx-auto max-w-7xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-cyan-200">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> TENANT SPACE
              </p>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
                Your next home <span className="text-cyan-300">starts here.</span>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
                Discover places you will love, keep your shortlist organised, and manage every rental step in one place.
              </p>
            </div>
            <button
              onClick={() => router.push("/premium")}
              className="group inline-flex items-center gap-3 rounded-2xl border border-amber-300/30 bg-gradient-to-r from-amber-300 to-orange-400 px-5 py-3.5 font-bold text-slate-950 shadow-lg shadow-amber-950/20 transition hover:-translate-y-0.5 hover:shadow-xl"
            >
              <span className="text-xl">✦</span>
              <span className="text-left">
                <span className="block text-sm">{isPremium ? "Premium Membership" : "Unlock Tenant Premium"}</span>
                <span className="block text-xs font-medium opacity-75">{isPremium ? "Explore your benefits" : "More power. Better renting."}</span>
              </span>
              <span className="text-lg transition group-hover:translate-x-1">→</span>
            </button>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button onClick={() => document.getElementById("available-properties")?.scrollIntoView({ behavior: "smooth" })} className="rounded-2xl border border-white/10 bg-white/[0.07] p-4 text-left transition hover:border-cyan-300/40 hover:bg-white/10">
              <span className="text-2xl">⌕</span>
              <span className="mt-3 block text-sm font-bold">Explore homes</span>
              <span className="mt-1 block text-xs text-slate-400">Browse available rentals</span>
            </button>
            <button onClick={() => router.push("/tenant/favorites")} className="rounded-2xl border border-white/10 bg-white/[0.07] p-4 text-left transition hover:border-pink-300/40 hover:bg-white/10">
              <span className="text-2xl">♡</span>
              <span className="mt-3 block text-sm font-bold">Saved homes <span className="text-pink-300">({favoriteIds.length})</span></span>
              <span className="mt-1 block text-xs text-slate-400">Your favourite properties</span>
            </button>
            <button onClick={() => router.push("/tenant/requests")} className="rounded-2xl border border-white/10 bg-white/[0.07] p-4 text-left transition hover:border-blue-300/40 hover:bg-white/10">
              <span className="text-2xl">▤</span>
              <span className="mt-3 block text-sm font-bold">Rental requests</span>
              <span className="mt-1 block text-xs text-slate-400">Track your applications</span>
            </button>
            <button onClick={() => router.push("/tenant/visits")} className="rounded-2xl border border-white/10 bg-white/[0.07] p-4 text-left transition hover:border-violet-300/40 hover:bg-white/10">
              <span className="text-2xl">◷</span>
              <span className="mt-3 block text-sm font-bold">Visit schedule</span>
              <span className="mt-1 block text-xs text-slate-400">Manage property visits</span>
            </button>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-gradient-to-br from-indigo-500/20 to-indigo-500/5 p-4 ring-1 ring-white/10">
              <p className="text-xs font-medium text-slate-400">ACCOUNT PLAN</p>
              <p className="mt-2 text-xl font-extrabold">{isPremium ? "✦ Tenant Premium" : "Free Member"}</p>
              <p className="mt-1 text-xs text-slate-400">{isPremium ? "Premium benefits are active" : "Upgrade for unlimited property comparisons"}</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-pink-500/20 to-pink-500/5 p-4 ring-1 ring-white/10">
              <p className="text-xs font-medium text-slate-400">YOUR SHORTLIST</p>
              <p className="mt-2 text-xl font-extrabold">{favoriteIds.length} saved properties</p>
              <p className="mt-1 text-xs text-slate-400">Keep your top choices close</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-cyan-500/20 to-cyan-500/5 p-4 ring-1 ring-white/10">
              <p className="text-xs font-medium text-slate-400">COMPARE TOOL</p>
              <p className="mt-2 text-xl font-extrabold">{compareIds.length} selected</p>
              <p className="mt-1 text-xs text-slate-400">{isPremium ? "Unlimited comparisons" : `${Math.max(0, 3 - compareIds.length)} free comparison slots left`}</p>
            </div>
          </div>

          <div className="mt-7 max-w-3xl">
            <label className="mb-2 block text-sm font-semibold text-slate-200">Find a place to call home</label>
            <div className="flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-2xl shadow-black/20 sm:flex-row">
              <span className="hidden items-center pl-3 text-2xl text-slate-400 sm:flex">⌕</span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by property name, city or address..."
                className="min-w-0 flex-1 rounded-xl px-3 py-3 text-gray-900 outline-none placeholder:text-gray-400"
              />
              <button onClick={() => document.getElementById("available-properties")?.scrollIntoView({ behavior: "smooth" })} className="rounded-xl bg-indigo-600 px-6 py-3 font-bold text-white transition hover:bg-indigo-700">
                Search homes
              </button>
            </div>
          </div>
        </div>
      </section>

      <section id="available-properties" className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <div className="mb-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">DISCOVER YOUR SPACE</p>
              <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">Homes picked for your next chapter</h2>
              <p className="mt-2 text-sm text-slate-500">Browse, shortlist and compare rental properties that fit your needs.</p>
            </div>
            <span className="rounded-full bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700">⌂ {properties.length} listings</span>
          </div>
        </div>

        <div className="mb-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold text-gray-900">
              Filter Properties
            </h3>

            <button
              onClick={resetFilters}
              className="text-sm font-semibold text-blue-600 hover:text-blue-800"
            >
              Clear All Filters
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                City
              </label>
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-800 outline-none focus:border-blue-500"
              >
                <option value="">All Cities</option>
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Property Type
              </label>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-800 outline-none focus:border-blue-500"
              >
                <option value="">All Types</option>
                {Object.entries(propertyTypeLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Minimum Rent (₹)
              </label>
              <input
                type="number"
                min="0"
                value={minRent}
                onChange={(e) => setMinRent(e.target.value)}
                placeholder="Minimum rent"
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-800 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Maximum Rent (₹)
              </label>
              <input
                type="number"
                min="0"
                value={maxRent}
                onChange={(e) => setMaxRent(e.target.value)}
                placeholder="Maximum rent"
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-800 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Sort By
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-800 outline-none focus:border-blue-500"
              >
                <option value="latest">Latest First</option>
                <option value="lowToHigh">Price: Low to High</option>
                <option value="highToLow">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <p className="font-medium text-gray-700">
            {loading
              ? "Loading..."
              : `${filteredProperties.length} Properties Found`}
          </p>
          <p className="text-sm text-gray-500">
            {isPremium
              ? "Premium: Compare as many properties as you want."
              : "Free plan: Select up to 3 properties to compare."}
          </p>
        </div>

        {loading ? (
          <div className="py-16 text-center text-gray-500">
            Loading properties...
          </div>
        ) : error ? (
          <div className="rounded-xl bg-red-100 p-5 text-red-700">
            {error}
          </div>
        ) : filteredProperties.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center">
            <h3 className="text-xl font-semibold text-gray-800">
              No properties found
            </h3>
            <p className="mt-2 text-gray-500">
              Try changing your search or filters.
            </p>
            <button
              onClick={resetFilters}
              className="mt-5 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProperties.map((property) => {
              const isFavorite = favoriteIds.includes(property.id);
              const isSaving = favoriteLoading.includes(property.id);
              const isCompared = compareIds.includes(property.id);
              const availability = property.availability || "AVAILABLE";

              return (
                <div
                  key={property.id}
                  className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)] transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_18px_45px_rgba(15,23,42,0.13)]"
                >
                  <div className="relative">
                    {property.images?.[0] ? (
                      <img
                        src={property.images[0]}
                        alt={property.title}
                        className="h-56 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-56 items-center justify-center bg-gray-200 text-gray-500">
                        No Image Available
                      </div>
                    )}

                    <span
                      className={`absolute left-4 top-4 rounded-full px-3 py-1.5 text-xs font-bold shadow ${
                        availabilityStyles[availability] ||
                        "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {availabilityLabels[availability] || availability}
                    </span>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(property.id)}
                      disabled={isSaving}
                      aria-label={
                        isFavorite
                          ? "Remove from favorites"
                          : "Add to favorites"
                      }
                      title={
                        isFavorite
                          ? "Remove from favorites"
                          : "Add to favorites"
                      }
                      className={`absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white text-2xl shadow-md transition hover:scale-110 disabled:cursor-not-allowed disabled:opacity-50 ${
                        isFavorite ? "text-red-500" : "text-gray-400"
                      }`}
                    >
                      {isSaving ? "…" : isFavorite ? "♥" : "♡"}
                    </button>
                  </div>

                  <div className="p-5">
                    <div className="mb-2">
                      <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
                        {propertyTypeLabels[property.propertyType] ||
                          property.propertyType ||
                          "Property"}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold text-gray-900">
                      {property.title}
                    </h3>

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

                    <button
                      type="button"
                      onClick={() => toggleCompare(property.id)}
                      disabled={!isPremium && compareIds.length >= 3 && !isCompared}
                      title={
                        !isPremium && compareIds.length >= 3 && !isCompared
                          ? "Free plan में अधिकतम 3 properties compare कर सकते हैं"
                          : undefined
                      }
                      className={`mt-5 w-full rounded-xl border px-4 py-2.5 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                        isCompared
                          ? "border-purple-600 bg-purple-100 text-purple-700"
                          : "border-gray-300 bg-white text-gray-700 hover:border-purple-500 hover:text-purple-700"
                      }`}
                    >
                      {isCompared ? "✓ Added to Compare" : "＋ Add to Compare"}
                    </button>

                    <button
                      onClick={() =>
                        router.push(`/tenant/properties/${property.id}`)
                      }
                      className="mt-3 w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700"
                    >
                      View Details
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {compareIds.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-gray-200 bg-white p-4 shadow-2xl">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold text-gray-900">
                Compare Properties ({compareIds.length}/{isPremium ? "∞" : 3})
              </p>
              <p className="text-sm text-gray-500">
                {compareProperties.map((p) => p.title).join(" • ")}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setCompareIds([])}
                className="rounded-xl border border-gray-300 px-4 py-2.5 font-semibold text-gray-700 hover:bg-gray-100"
              >
                Clear
              </button>
              <button
                onClick={() => setShowComparison(true)}
                disabled={compareProperties.length < 2}
                className="rounded-xl bg-purple-600 px-5 py-2.5 font-semibold text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Compare Now
              </button>
            </div>
          </div>
          {compareProperties.length < 2 && (
            <p className="mx-auto mt-2 max-w-7xl text-xs text-gray-500">
              Select at least 2 properties to compare.
            </p>
          )}
        </div>
      )}

      {showComparison && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6"
          onClick={() => setShowComparison(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-6xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">
                  Property Comparison
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Compare property details side by side.
                </p>
              </div>
              <button
                onClick={() => setShowComparison(false)}
                className="rounded-full bg-gray-100 px-3 py-2 text-xl text-gray-600 hover:bg-gray-200"
                aria-label="Close comparison"
              >
                ✕
              </button>
            </div>

            <div className="overflow-auto p-4 sm:p-6">
              <table className="w-full min-w-[650px] border-collapse text-left">
                <thead>
                  <tr>
                    <th className="w-36 border-b p-3 text-sm text-gray-500">
                      Details
                    </th>
                    {compareProperties.map((property) => (
                      <th
                        key={property.id}
                        className="border-b p-3 align-top"
                      >
                        {property.images?.[0] ? (
                          <img
                            src={property.images[0]}
                            alt={property.title}
                            className="mb-3 h-28 w-full rounded-xl object-cover"
                          />
                        ) : (
                          <div className="mb-3 flex h-28 items-center justify-center rounded-xl bg-gray-100 text-sm text-gray-500">
                            No Image
                          </div>
                        )}
                        <p className="font-bold text-gray-900">
                          {property.title}
                        </p>
                        <button
                          onClick={() =>
                            router.push(`/tenant/properties/${property.id}`)
                          }
                          className="mt-2 text-sm font-semibold text-blue-600 hover:underline"
                        >
                          View Details
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => (
                    <tr key={row.label}>
                      <td className="border-b bg-gray-50 p-3 text-sm font-semibold text-gray-700">
                        {row.label}
                      </td>
                      {compareProperties.map((property) => (
                        <td
                          key={property.id}
                          className="border-b p-3 text-sm text-gray-700"
                        >
                          {row.value(property)}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <td className="p-3 text-sm font-semibold text-gray-700">
                      Action
                    </td>
                    {compareProperties.map((property) => (
                      <td key={property.id} className="p-3">
                        <button
                          onClick={() =>
                            router.push(`/tenant/properties/${property.id}`)
                          }
                          className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                        >
                          View Property
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex justify-end border-t p-4">
              <button
                onClick={() => setShowComparison(false)}
                className="rounded-xl bg-gray-100 px-5 py-2.5 font-semibold text-gray-700 hover:bg-gray-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
