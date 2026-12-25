
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";

interface Notification {
  id: string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

interface NavbarUser {
  name: string;
  role: string;
  image?: string | null;
}

function NavbarContent() {
  const pathname = usePathname();
  const router = useRouter();

  const [loggedIn, setLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState("");
  const [currentUser, setCurrentUser] = useState<NavbarUser | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const profileLink =
    userRole === "OWNER"
      ? "/owner/profile"
      : userRole === "TENANT"
        ? "/tenant/profile"
        : "/";

  const dashboardLink =
    userRole === "OWNER"
      ? "/owner/dashboard"
      : userRole === "TENANT"
        ? "/tenant/dashboard"
        : userRole === "ADMIN"
          ? "/admin/dashboard"
          : "/";

  const fetchNotifications = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      if (response.status === 401 || response.status === 403) {
        setNotifications([]);
        setUnreadCount(0);
        return;
      }

      if (!response.ok) {
        console.error("Unable to fetch notifications:", response.status);
        return;
      }

      const data = await response.json();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (error) {
      console.error("Notification error:", error);
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ markAll: true }),
      });

      if (!response.ok) {
        console.error("Unable to mark notifications as read:", response.status);
        return;
      }

      setNotifications((previous) =>
        previous.map((item) => ({ ...item, isRead: true }))
      );

      setUnreadCount(0);
    } catch (error) {
      console.error("Mark notifications error:", error);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const checkLogin = async () => {
      try {
        const response = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        if (!active) return;

        if (!response.ok) {
          setLoggedIn(false);
          setUserRole("");
          setCurrentUser(null);
          setNotifications([]);
          setUnreadCount(0);
          return;
        }

        const data = await response.json();
        const user = data.user;

        if (!user || !user.role) {
          setLoggedIn(false);
          setUserRole("");
          setCurrentUser(null);
          return;
        }

        setLoggedIn(true);
        setUserRole(user.role);

        setCurrentUser({
          name: user.name || "",
          role: user.role,
          image: user.image || null,
        });

        localStorage.setItem("rentify_user", JSON.stringify(user));

        if (
          pathname.startsWith("/owner") ||
          pathname.startsWith("/tenant") ||
          pathname.startsWith("/dashboard")
        ) {
          fetchNotifications();
        } else {
          setNotifications([]);
          setUnreadCount(0);
        }
      } catch (error) {
        if (!active) return;

        console.error("Login check error:", error);
        setLoggedIn(false);
        setUserRole("");
        setCurrentUser(null);
      }
    };

    checkLogin();

    const handleFocus = () => checkLogin();
    window.addEventListener("focus", handleFocus);

    return () => {
      active = false;
      window.removeEventListener("focus", handleFocus);
    };
  }, [pathname, fetchNotifications]);

  useEffect(() => {
    const refreshProfile = async () => {
      try {
        const response = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        if (!response.ok) return;

        const data = await response.json();
        if (!data.user) return;

        setLoggedIn(true);

        setCurrentUser({
          name: data.user.name || "",
          role: data.user.role || "",
          image: data.user.image || null,
        });

        setUserRole(data.user.role || "");

        localStorage.setItem(
          "rentify_user",
          JSON.stringify(data.user)
        );
      } catch (error) {
        console.error("Profile refresh error:", error);
      }
    };

    if (
      pathname === "/tenant/profile" ||
      pathname === "/owner/profile"
    ) {
      refreshProfile();
    }
  }, [pathname]);

  useEffect(() => {
    if (!showNotifications) return;

    const timeout = window.setTimeout(() => {
      setShowNotifications(false);
    }, 3000);

    return () => window.clearTimeout(timeout);
  }, [showNotifications]);

  const handleBellClick = async () => {
    const opening = !showNotifications;
    setShowNotifications(opening);

    if (opening) {
      await markAllAsRead();
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error("Logout request failed.");
      }

      localStorage.removeItem("rentify_token");
      localStorage.removeItem("rentify_user");

      setLoggedIn(false);
      setUserRole("");
      setCurrentUser(null);
      setNotifications([]);
      setUnreadCount(0);
      setShowNotifications(false);

      router.replace("/");
      router.refresh();
    } catch (error) {
      console.error("Logout error:", error);
      alert("Logout nahi ho paya. Please dobara try karein.");
    } finally {
      setLoggingOut(false);
    }
  };

  const handleNotificationClick = async (item: Notification) => {
    if (!item.isRead) {
      try {
        await fetch("/api/notifications", {
          method: "PATCH",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ id: item.id }),
        });
      } catch (error) {
        console.error("Notification update error:", error);
      }
    }

    setShowNotifications(false);

    if (item.link) {
      router.push(item.link);
    }
  };

  return (
    <nav className="sticky top-0 z-50 border-b border-gray-200 bg-white shadow-sm">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 sm:px-8">

        <Link
          href={loggedIn ? dashboardLink : "/"}
          className="text-3xl font-extrabold text-blue-600"
        >
          Rentify
        </Link>

        <div className="flex items-center gap-3 sm:gap-4">
          {loggedIn ? (
            <>
              {/* Dashboard button on public homepage */}
              {pathname === "/" && dashboardLink !== "/" && (
                <Link
                  href={dashboardLink}
                  className="rounded-lg bg-blue-600 px-4 py-2.5 font-semibold text-white transition hover:bg-blue-700"
                >
                  Dashboard
                </Link>
              )}

              {(userRole === "TENANT" || userRole === "OWNER") && (
                <Link
                  href={profileLink}
                  title="My Profile"
                  aria-label="My Profile"
                  className="flex items-center gap-2 rounded-full border border-gray-200 py-1 pl-1 pr-3 transition hover:border-blue-300 hover:bg-blue-50"
                >
                  <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-lg font-bold text-blue-700">
                    {currentUser?.image ? (
                      <img
                        src={currentUser.image}
                        alt="Profile"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      currentUser?.name?.charAt(0).toUpperCase() || "👤"
                    )}
                  </div>

                  <span className="max-w-28 truncate text-sm font-semibold text-gray-700">
                    {currentUser?.name || "My Profile"}
                  </span>
                </Link>
              )}

              <div className="relative">
                <button
                  onClick={handleBellClick}
                  className="relative flex h-11 w-11 items-center justify-center rounded-full hover:bg-gray-100"
                  aria-label="Notifications"
                >
                  <span className="text-2xl">🔔</span>

                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className="absolute right-0 top-14 z-50 w-[320px] overflow-hidden rounded-xl border bg-white shadow-xl sm:w-[380px]">
                    <div className="flex items-center justify-between border-b px-4 py-4">
                      <span className="font-bold">Notifications</span>
                      <span className="text-xs text-gray-500">
                        {notifications.length} total
                      </span>
                    </div>

                    <div className="max-h-96 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-8 text-center text-sm text-gray-500">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((item) => (
                          <button
                            key={item.id}
                            onClick={() => handleNotificationClick(item)}
                            className={`w-full border-b px-4 py-4 text-left hover:bg-blue-50 ${
                              !item.isRead ? "bg-blue-50" : ""
                            }`}
                          >
                            <p className="font-semibold">{item.title}</p>

                            <p className="mt-1 text-sm text-gray-600">
                              {item.message}
                            </p>

                            <p className="mt-2 text-xs text-gray-400">
                              {new Date(item.createdAt).toLocaleString("en-IN")}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-lg bg-red-500 px-4 py-3 font-semibold text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60 sm:px-5"
              >
                {loggingOut ? "Logging out..." : "Logout"}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-5 py-2.5 font-semibold text-gray-700 hover:bg-gray-100"
              >
                Login
              </Link>

              <Link
                href="/signup"
                className="rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

export default function Navbar() {
  return (
    <Suspense
      fallback={
        <nav className="sticky top-0 z-50 h-20 border-b border-gray-200 bg-white shadow-sm">
          <div className="mx-auto flex h-full max-w-7xl items-center px-5 sm:px-8">
            <Link href="/" className="text-3xl font-extrabold text-blue-600">
              Rentify
            </Link>
          </div>
        </nav>
      }
    >
      <NavbarContent />
    </Suspense>
  );
}
