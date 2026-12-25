
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Property = {
  id: string;
  title: string;
  description: string;
  propertyType: string;
  furnishing: string;
  amenities: string[];
  availability: string;
  price: number;
  address: string;
  city: string;
  bedrooms: number;
  bathrooms: number;
  images: string[];
  createdAt: string;
  owner: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    image: string | null;
  };
  _count: {
    favorites: number;
    reviews: number;
    rentalRequests: number;
    visits: number;
  };
};

type LinkedRecords = {
  favorites: {
    id: string;
    createdAt: string;
    user: {
      id: string;
      name: string;
      email: string;
      phone: string | null;
    };
  }[];
  reviews: {
    id: string;
    rating: number;
    comment: string;
    createdAt: string;
    user: {
      id: string;
      name: string;
      email: string;
    };
  }[];
  rentalRequests: {
    id: string;
    message: string | null;
    status: string;
    createdAt: string;
    tenant: {
      id: string;
      name: string;
      email: string;
      phone: string | null;
    };
  }[];
  visits: {
    id: string;
    visitDate: string;
    message: string | null;
    status: string;
    createdAt: string;
    tenant: {
      id: string;
      name: string;
      email: string;
      phone: string | null;
    };
  }[];
};

const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

const statusStyle: Record<string, string> = {
  AVAILABLE: "bg-emerald-100 text-emerald-700",
  BOOKED: "bg-amber-100 text-amber-700",
  RENTED: "bg-blue-100 text-blue-700",
  PENDING: "bg-amber-100 text-amber-700",
  ACCEPTED: "bg-emerald-100 text-emerald-700",
  REJECTED: "bg-red-100 text-red-700",
};

