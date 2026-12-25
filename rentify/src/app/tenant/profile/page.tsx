
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "OWNER" | "TENANT";
  image: string | null;
}

export default function TenantProfilePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState("");

  const dashboardPath =
    profile?.role === "OWNER" ? "/owner/dashboard" : "/tenant/dashboard";

  const updateLocalUser = (updatedUser: UserProfile) => {
    const savedUser = localStorage.getItem("rentify_user");

    if (savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser);

        localStorage.setItem(
          "rentify_user",
          JSON.stringify({ ...parsedUser, ...updatedUser })
        );
      } catch {
        // Ignore invalid cached user data.
      }
    }
  };

  const handleAuthError = () => {
    localStorage.removeItem("rentify_user");
    localStorage.removeItem("rentify_token");
    router.replace("/login");
  };

  // Load profile using the HTTP-only authentication cookie.
  useEffect(() => {
    let active = true;

    const fetchProfile = async () => {
      try {
        const response = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        const data = await response.json();

        if (!active) return;

        if (response.status === 401 || response.status === 403) {
          handleAuthError();
          return;
        }

        if (!response.ok) {
          throw new Error(
            data.error || data.message || "Unable to load profile."
          );
        }

        if (
          !data.user ||
          !["OWNER", "TENANT"].includes(data.user.role)
        ) {
          throw new Error("This profile is not available for this account.");
        }

        setProfile(data.user);
        setName(data.user.name || "");
        setPhone(data.user.phone || "");

        localStorage.setItem(
          "rentify_user",
          JSON.stringify(data.user)
        );
      } catch (error) {
        if (!active) return;

        setFeedback(
          error instanceof Error ? error.message : "Something went wrong."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchProfile();

    return () => {
      active = false;
    };
  }, [router]);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (!file) return;

    setFeedback("");

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setFeedback("Please select a JPG, PNG or WEBP image.");
      e.target.value = "";
      return;
    }

    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      setFeedback("Image size must be less than 5MB.");
      e.target.value = "";
      return;
    }

    setSelectedFile(file);

    const reader = new FileReader();

    reader.onloadend = () => {
      setPreview(reader.result as string);
    };

    reader.readAsDataURL(file);
  };

  const handlePhotoUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setFeedback("");

    try {
      const formData = new FormData();
      formData.append("image", selectedFile);

      const uploadResponse = await fetch("/api/upload/profile", {
        method: "POST",
        credentials: "same-origin",
        body: formData,
      });

      const uploadData = await uploadResponse.json();

      if (
        uploadResponse.status === 401 ||
        uploadResponse.status === 403
      ) {
        handleAuthError();
        return;
      }

      if (!uploadResponse.ok) {
        throw new Error(
          uploadData.error || uploadData.message || "Photo upload failed."
        );
      }

      const saveResponse = await fetch("/api/auth/me", {
        method: "PUT",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          image: uploadData.image.url,
        }),
      });

      const saveData = await saveResponse.json();

      if (
        saveResponse.status === 401 ||
        saveResponse.status === 403
      ) {
        handleAuthError();
        return;
      }

      if (!saveResponse.ok) {
        throw new Error(
          saveData.error ||
            saveData.message ||
            "Unable to save profile photo."
        );
      }

      setProfile(saveData.user);
      updateLocalUser(saveData.user);
      setPreview(null);
      setSelectedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      setFeedback("Profile photo updated successfully!");
    } catch (error) {
      setFeedback(
        error instanceof Error ? error.message : "Photo upload failed."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setSaving(true);
    setFeedback("");

    try {
      const response = await fetch("/api/auth/me", {
        method: "PUT",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name, phone }),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        handleAuthError();
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.error || data.message || "Unable to update profile."
        );
      }

      setProfile(data.user);
      setName(data.user.name || "");
      setPhone(data.user.phone || "");
      updateLocalUser(data.user);

      setIsEditing(false);
      setFeedback("Profile updated successfully!");
    } catch (error) {
      setFeedback(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setPasswordFeedback("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordFeedback("Please fill in all password fields.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordFeedback(
        "New password must be at least 8 characters long."
      );
      return;
    }

    if (newPassword.length > 72) {
      setPasswordFeedback("New password must not exceed 72 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordFeedback(
        "New password and confirm password do not match."
      );
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordFeedback(
        "New password must be different from your current password."
      );
      return;
    }

    setPasswordSaving(true);

    try {
      const response = await fetch("/api/auth/me", {
        method: "PUT",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        handleAuthError();
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.error || data.message || "Unable to change password."
        );
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordFeedback("Password changed successfully!");
    } catch (error) {
      setPasswordFeedback(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setPasswordSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-gray-600">Loading profile...</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
        <p className="text-gray-600">
          {feedback || "Unable to load your profile."}
        </p>
        <button
          onClick={() => router.push("/login")}
          className="mt-4 rounded-lg bg-blue-600 px-5 py-2 text-white"
        >
          Back to Login
        </button>
      </div>
    );
  }

  const displayedPhoto = preview || profile.image;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <button
          onClick={() => router.push(dashboardPath)}
          className="mb-6 text-sm font-semibold text-blue-600 hover:underline"
        >
          ← Back to Dashboard
        </button>

        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-10 text-center text-white">
            <div className="mx-auto flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-white/40 bg-white/20 text-4xl font-bold">
              {displayedPhoto ? (
                <img
                  src={displayedPhoto}
                  alt="Profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                profile.name?.charAt(0).toUpperCase() || "U"
              )}
            </div>

            <h1 className="mt-4 text-2xl font-bold">{profile.name}</h1>
            <p className="mt-1 text-sm text-blue-100">
              {profile.role === "OWNER" ? "Owner Account" : "Tenant Account"}
            </p>
          </div>

          <div className="p-6 sm:p-8">
            {feedback && (
              <p
                role="status"
                className={`mb-5 rounded-xl p-3 text-sm ${
                  feedback.includes("successfully")
                    ? "bg-green-50 text-green-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                {feedback}
              </p>
            )}

            <section className="mb-7 rounded-xl border border-gray-200 p-5">
              <h2 className="mb-4 text-lg font-bold text-gray-800">
                Profile Photo
              </h2>

              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-3xl font-bold text-blue-700">
                  {displayedPhoto ? (
                    <img
                      src={displayedPhoto}
                      alt="Profile preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    profile.name.charAt(0).toUpperCase()
                  )}
                </div>

                <div className="flex-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoSelect}
                    className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
                  />
                  <p className="mt-2 text-xs text-gray-500">
                    JPG, PNG or WEBP. Maximum size: 5MB.
                  </p>
                </div>
              </div>

              {selectedFile && (
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handlePhotoUpload}
                    disabled={uploading}
                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {uploading ? "Uploading..." : "Upload Photo"}
                  </button>

                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => {
                      setSelectedFile(null);
                      setPreview(null);

                      if (fileInputRef.current) {
                        fileInputRef.current.value = "";
                      }
                    }}
                    className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </section>

            {!isEditing ? (
              <div className="space-y-5">
                <h2 className="text-xl font-bold text-gray-800">
                  Profile Information
                </h2>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase text-gray-500">
                    Full Name
                  </p>
                  <p className="mt-1 font-medium text-gray-800">
                    {profile.name}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase text-gray-500">
                    Email Address
                  </p>
                  <p className="mt-1 font-medium text-gray-800">
                    {profile.email}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase text-gray-500">
                    Phone Number
                  </p>
                  <p className="mt-1 font-medium text-gray-800">
                    {profile.phone || "Not added yet"}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase text-gray-500">
                    Account Type
                  </p>
                  <p className="mt-1 font-medium text-gray-800">
                    {profile.role}
                  </p>
                </div>

                <button
                  onClick={() => {
                    setFeedback("");
                    setIsEditing(true);
                  }}
                  className="w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
                >
                  ✏️ Edit Profile
                </button>
              </div>
            ) : (
              <form onSubmit={handleUpdate} className="space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-gray-800">
                    Edit Profile
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setName(profile.name || "");
                      setPhone(profile.phone || "");
                      setIsEditing(false);
                      setFeedback("");
                    }}
                    className="text-sm font-semibold text-gray-500 hover:text-gray-800"
                  >
                    Cancel
                  </button>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    minLength={2}
                    maxLength={60}
                    required
                    className="w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    placeholder="Enter your full name"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={profile.email}
                    disabled
                    className="w-full cursor-not-allowed rounded-xl border border-gray-200 bg-gray-100 px-4 py-3 text-gray-500"
                  />
                  <p className="mt-1 text-xs text-gray-400">
                    Email address cannot be changed here.
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    maxLength={20}
                    className="w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    placeholder="Enter your phone number"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Account Type
                  </label>
                  <input
                    type="text"
                    value={profile.role}
                    disabled
                    className="w-full cursor-not-allowed rounded-xl border border-gray-200 bg-gray-100 px-4 py-3 text-gray-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? "Saving Changes..." : "Save Changes"}
                </button>
              </form>
            )}

            <section className="mt-8 rounded-xl border border-gray-200 p-5">
              <div className="mb-5">
                <h2 className="text-xl font-bold text-gray-800">
                  🔐 Change Password
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Update your password to keep your account secure.
                </p>
              </div>

              {passwordFeedback && (
                <p
                  role="status"
                  className={`mb-4 rounded-lg p-3 text-sm ${
                    passwordFeedback.includes("successfully")
                      ? "bg-green-50 text-green-700"
                      : "bg-red-50 text-red-700"
                  }`}
                >
                  {passwordFeedback}
                </p>
              )}

              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPassword ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      className="w-full rounded-xl border border-gray-300 px-4 py-3 pr-20 text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      placeholder="Enter current password"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowCurrentPassword(!showCurrentPassword)
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-blue-600"
                    >
                      {showCurrentPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={8}
                      maxLength={72}
                      autoComplete="new-password"
                      className="w-full rounded-xl border border-gray-300 px-4 py-3 pr-20 text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      placeholder="Enter new password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-blue-600"
                    >
                      {showNewPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    Password must be 8–72 characters long.
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      maxLength={72}
                      autoComplete="new-password"
                      className="w-full rounded-xl border border-gray-300 px-4 py-3 pr-20 text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      placeholder="Confirm new password"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-blue-600"
                    >
                      {showConfirmPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={passwordSaving}
                  className="w-full rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {passwordSaving ? "Updating Password..." : "Change Password"}
                </button>
              </form>
            </section>

            
          </div>
        </div>
      </div>
    </main>
  );
}
