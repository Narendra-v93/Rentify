
"use client";

import { useEffect, useState } from "react";

type Settings = {
  siteName: string;
  logoUrl: string | null;
  supportEmail: string | null;
  allowRegistration: boolean;
  maintenanceMode: boolean;
  minPasswordLength: number;
  sessionDurationHours: number;
};

const defaultSettings: Settings = {
  siteName: "Rentify",
  logoUrl: "",
  supportEmail: "",
  allowRegistration: true,
  maintenanceMode: false,
  minPasswordLength: 8,
  sessionDurationHours: 168,
};

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadSettings = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/admin/settings", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Settings load nahi ho paayi.");
      }

      setSettings({
        ...defaultSettings,
        ...data.settings,
        logoUrl: data.settings.logoUrl || "",
        supportEmail: data.settings.supportEmail || "",
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const updateSetting = <K extends keyof Settings>(
    key: K,
    value: Settings[K]
  ) => {
    setSettings((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setMessage("");
      setError("");

      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(settings),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Settings save nahi hui.");
      }

      setSettings({
        ...defaultSettings,
        ...data.settings,
        logoUrl: data.settings.logoUrl || "",
        supportEmail: data.settings.supportEmail || "",
      });

      setMessage("Settings successfully save ho gayi!");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="mt-4 text-sm text-gray-500">Loading settings...</p>
        </div>
      </div>
    );
  }

  const inputClass =
    "mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  const sectionClass =
    "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6";

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Admin Settings
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage your Rentify platform configuration.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      {message && (
        <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className={sectionClass}>
        <div className="mb-6">
          <h2 className="text-lg font-bold text-gray-900">
            General Settings
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Basic information about your rental platform.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="text-sm font-semibold text-gray-700">
              Website Name
            </label>
            <input
              className={inputClass}
              value={settings.siteName}
              onChange={(e) => updateSetting("siteName", e.target.value)}
              placeholder="Rentify"
              maxLength={80}
            />
          </div>

          <div>
            <label className="text-sm font-semibold text-gray-700">
              Support Email
            </label>
            <input
              type="email"
              className={inputClass}
              value={settings.supportEmail || ""}
              onChange={(e) => updateSetting("supportEmail", e.target.value)}
              placeholder="support@example.com"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="text-sm font-semibold text-gray-700">
              Website Logo URL
            </label>
            <input
              className={inputClass}
              value={settings.logoUrl || ""}
              onChange={(e) => updateSetting("logoUrl", e.target.value)}
              placeholder="https://example.com/logo.png"
            />

            <p className="mt-2 text-xs text-gray-400">
              Logo ka public image URL yahan paste karo.
            </p>

            {settings.logoUrl && (
              <div className="mt-3 flex items-center gap-3">
                <img
                  src={settings.logoUrl}
                  alt="Website logo preview"
                  className="h-14 w-14 rounded-lg border border-gray-200 object-contain p-1"
                />
                <span className="text-xs text-gray-500">
                  Logo Preview
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className={sectionClass}>
        <div className="mb-6">
          <h2 className="text-lg font-bold text-gray-900">
            Platform Settings
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Control user registration and website availability.
          </p>
        </div>

        <div className="space-y-5">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-100 p-4">
            <div>
              <h3 className="font-semibold text-gray-800">
                Allow New Registrations
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Allow new tenants and owners to create accounts.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.allowRegistration}
              onClick={() =>
                updateSetting("allowRegistration", !settings.allowRegistration)
              }
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                settings.allowRegistration ? "bg-blue-600" : "bg-gray-300"
              }`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${
                  settings.allowRegistration ? "left-6" : "left-1"
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-100 p-4">
            <div>
              <h3 className="font-semibold text-gray-800">
                Maintenance Mode
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Enable maintenance mode for the platform.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.maintenanceMode}
              onClick={() =>
                updateSetting("maintenanceMode", !settings.maintenanceMode)
              }
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                settings.maintenanceMode ? "bg-red-600" : "bg-gray-300"
              }`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${
                  settings.maintenanceMode ? "left-6" : "left-1"
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      <section className={sectionClass}>
        <div className="mb-6">
          <h2 className="text-lg font-bold text-gray-900">
            Security Settings
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Configure password and session preferences.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="text-sm font-semibold text-gray-700">
              Minimum Password Length
            </label>
            <input
              type="number"
              min={6}
              max={32}
              className={inputClass}
              value={settings.minPasswordLength}
              onChange={(e) =>
                updateSetting("minPasswordLength", Number(e.target.value))
              }
            />
            <p className="mt-2 text-xs text-gray-400">
              Minimum 6 and maximum 32 characters.
            </p>
          </div>

          <div>
            <label className="text-sm font-semibold text-gray-700">
              Session Duration (Hours)
            </label>
            <input
              type="number"
              min={1}
              max={720}
              className={inputClass}
              value={settings.sessionDurationHours}
              onChange={(e) =>
                updateSetting("sessionDurationHours", Number(e.target.value))
              }
            />
            <p className="mt-2 text-xs text-gray-400">
              Minimum 1 and maximum 720 hours.
            </p>
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-xl bg-blue-600 px-8 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save All Settings"}
        </button>
      </div>
    </div>
  );
}