const dateFormat = (date: string) =>
  new Date(date).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export default function AdminPropertiesPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [availability, setAvailability] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Property | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Property | null>(null);
  const [linkedRecords, setLinkedRecords] = useState<LinkedRecords | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");

  const fetchProperties = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (city) params.set("city", city);
      if (propertyType) params.set("propertyType", propertyType);
      if (availability) params.set("availability", availability);

      const response = await fetch(
        `/api/admin/properties?${params.toString()}`,
        {
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          window.location.href = "/login";
          return;
        }

        throw new Error(data.error || "Properties load nahi ho payi.");
      }

      setProperties(data.properties || []);
      setCities(data.cities || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [search, city, propertyType, availability]);

  useEffect(() => {
    const userRaw = localStorage.getItem("rentify_user");

    if (!userRaw) {
      window.location.href = "/login";
      return;
    }

    try {
      const user = JSON.parse(userRaw);

      if (user.role !== "ADMIN") {
        window.location.href = "/login";
        return;
      }
    } catch {
      window.location.href = "/login";
      return;
    }

    fetchProperties();
  }, [fetchProperties]);

  const stats = useMemo(
    () => ({
      total: properties.length,
      available: properties.filter((p) => p.availability === "AVAILABLE").length,
      booked: properties.filter((p) => p.availability === "BOOKED").length,
      rented: properties.filter((p) => p.availability === "RENTED").length,
    }),
    [properties]
  );

  async function openDeleteModal(property: Property) {
    setDeleteTarget(property);
    setLinkedRecords(null);
    setDetailsError("");
    setDetailsLoading(true);
    setNotice("");

    try {
      const response = await fetch(
        `/api/admin/properties?detailsId=${encodeURIComponent(property.id)}`,
        {
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          window.location.href = "/login";
          return;
        }

        throw new Error(data.error || "Linked records load nahi ho paye.");
      }

      setLinkedRecords(data.linkedRecords);
    } catch (err) {
      setDetailsError(
        err instanceof Error ? err.message : "Unable to load linked records."
      );
    } finally {
      setDetailsLoading(false);
    }
  }

  function closeDeleteModal() {
    if (deleting) return;

    setDeleteTarget(null);
    setLinkedRecords(null);
    setDetailsError("");
  }

  const relatedCount = linkedRecords
    ? linkedRecords.favorites.length +
      linkedRecords.reviews.length +
      linkedRecords.rentalRequests.length +
      linkedRecords.visits.length
    : 0;

  async function handleDelete() {
    if (!deleteTarget || !linkedRecords || relatedCount > 0) return;

    setDeleting(true);
    setNotice("");

    try {
      const response = await fetch("/api/admin/properties", {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: deleteTarget.id }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          window.location.href = "/login";
          return;
        }

        throw new Error(data.error || "Delete failed.");
      }

      setNotice(data.message || "Property deleted successfully.");
      setDeleteTarget(null);
      setLinkedRecords(null);
      setSelected(null);

      await fetchProperties();
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Unable to delete property."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-indigo-600">MANAGEMENT</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              Property Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Rentify par listed sabhi properties manage karo.
            </p>
          </div>

          <button
            onClick={fetchProperties}
            disabled={loading}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-100 disabled:opacity-50"
          >
            ↻ Refresh
          </button>
        </div>

        {notice && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
            {notice}
            <button
              onClick={() => setNotice("")}
              className="ml-3 font-bold text-slate-500"
            >
              ✕
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "Filtered Properties", value: stats.total, color: "text-slate-900" },
            { label: "Available", value: stats.available, color: "text-emerald-600" },
            { label: "Booked", value: stats.booked, color: "text-amber-600" },
            { label: "Rented", value: stats.rented, color: "text-blue-600" },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-xs font-medium text-slate-500 sm:text-sm">
                {item.label}
              </p>
              <p className={`mt-2 text-2xl font-bold ${item.color}`}>
                {item.value}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, owner, email, address..."
              className="rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
            />

            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">All Cities</option>
              {cities.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>

            <select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value)}
              className="rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">All Property Types</option>
              {["FLAT", "HOUSE", "VILLA", "PG", "ROOM"].map((item) => (
                <option key={item} value={item}>{item.replace("_", " ")}</option>
              ))}
            </select>

            <select
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">All Statuses</option>
              {["AVAILABLE", "BOOKED", "RENTED"].map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>

          <div className="mt-3 flex justify-between text-xs text-slate-500">
            <span>{properties.length} properties found</span>
            <button
              onClick={() => {
                setSearch("");
                setCity("");
                setPropertyType("");
                setAvailability("");
              }}
              className="font-semibold text-indigo-600 hover:text-indigo-800"
            >
              Clear filters
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
            <button onClick={fetchProperties} className="ml-3 font-bold underline">
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
            Loading properties...
          </div>
        ) : properties.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <div className="text-4xl">🏠</div>
            <h3 className="mt-3 font-bold text-slate-800">No properties found</h3>
            <p className="mt-1 text-sm text-slate-500">
              Search ya filters change karke dekho.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {properties.map((property) => (
              <div
                key={property.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
              >
                <div className="relative h-48 bg-slate-100">
                  {property.images?.[0] ? (
                    <img
                      src={property.images[0]}
                      alt={property.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-4xl">
                      🏠
                    </div>
                  )}

                  <span
                    className={`absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-bold ${
                      statusStyle[property.availability] || "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {property.availability}
                  </span>
                </div>

                <div className="space-y-3 p-4">
                  <div>
                    <h3 className="line-clamp-1 text-lg font-bold text-slate-900">
                      {property.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {property.city} · {property.propertyType}
                    </p>
                    <p className="mt-2 text-xl font-bold text-indigo-600">
                      {money(property.price)}
                      <span className="text-xs font-medium text-slate-400">
                        {" "}/ month
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                    <span>🛏 {property.bedrooms} Beds</span>
                    <span>🛁 {property.bathrooms} Baths</span>
                    <span>🖼 {property.images?.length || 0} Photos</span>
                  </div>

                  <div className="flex items-center gap-3 border-t border-slate-100 pt-3">
                    {property.owner.image ? (
                      <img
                        src={property.owner.image}
                        alt=""
                        className="h-9 w-9 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">
                        {property.owner.name?.charAt(0)?.toUpperCase() || "O"}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {property.owner.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {property.owner.email}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                    <button
                      onClick={() => setSelected(property)}
                      className="rounded-xl bg-indigo-50 px-3 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      View Details
                    </button>

                    <button
                      onClick={() => openDeleteModal(property)}
                      className="rounded-xl bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-100"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Property details modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 sm:p-6">
          <div className="my-auto max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white p-4">
              <h2 className="text-lg font-bold text-slate-900">
                Property Details
              </h2>
              <button
                onClick={() => setSelected(null)}
                className="rounded-lg px-3 py-1 text-xl text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {selected.images.map((image, index) => (
                  <img
                    key={`${image}-${index}`}
                    src={image}
                    alt={`${selected.title} ${index + 1}`}
                    className="h-32 w-full rounded-xl object-cover"
                  />
                ))}
              </div>

              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  {selected.title}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {selected.address}, {selected.city}
                </p>
                <p className="mt-2 text-xl font-bold text-indigo-600">
                  {money(selected.price)} / month
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Type", selected.propertyType],
                  ["Status", selected.availability],
                  ["Furnishing", selected.furnishing],
                  ["Bedrooms", String(selected.bedrooms)],
                  ["Bathrooms", String(selected.bathrooms)],
                  ["Favorites", String(selected._count.favorites)],
                  ["Reviews", String(selected._count.reviews)],
                  ["Rental Requests", String(selected._count.rentalRequests)],
                  ["Visit Requests", String(selected._count.visits)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="mt-1 break-words text-sm font-bold text-slate-800">
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              <div>
                <h4 className="font-bold text-slate-800">Description</h4>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                  {selected.description}
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-800">Amenities</h4>
                <div className="mt-2 flex flex-wrap gap-2">
                  {selected.amenities?.length ? (
                    selected.amenities.map((item) => (
                      <span
                        key={item}
                        className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700"
                      >
                        {item}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-slate-500">
                      No amenities listed.
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <h4 className="font-bold text-slate-800">Owner Information</h4>
                <p className="mt-2 text-sm text-slate-700">
                  {selected.owner.name}
                </p>
                <p className="text-sm text-slate-500">{selected.owner.email}</p>
                <p className="text-sm text-slate-500">
                  {selected.owner.phone || "Phone not provided"}
                </p>
              </div>

              <p className="text-xs text-slate-400">
                Listed on {new Date(selected.createdAt).toLocaleDateString("en-IN")}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Linked records and delete modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/70 p-3 sm:p-6">
          <div className="my-auto max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-20 flex items-center justify-between border-b bg-white p-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Property Delete Check
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Linked records ki details
                </p>
              </div>

              <button
                onClick={closeDeleteModal}
                disabled={deleting}
                className="rounded-lg px-3 py-1 text-2xl text-slate-500 hover:bg-slate-100 disabled:opacity-40"
              >
                ×
              </button>
            </div>

            <div className="space-y-5 p-4 sm:p-6">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Property
                </p>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  {deleteTarget.title}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {deleteTarget.address}, {deleteTarget.city}
                </p>
              </div>

              {detailsLoading ? (
                <div className="rounded-xl border border-slate-200 p-10 text-center">
                  <div className="text-3xl">⏳</div>
                  <p className="mt-3 text-sm font-semibold text-slate-600">
                    Loading linked records...
                  </p>
                </div>
              ) : detailsError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                  <p className="text-sm font-semibold text-red-700">
                    {detailsError}
                  </p>
                  <button
                    onClick={() => openDeleteModal(deleteTarget)}
                    className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Retry
                  </button>
                </div>
              ) : linkedRecords ? (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      ["Favorites", linkedRecords.favorites.length, "❤️"],
                      ["Reviews", linkedRecords.reviews.length, "⭐"],
                      ["Rental Requests", linkedRecords.rentalRequests.length, "📄"],
                      ["Visits", linkedRecords.visits.length, "📅"],
                    ].map(([label, count, emoji]) => (
                      <div
                        key={String(label)}
                        className="rounded-xl border border-slate-200 p-3"
                      >
                        <p className="text-xl">{emoji}</p>
                        <p className="mt-2 text-2xl font-bold text-slate-900">
                          {count}
                        </p>
                        <p className="text-xs text-slate-500">{label}</p>
                      </div>
                    ))}
                  </div>

                  {relatedCount > 0 ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                      <p className="font-bold text-amber-800">
                        ⚠️ Property cannot be deleted
                      </p>
                      <p className="mt-1 text-sm text-amber-700">
                        Is property se {relatedCount} linked records jude hain.
                        Data safety ke liye deletion disabled hai.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                      <p className="font-bold text-emerald-800">
                        ✓ No linked records found
                      </p>
                      <p className="mt-1 text-sm text-emerald-700">
                        Is property ko safely delete kiya ja sakta hai.
                      </p>
                    </div>
                  )}

                  {/* Favorites */}
                  <section className="space-y-2">
                    <h3 className="font-bold text-slate-900">
                      ❤️ Favorites ({linkedRecords.favorites.length})
                    </h3>
                    {linkedRecords.favorites.length === 0 ? (
                      <EmptyRecords />
                    ) : (
                      linkedRecords.favorites.map((item) => (
                        <div key={item.id} className="rounded-xl border border-slate-200 p-3">
                          <p className="font-semibold text-slate-800">
                            {item.user.name}
                          </p>
                          <p className="text-sm text-slate-500">{item.user.email}</p>
                          <p className="text-sm text-slate-500">
                            Phone: {item.user.phone || "Not provided"}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            Added: {dateFormat(item.createdAt)}
                          </p>
                        </div>
                      ))
                    )}
                  </section>

                  {/* Reviews */}
                  <section className="space-y-2">
                    <h3 className="font-bold text-slate-900">
                      ⭐ Reviews ({linkedRecords.reviews.length})
                    </h3>
                    {linkedRecords.reviews.length === 0 ? (
                      <EmptyRecords />
                    ) : (
                      linkedRecords.reviews.map((item) => (
                        <div key={item.id} className="rounded-xl border border-slate-200 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-slate-800">
                              {item.user.name}
                            </p>
                            <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-bold text-amber-700">
                              {"★".repeat(Math.min(5, Math.max(0, item.rating)))} {item.rating}/5
                            </span>
                          </div>
                          <p className="text-sm text-slate-500">{item.user.email}</p>
                          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                            {item.comment}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {dateFormat(item.createdAt)}
                          </p>
                        </div>
                      ))
                    )}
                  </section>

                  {/* Rental Requests */}
                  <section className="space-y-2">
                    <h3 className="font-bold text-slate-900">
                      📄 Rental Requests ({linkedRecords.rentalRequests.length})
                    </h3>
                    {linkedRecords.rentalRequests.length === 0 ? (
                      <EmptyRecords />
                    ) : (
                      linkedRecords.rentalRequests.map((item) => (
                        <div key={item.id} className="rounded-xl border border-slate-200 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-slate-800">
                              {item.tenant.name}
                            </p>
                            <StatusBadge status={item.status} />
                          </div>
                          <p className="text-sm text-slate-500">
                            {item.tenant.email}
                          </p>
                          <p className="text-sm text-slate-500">
                            Phone: {item.tenant.phone || "Not provided"}
                          </p>
                          {item.message && (
                            <p className="mt-2 text-sm text-slate-700">
                              {item.message}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-slate-400">
                            Requested: {dateFormat(item.createdAt)}
                          </p>
                        </div>
                      ))
                    )}
                  </section>

                  {/* Visits */}
                  <section className="space-y-2">
                    <h3 className="font-bold text-slate-900">
                      📅 Property Visits ({linkedRecords.visits.length})
                    </h3>
                    {linkedRecords.visits.length === 0 ? (
                      <EmptyRecords />
                    ) : (
                      linkedRecords.visits.map((item) => (
                        <div key={item.id} className="rounded-xl border border-slate-200 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-slate-800">
                              {item.tenant.name}
                            </p>
                            <StatusBadge status={item.status} />
                          </div>
                          <p className="text-sm text-slate-500">
                            {item.tenant.email}
                          </p>
                          <p className="text-sm text-slate-500">
                            Phone: {item.tenant.phone || "Not provided"}
                          </p>
                          <p className="mt-2 text-sm font-semibold text-indigo-700">
                            Visit date: {dateFormat(item.visitDate)}
                          </p>
                          {item.message && (
                            <p className="mt-1 text-sm text-slate-700">
                              {item.message}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-slate-400">
                            Created: {dateFormat(item.createdAt)}
                          </p>
                        </div>
                      ))
                    )}
                  </section>
                </>
              ) : null}

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  onClick={closeDeleteModal}
                  disabled={deleting}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Close
                </button>

                <button
                  onClick={handleDelete}
                  disabled={
                    deleting ||
                    detailsLoading ||
                    !!detailsError ||
                    !linkedRecords ||
                    relatedCount > 0
                  }
                  className="rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {deleting
                    ? "Deleting..."
                    : relatedCount > 0
                      ? "Delete Blocked"
                      : "Confirm Delete"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyRecords() {
  return (
    <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-400">
      No records found.
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-bold ${
        statusStyle[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {status}
    </span>
  );
}
