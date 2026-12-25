
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

interface PropertyVisit {
  id: string;
  visitDate: string;
  message: string | null;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: string;
  property: {
    id: string;
    title: string;
    address: string;
    city: string;
    images: string[];
  };
}

const statusStyles = {
  PENDING: "bg-yellow-100 text-yellow-800",
  ACCEPTED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
};

const statusLabels = {
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
};

const getDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const formatTime = (date: string) =>
  new Date(date).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });

export default function TenantVisitsPage() {
  const router = useRouter();

  const [visits, setVisits] = useState<PropertyVisit[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [error, setError] = useState("");

  const [currentMonth, setCurrentMonth] = useState(
    new Date(2000, 0, 1)
  );
  const [selectedDate, setSelectedDate] = useState("");
  const [todayKey, setTodayKey] = useState("");

  useEffect(() => {
    const today = new Date();

    setCurrentMonth(
      new Date(today.getFullYear(), today.getMonth(), 1)
    );

    const key = getDateKey(today);
    setSelectedDate(key);
    setTodayKey(key);
  }, []);

  // Fetch tenant visits using HTTP-only cookie authentication.
  useEffect(() => {
    const fetchVisits = async () => {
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

        const response = await fetch("/api/property-visits", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        const data = await response.json();

        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem("rentify_user");
          router.replace("/login");
          return;
        }

        if (!response.ok) {
          throw new Error(
            data.error || data.message || "Unable to load visit requests."
          );
        }

        setVisits(data.visits || []);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchVisits();
  }, [router]);

  const filteredVisits = useMemo(() => {
    if (filter === "ALL") return visits;
    return visits.filter((visit) => visit.status === filter);
  }, [visits, filter]);

  const counts = {
    ALL: visits.length,
    PENDING: visits.filter((v) => v.status === "PENDING").length,
    ACCEPTED: visits.filter((v) => v.status === "ACCEPTED").length,
    REJECTED: visits.filter((v) => v.status === "REJECTED").length,
  };

  const visitsByDate = useMemo(() => {
    const grouped: Record<string, PropertyVisit[]> = {};

    filteredVisits.forEach((visit) => {
      const key = getDateKey(new Date(visit.visitDate));

      if (!grouped[key]) {
        grouped[key] = [];
      }

      grouped[key].push(visit);
    });

    return grouped;
  }, [filteredVisits]);

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDay = new Date(year, month, 1);
    const totalDays = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;

    return [
      ...Array(startOffset).fill(null),
      ...Array.from({ length: totalDays }, (_, index) => index + 1),
    ];
  }, [currentMonth]);

  const selectedVisits = selectedDate
    ? visitsByDate[selectedDate] || []
    : [];

  const changeMonth = (direction: number) => {
    setCurrentMonth(
      (previous) =>
        new Date(
          previous.getFullYear(),
          previous.getMonth() + direction,
          1
        )
    );
  };

  const monthTitle = currentMonth.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const selectedDateTitle = selectedDate
    ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
        "en-IN",
        {
          day: "numeric",
          month: "long",
          year: "numeric",
        }
      )
    : "Loading date...";

  const goToToday = () => {
    const today = new Date();
    const key = getDateKey(today);

    setCurrentMonth(
      new Date(today.getFullYear(), today.getMonth(), 1)
    );
    setSelectedDate(key);
    setTodayKey(key);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-600">
          Loading your visit requests...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="max-w-6xl mx-auto">

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              My Visit Requests
            </h1>
            <p className="text-gray-600 mt-2">
              Manage your property visits and check their status.
            </p>
          </div>

          <button
            onClick={() => router.push("/tenant/dashboard")}
            className="px-5 py-2.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 font-medium"
          >
            Back to Properties
          </button>
        </div>

        {error && (
          <div className="mb-6 rounded-lg bg-red-50 border border-red-200 p-4 text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { key: "ALL", label: "Total Requests" },
            { key: "PENDING", label: "Pending" },
            { key: "ACCEPTED", label: "Accepted" },
            { key: "REJECTED", label: "Rejected" },
          ].map((item) => (
            <button
              key={item.key}
              onClick={() => setFilter(item.key)}
              className={`rounded-xl p-4 text-left border transition ${
                filter === item.key
                  ? "border-blue-500 bg-blue-50"
                  : "border-gray-200 bg-white hover:border-blue-300"
              }`}
            >
              <p className="text-sm text-gray-500">{item.label}</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {counts[item.key as keyof typeof counts]}
              </p>
            </button>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 sm:p-6 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                Visit Calendar
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                Select a date to see your scheduled visits.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => changeMonth(-1)}
                className="w-10 h-10 rounded-lg border border-gray-200 hover:bg-gray-100 font-bold"
                aria-label="Previous month"
              >
                ←
              </button>

              <h3 className="font-semibold text-gray-800 min-w-36 text-center">
                {monthTitle}
              </h3>

              <button
                onClick={() => changeMonth(1)}
                className="w-10 h-10 rounded-lg border border-gray-200 hover:bg-gray-100 font-bold"
                aria-label="Next month"
              >
                →
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 mb-5 text-sm">
            <span className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
              Pending
            </span>
            <span className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
              Accepted
            </span>
            <span className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
              Rejected
            </span>
          </div>

          <div className="grid grid-cols-7 border-b border-gray-200 pb-3">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
              (day) => (
                <div
                  key={day}
                  className="text-center text-xs sm:text-sm font-semibold text-gray-500"
                >
                  {day}
                </div>
              )
            )}
          </div>

          <div className="grid grid-cols-7 mt-2">
            {calendarDays.map((day, index) => {
              if (day === null) {
                return (
                  <div
                    key={`empty-${index}`}
                    className="min-h-16 sm:min-h-24"
                  />
                );
              }

              const date = new Date(
                currentMonth.getFullYear(),
                currentMonth.getMonth(),
                day
              );

              const dateKey = getDateKey(date);
              const dayVisits = visitsByDate[dateKey] || [];
              const isSelected = selectedDate === dateKey;
              const isToday = todayKey === dateKey;

              const hasPending = dayVisits.some(
                (v) => v.status === "PENDING"
              );
              const hasAccepted = dayVisits.some(
                (v) => v.status === "ACCEPTED"
              );
              const hasRejected = dayVisits.some(
                (v) => v.status === "REJECTED"
              );

              return (
                <button
                  key={dateKey}
                  onClick={() => setSelectedDate(dateKey)}
                  className={`min-h-16 sm:min-h-24 border border-gray-100 flex flex-col items-center justify-start pt-2 gap-2 transition ${
                    isSelected
                      ? "bg-blue-50 border-blue-500"
                      : "hover:bg-gray-50"
                  }`}
                >
                  <span
                    className={`w-8 h-8 flex items-center justify-center rounded-full text-sm font-semibold ${
                      isSelected
                        ? "bg-blue-600 text-white"
                        : isToday
                        ? "border border-blue-500 text-blue-600"
                        : "text-gray-700"
                    }`}
                  >
                    {day}
                  </span>

                  {dayVisits.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-1">
                      {hasPending && (
                        <span className="w-2 h-2 rounded-full bg-yellow-500" />
                      )}
                      {hasAccepted && (
                        <span className="w-2 h-2 rounded-full bg-green-500" />
                      )}
                      {hasRejected && (
                        <span className="w-2 h-2 rounded-full bg-red-500" />
                      )}
                    </div>
                  )}

                  {dayVisits.length > 0 && (
                    <span className="hidden sm:block text-xs text-gray-500">
                      {dayVisits.length} visit
                      {dayVisits.length > 1 ? "s" : ""}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-5 pt-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <p className="text-sm text-gray-500">
              Selected date:{" "}
              <span className="font-semibold text-gray-800">
                {selectedDateTitle}
              </span>
            </p>

            <button
              onClick={goToToday}
              className="text-sm text-blue-600 hover:text-blue-800 font-semibold"
            >
              Go to Today
            </button>
          </div>
        </div>

        <div className="mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">
            Visits on {selectedDateTitle}
          </h2>

          {selectedVisits.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <div className="text-4xl mb-3">📅</div>
              <p className="font-semibold text-gray-800">
                No visits on this date
              </p>
              <p className="text-gray-500 text-sm mt-1">
                Select another date from the calendar.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {selectedVisits.map((visit) => (
                <div
                  key={visit.id}
                  className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
                >
                  <div className="flex flex-col md:flex-row">
                    <div className="md:w-56 h-48 md:h-auto bg-gray-100 shrink-0">
                      {visit.property.images?.[0] ? (
                        <img
                          src={visit.property.images[0]}
                          alt={visit.property.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          No Image Available
                        </div>
                      )}
                    </div>

                    <div className="flex-1 p-5">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                        <div>
                          <h3 className="text-lg font-bold text-gray-900">
                            {visit.property.title}
                          </h3>
                          <p className="text-gray-500 mt-1">
                            📍 {visit.property.address}, {visit.property.city}
                          </p>
                        </div>

                        <span
                          className={`px-3 py-1 rounded-full text-sm font-semibold w-fit ${
                            statusStyles[visit.status]
                          }`}
                        >
                          {statusLabels[visit.status]}
                        </span>
                      </div>

                      <p className="mt-4 font-semibold text-gray-800">
                        🕒 {formatTime(visit.visitDate)}
                      </p>

                      {visit.message && (
                        <div className="mt-3">
                          <p className="text-sm font-medium text-gray-600">
                            Your Message
                          </p>
                          <p className="text-gray-700 mt-1">
                            {visit.message}
                          </p>
                        </div>
                      )}

                      <div className="mt-5 pt-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <p className="text-xs text-gray-400">
                          Submitted: {formatDate(visit.createdAt)}
                        </p>

                        <button
                          onClick={() =>
                            router.push(
                              `/tenant/properties/${visit.property.id}`
                            )
                          }
                          className="text-blue-600 hover:text-blue-800 font-semibold text-sm"
                        >
                          View Property →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h2 className="text-xl font-bold text-gray-900 mb-4">
            All Visit Requests
          </h2>

          {filteredVisits.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
              <div className="text-5xl mb-4">🏠</div>
              <h3 className="text-xl font-semibold text-gray-800">
                {visits.length === 0
                  ? "No Visit Requests Yet"
                  : "No Requests Found"}
              </h3>
              <p className="text-gray-500 mt-2">
                {visits.length === 0
                  ? "Browse properties and request a visit to see your requests here."
                  : "There are no requests in this category."}
              </p>

              {visits.length === 0 && (
                <button
                  onClick={() => router.push("/tenant/dashboard")}
                  className="mt-5 px-6 py-2.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                >
                  Browse Properties
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {filteredVisits.map((visit) => (
                <div
                  key={visit.id}
                  className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
                >
                  <div className="flex flex-col md:flex-row">
                    <div className="md:w-64 h-52 md:h-auto bg-gray-100 shrink-0">
                      {visit.property.images?.[0] ? (
                        <img
                          src={visit.property.images[0]}
                          alt={visit.property.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          No Image Available
                        </div>
                      )}
                    </div>

                    <div className="flex-1 p-5">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                        <div>
                          <h3 className="text-xl font-bold text-gray-900">
                            {visit.property.title}
                          </h3>
                          <p className="text-gray-500 mt-1">
                            📍 {visit.property.address}, {visit.property.city}
                          </p>
                        </div>

                        <span
                          className={`px-3 py-1 rounded-full text-sm font-semibold w-fit ${
                            statusStyles[visit.status]
                          }`}
                        >
                          {statusLabels[visit.status]}
                        </span>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-4 mt-5">
                        <div className="rounded-lg bg-gray-50 p-3">
                          <p className="text-sm text-gray-500">
                            Requested Visit Date
                          </p>
                          <p className="font-semibold text-gray-800 mt-1">
                            {formatDate(visit.visitDate)}
                          </p>
                        </div>

                        <div className="rounded-lg bg-gray-50 p-3">
                          <p className="text-sm text-gray-500">
                            Requested Visit Time
                          </p>
                          <p className="font-semibold text-gray-800 mt-1">
                            {formatTime(visit.visitDate)}
                          </p>
                        </div>
                      </div>

                      {visit.message && (
                        <div className="mt-4">
                          <p className="text-sm font-medium text-gray-600">
                            Your Message
                          </p>
                          <p className="text-gray-700 mt-1">
                            {visit.message}
                          </p>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-5 pt-4 border-t border-gray-100">
                        <p className="text-xs text-gray-400">
                          Request submitted: {formatDate(visit.createdAt)}
                        </p>

                        <button
                          onClick={() =>
                            router.push(
                              `/tenant/properties/${visit.property.id}`
                            )
                          }
                          className="text-blue-600 hover:text-blue-800 font-semibold text-sm"
                        >
                          View Property →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
