
"use client";

import { useCallback, useEffect, useState } from "react";

type ReportStatus = "PENDING" | "REVIEWED" | "RESOLVED" | "DISMISSED";

type Report = {
  id: string;
  reason: string;
  description: string | null;
  status: ReportStatus;
  adminNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
  reporter: {
    id: string;
    name: string;
    email: string;
  };
  resolver?: {
    id: string;
    name: string;
  } | null;
  property?: {
    id: string;
    title: string;
    city?: string | null;
    address?: string | null;
  } | null;
  review?: {
    id: string;
    rating: number;
    comment: string;
    user: {
      id: string;
      name: string;
    };
    property: {
      id: string;
      title: string;
    };
  } | null;
};

type Summary = {
  total: number;
  pending: number;
  reviewed: number;
  resolved: number;
  dismissed: number;
};

const emptySummary: Summary = {
  total: 0,
  pending: 0,
  reviewed: 0,
  resolved: 0,
  dismissed: 0,
};

const statusStyles: Record<ReportStatus, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  REVIEWED: "bg-blue-100 text-blue-700",
  RESOLVED: "bg-green-100 text-green-700",
  DISMISSED: "bg-gray-100 text-gray-700",
};

const statusLabels: Record<ReportStatus, string> = {
  PENDING: "Pending",
  REVIEWED: "Reviewed",
  RESOLVED: "Resolved",
  DISMISSED: "Dismissed",
};

