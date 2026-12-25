
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type User = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  image: string | null;
  role: "TENANT" | "OWNER" | "ADMIN";
  isBlocked: boolean;
  blockedAt: string | null;
  blockReason: string | null;
  createdAt: string;
};

type LinkedRecords = {
  properties: number;
  rentalRequests: number;
  propertyVisits: number;
  reviews: number;
  submittedReports: number;
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [modalAction, setModalAction] = useState<"BLOCK" | "DELETE" | null>(
    null
  );
  const [blockReason, setBlockReason] = useState("");
  const [linkedRecords, setLinkedRecords] = useState<LinkedRecords | null>(
    null
  );

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/users", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to fetch users.");
      }

      setUsers(data.users || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        user.name.toLowerCase().includes(searchText) ||
        user.email.toLowerCase().includes(searchText) ||
        (user.phone || "").toLowerCase().includes(searchText);

      const matchesRole =
        roleFilter === "ALL" || user.role === roleFilter;

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "BLOCKED" && user.isBlocked) ||
        (statusFilter === "ACTIVE" && !user.isBlocked);

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const stats = useMemo(
    () => ({
      total: users.length,
      owners: users.filter((user) => user.role === "OWNER").length,
      tenants: users.filter((user) => user.role === "TENANT").length,
      blocked: users.filter((user) => user.isBlocked).length,
    }),
    [users]
  );

  const closeModal = () => {
    setSelectedUser(null);
    setModalAction(null);
    setBlockReason("");
    setLinkedRecords(null);
  };

  const openBlockModal = (user: User) => {
    setSelectedUser(user);
    setModalAction("BLOCK");
    setBlockReason("");
    setMessage("");
    setError("");
  };

  const openDeleteModal = (user: User) => {
    setSelectedUser(user);
    setModalAction("DELETE");
    setLinkedRecords(null);
    setMessage("");
    setError("");
  };

  const handleBlock = async () => {
    if (!selectedUser) return;

    setActionLoading(selectedUser.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: selectedUser.id,
          action: "BLOCK",
          reason: blockReason,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to block user.");
      }

      setMessage(data.message);
      closeModal();
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to block user."
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleUnblock = async (user: User) => {
    if (!window.confirm(`Are you sure you want to unblock ${user.name}?`)) {
      return;
    }

    setActionLoading(user.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.id,
          action: "UNBLOCK",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to unblock user.");
      }

      setMessage(data.message);
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to unblock user."
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!selectedUser) return;

    setActionLoading(selectedUser.id);
    setError("");
    setMessage("");
    setLinkedRecords(null);

    try {
      const response = await fetch(
        `/api/admin/users?userId=${encodeURIComponent(selectedUser.id)}`,
        {
          method: "DELETE",
          credentials: "same-origin",
        }
      );

      const data = await response.json();

      if (response.status === 409) {
        setLinkedRecords(data.linkedRecords || null);
        setError(data.message || "User has linked records.");
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete user.");
      }

      setMessage(data.message);
      closeModal();
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete user."
      );
    } finally {
      setActionLoading(null);
    }
  };

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  const initials = (name: string) =>
    name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  const StatCard = ({
    title,
    value,
    icon,
    color,
  }: {
    title: string;
    value: number;
    icon: string;
    color: string;
  }) => (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {value}
          </p>
        </div>
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-xl text-xl ${color}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-7">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold tracking-[2px] text-blue-600">
            USER MANAGEMENT
          </p>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900 md:text-3xl">
            Manage Users
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View, block, unblock and manage registered platform users.
          </p>
        </div>

        <button
          onClick={loadUsers}
          disabled={loading}
          className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        >
          ↻ &nbsp; Refresh Users
        </button>
      </section>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-700">
          {message}
          <button
            onClick={() => setMessage("")}
            className="float-right font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {error && !modalAction && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
          {error}
          <button
            onClick={() => setError("")}
            className="float-right font-bold"
          >
            ✕
          </button>
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Users" value={stats.total} icon="♙" color="bg-blue-50 text-blue-700" />
        <StatCard title="Property Owners" value={stats.owners} icon="⌂" color="bg-purple-50 text-purple-700" />
        <StatCard title="Tenants" value={stats.tenants} icon="♧" color="bg-emerald-50 text-emerald-700" />
        <StatCard title="Blocked Users" value={stats.blocked} icon="⊘" color="bg-red-50 text-red-700" />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-5 md:p-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Registered Users
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Showing {filteredUsers.length} of {users.length} users
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, phone..."
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-blue-500 sm:col-span-1"
              />

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500"
              >
                <option value="ALL">All Roles</option>
                <option value="OWNER">Owners</option>
                <option value="TENANT">Tenants</option>
                <option value="ADMIN">Admins</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500"
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active</option>
                <option value="BLOCKED">Blocked</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-64 items-center justify-center">
            <div className="text-center">
              <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
              <p className="mt-3 text-sm text-slate-500">Loading users...</p>
            </div>
          </div>
        ) : error && users.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-semibold text-red-600">{error}</p>
            <button
              onClick={loadUsers}
              className="mt-4 rounded-lg bg-blue-600 px-5 py-2 text-sm font-bold text-white"
            >
              Try Again
            </button>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center">
            <div className="text-4xl">♙</div>
            <h3 className="mt-3 font-bold text-slate-800">No users found</h3>
            <p className="mt-1 text-sm text-slate-500">
              Try changing your search or filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-4 font-bold">User</th>
                  <th className="px-6 py-4 font-bold">Contact</th>
                  <th className="px-6 py-4 font-bold">Role</th>
                  <th className="px-6 py-4 font-bold">Status</th>
                  <th className="px-6 py-4 font-bold">Joined</th>
                  <th className="px-6 py-4 text-right font-bold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="transition hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {user.image ? (
                          <img
                            src={user.image}
                            alt={user.name}
                            className="h-11 w-11 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">
                            {initials(user.name)}
                          </div>
                        )}

                        <div>
                          <p className="font-bold text-slate-800">{user.name}</p>
                          <p className="text-xs text-slate-400">
                            ID: {user.id.slice(0, 8)}...
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <p className="text-sm text-slate-700">{user.email}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        {user.phone || "No phone"}
                      </p>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                          user.role === "OWNER"
                            ? "bg-purple-50 text-purple-700"
                            : user.role === "ADMIN"
                              ? "bg-blue-50 text-blue-700"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {user.role}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <div>
                        <span
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                            user.isBlocked
                              ? "bg-red-50 text-red-700"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {user.isBlocked ? "BLOCKED" : "ACTIVE"}
                        </span>
                        {user.isBlocked && user.blockReason && (
                          <p
                            title={user.blockReason}
                            className="mt-2 max-w-40 truncate text-xs text-slate-400"
                          >
                            {user.blockReason}
                          </p>
                        )}
                      </div>
                    </td>

                    <td className="px-6 py-4 text-sm text-slate-500">
                      {formatDate(user.createdAt)}
                    </td>

                    <td className="px-6 py-4">
                      {user.role === "ADMIN" ? (
                        <span className="block text-right text-xs font-semibold text-slate-400">
                          Protected account
                        </span>
                      ) : (
                        <div className="flex justify-end gap-2">
                          {user.isBlocked ? (
                            <button
                              onClick={() => handleUnblock(user)}
                              disabled={actionLoading === user.id}
                              className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                            >
                              {actionLoading === user.id
                                ? "Please wait..."
                                : "Unblock"}
                            </button>
                          ) : (
                            <button
                              onClick={() => openBlockModal(user)}
                              disabled={actionLoading === user.id}
                              className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 disabled:opacity-50"
                            >
                              Block
                            </button>
                          )}

                          <button
                            onClick={() => openDeleteModal(user)}
                            disabled={actionLoading === user.id}
                            className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-4">
          <p className="text-xs text-slate-500">
            User management actions are restricted to administrators.
          </p>
        </div>
      </section>

      {selectedUser && modalAction && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {modalAction === "BLOCK"
                    ? "Block User"
                    : "Permanently Delete User"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedUser.name} · {selectedUser.email}
                </p>
              </div>

              <button
                onClick={closeModal}
                disabled={actionLoading === selectedUser.id}
                className="rounded-lg px-2 py-1 text-xl text-slate-400 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            {modalAction === "BLOCK" ? (
              <>
                <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm font-semibold text-amber-800">
                    This user will be marked as blocked.
                  </p>
                  <p className="mt-1 text-xs leading-5 text-amber-700">
                    Blocking an account in the database does not by itself
                    invalidate an already-issued login token. Server-side
                    authentication checks must also enforce this status.
                  </p>
                </div>

                <label className="mt-5 block text-sm font-bold text-slate-700">
                  Block reason (optional)
                </label>
                <textarea
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Enter reason for blocking this account..."
                  className="mt-2 w-full resize-none rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-amber-500"
                />
                <p className="mt-1 text-right text-xs text-slate-400">
                  {blockReason.length}/500
                </p>
              </>
            ) : (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
                <p className="text-sm font-bold text-red-800">
                  This action cannot be undone.
                </p>
                <p className="mt-2 text-sm leading-6 text-red-700">
                  The account will only be deleted if it has no linked
                  properties, rental requests, visits, reviews or submitted
                  reports. Otherwise, the API will block deletion and show
                  the linked record counts.
                </p>
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {linkedRecords && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="mb-3 text-sm font-bold text-amber-900">
                  Linked records — deletion blocked
                </p>
                <div className="grid grid-cols-2 gap-3 text-sm text-amber-800">
                  <p>Properties: <b>{linkedRecords.properties}</b></p>
                  <p>Rental requests: <b>{linkedRecords.rentalRequests}</b></p>
                  <p>Visits: <b>{linkedRecords.propertyVisits}</b></p>
                  <p>Reviews: <b>{linkedRecords.reviews}</b></p>
                  <p>Submitted reports: <b>{linkedRecords.submittedReports}</b></p>
                </div>
                <p className="mt-3 text-xs text-amber-800">
                  You can close this dialog and block the account instead.
                </p>
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                onClick={closeModal}
                disabled={actionLoading === selectedUser.id}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                onClick={modalAction === "BLOCK" ? handleBlock : handleDelete}
                disabled={actionLoading === selectedUser.id}
                className={`rounded-xl px-5 py-3 text-sm font-bold text-white disabled:opacity-50 ${
                  modalAction === "BLOCK"
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {actionLoading === selectedUser.id
                  ? "Please wait..."
                  : modalAction === "BLOCK"
                    ? "Confirm Block"
                    : "Confirm Permanent Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