export default function AdminReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [summary, setSummary] = useState<Summary>(emptySummary);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const userData = localStorage.getItem("rentify_user");

      if (!userData) {
        setError("Please login as admin.");
        return;
      }

      let user;

      try {
        user = JSON.parse(userData);
      } catch {
        localStorage.removeItem("rentify_user");
        setError("Invalid login session. Please login again.");
        return;
      }

      if (user.role !== "ADMIN") {
        setError("Admin access required.");
        return;
      }

      const params = new URLSearchParams();

      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());

      const response = await fetch(
        `/api/admin/reports?${params.toString()}`,
        {
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load reports.");
      }

      setReports(data.reports || []);
      setSummary(data.summary || emptySummary);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchReports();
    }, 300);

    return () => clearTimeout(timer);
  }, [fetchReports]);

  async function updateReport(
    report: Report,
    status: ReportStatus
  ) {
    try {
      setSaving(true);
      setNotice("");
      setError("");

      const userData = localStorage.getItem("rentify_user");

      if (!userData) {
        throw new Error("Please login again.");
      }

      let user;

      try {
        user = JSON.parse(userData);
      } catch {
        throw new Error("Invalid login session. Please login again.");
      }

      if (user.role !== "ADMIN") {
        throw new Error("Admin access required.");
      }

      const response = await fetch("/api/admin/reports", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reportId: report.id,
          status,
          adminNote,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to update report.");
      }

      setNotice(data.message || "Report updated successfully!");
      setSelectedReport(null);
      setAdminNote("");
      await fetchReports();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update report."
      );
    } finally {
      setSaving(false);
    }
  }

  function openReport(report: Report) {
    setSelectedReport(report);
    setAdminNote(report.adminNote || "");
    setNotice("");
    setError("");
  }

  function formatDate(date: string) {
    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Reviews & Reports
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage property and review reports submitted by tenants.
          </p>
        </div>

        <button
          onClick={fetchReports}
          disabled={loading}
          className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "↻ Refresh"}
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {notice}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { label: "Total Reports", value: summary.total, color: "text-gray-900" },
          { label: "Pending", value: summary.pending, color: "text-amber-600" },
          { label: "Reviewed", value: summary.reviewed, color: "text-blue-600" },
          { label: "Resolved", value: summary.resolved, color: "text-green-600" },
          { label: "Dismissed", value: summary.dismissed, color: "text-gray-600" },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
          >
            <p className="text-xs font-medium text-gray-500">
              {item.label}
            </p>
            <p className={`mt-2 text-2xl font-bold ${item.color}`}>
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search reason, description, reporter..."
          className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="REVIEWED">Reviewed</option>
          <option value="RESOLVED">Resolved</option>
          <option value="DISMISSED">Dismissed</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">
            Loading reports...
          </div>
        ) : reports.length === 0 ? (
          <div className="p-12 text-center">
            <div className="text-4xl">📋</div>
            <h3 className="mt-3 font-semibold text-gray-800">
              No reports found
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              Reports will appear here when tenants submit them.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-4">Report</th>
                  <th className="px-5 py-4">Reported By</th>
                  <th className="px-5 py-4">Target</th>
                  <th className="px-5 py-4">Date</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {reports.map((report) => (
                  <tr key={report.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-gray-900">
                        {report.reason}
                      </p>
                      <p className="mt-1 max-w-[230px] truncate text-xs text-gray-500">
                        {report.description || "No description"}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-medium text-gray-800">
                        {report.reporter.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {report.reporter.email}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      {report.property ? (
                        <>
                          <span className="rounded-md bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-700">
                            Property
                          </span>
                          <p className="mt-2 font-medium text-gray-800">
                            {report.property.title}
                          </p>
                        </>
                      ) : report.review ? (
                        <>
                          <span className="rounded-md bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-700">
                            Review
                          </span>
                          <p className="mt-2 font-medium text-gray-800">
                            {report.review.property.title}
                          </p>
                          <p className="text-xs text-gray-500">
                            By {report.review.user.name}
                          </p>
                        </>
                      ) : (
                        <span className="text-gray-400">
                          Target unavailable
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4 text-xs text-gray-500">
                      {formatDate(report.createdAt)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[report.status]}`}
                      >
                        {statusLabels[report.status]}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <button
                        onClick={() => openReport(report)}
                        className="rounded-lg bg-gray-900 px-3 py-2 text-xs font-semibold text-white hover:bg-gray-700"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => !saving && setSelectedReport(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Manage Report
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Report ID: {selectedReport.id}
                </p>
              </div>

              <button
                onClick={() => setSelectedReport(null)}
                disabled={saving}
                className="rounded-lg px-3 py-1 text-xl text-gray-500 hover:bg-gray-100"
              >
                ×
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-xl bg-gray-50 p-4">
                <p className="text-xs font-semibold uppercase text-gray-500">
                  Reason
                </p>
                <p className="mt-1 font-semibold text-gray-900">
                  {selectedReport.reason}
                </p>

                <p className="mt-4 text-xs font-semibold uppercase text-gray-500">
                  Description
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">
                  {selectedReport.description || "No description provided."}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-gray-200 p-3">
                  <p className="text-xs text-gray-500">Reported by</p>
                  <p className="mt-1 font-semibold text-gray-800">
                    {selectedReport.reporter.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {selectedReport.reporter.email}
                  </p>
                </div>

                <div className="rounded-xl border border-gray-200 p-3">
                  <p className="text-xs text-gray-500">Current status</p>
                  <span
                    className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[selectedReport.status]}`}
                  >
                    {statusLabels[selectedReport.status]}
                  </span>
                </div>
              </div>

              {selectedReport.property && (
                <div className="rounded-xl border border-gray-200 p-3">
                  <p className="text-xs text-gray-500">Reported property</p>
                  <p className="mt-1 font-semibold text-gray-800">
                    {selectedReport.property.title}
                  </p>
                  <p className="text-xs text-gray-500">
                    {selectedReport.property.address || ""}
                    {selectedReport.property.city
                      ? `, ${selectedReport.property.city}`
                      : ""}
                  </p>
                </div>
              )}

              {selectedReport.review && (
                <div className="rounded-xl border border-gray-200 p-3">
                  <p className="text-xs text-gray-500">Reported review</p>
                  <p className="mt-1 font-semibold text-gray-800">
                    {selectedReport.review.property.title}
                  </p>
                  <p className="mt-1 text-sm text-amber-600">
                    {"★".repeat(selectedReport.review.rating)}
                    {"☆".repeat(5 - selectedReport.review.rating)}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">
                    {selectedReport.review.comment}
                  </p>
                  <p className="mt-2 text-xs text-gray-500">
                    Review by {selectedReport.review.user.name}
                  </p>
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Admin Note
                </label>
                <textarea
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  maxLength={1000}
                  rows={4}
                  placeholder="Add your internal note about this report..."
                  className="w-full rounded-xl border border-gray-200 p-3 text-sm outline-none focus:border-blue-500"
                />
                <p className="mt-1 text-right text-xs text-gray-400">
                  {adminNote.length}/1000
                </p>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 pt-4">
                <button
                  onClick={() => updateReport(selectedReport, "REVIEWED")}
                  disabled={saving}
                  className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  Mark Reviewed
                </button>

                <button
                  onClick={() => updateReport(selectedReport, "DISMISSED")}
                  disabled={saving}
                  className="rounded-xl bg-gray-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50"
                >
                  Dismiss
                </button>

                <button
                  onClick={() => updateReport(selectedReport, "RESOLVED")}
                  disabled={saving}
                  className="rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Resolve"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
