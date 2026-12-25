
"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const menuSections = [
  {
    label: "MAIN MENU",
    items: [
      { name: "Overview", href: "/owner/dashboard", icon: "▦" },
      { name: "My Properties", href: "/owner/properties", icon: "⌂" },
      { name: "Add Property", href: "/owner/properties/add", icon: "+" },
    ],
  },
  {
    label: "MANAGEMENT",
    items: [
      { name: "Rental Requests", href: "/owner/requests", icon: "▤" },
      { name: "Visit Requests", href: "/owner/visits", icon: "◷" },
      { name: "Statistics", href: "/owner/stats", icon: "▥" },
    ],
  },
  {
    label: "ACCOUNT",
    items: [
      { name: "Premium Membership", href: "/premium", icon: "♛" },
      { name: "My Profile", href: "/owner/profile", icon: "♙" },
    ],
  },
];

function isActiveRoute(pathname: string, href: string) {
  if (href === "/owner/properties") {
    return (
      pathname === href ||
      (pathname.startsWith(`${href}/`) &&
        !pathname.startsWith("/owner/properties/add"))
    );
  }

  if (href === "/owner/dashboard" || href === "/premium") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function OwnerLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [ownerName, setOwnerName] = useState("Property Owner");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function checkOwner() {
      try {
        const response = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        if (!response.ok) {
          router.replace("/login");
          return;
        }

        const data = await response.json();
        const user = data.user;

        if (!user || user.role !== "OWNER") {
          router.replace("/login");
          return;
        }

        if (!cancelled) {
          setOwnerName(user.name || "Property Owner");
          setOwnerEmail(user.email || "");
          setAuthChecking(false);
        }
      } catch (error) {
        console.error("Owner authentication check failed:", error);
        router.replace("/login");
      }
    }

    checkOwner();

    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch (error) {
      console.error("Logout request failed:", error);
    }

    localStorage.removeItem("rentify_token");
    localStorage.removeItem("rentify_user");

    router.replace("/login");
  };

  const initials =
    ownerName
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "OW";

  const pageTitle =
    pathname === "/owner/dashboard"
      ? "Overview"
      : pathname.startsWith("/owner/properties/add")
        ? "Add New Property"
        : pathname.startsWith("/owner/properties/edit")
          ? "Edit Property"
          : pathname.startsWith("/owner/properties")
            ? "My Properties"
            : pathname.startsWith("/owner/requests")
              ? "Rental Requests"
              : pathname.startsWith("/owner/visits")
                ? "Visit Requests"
                : pathname.startsWith("/owner/stats")
                  ? "Statistics"
                  : pathname.startsWith("/owner/profile")
                    ? "My Profile"
                    : pathname.startsWith("/premium")
                      ? "Premium Membership"
                      : "Owner Workspace";

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f7fb]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-slate-800">
      {mobileOpen && (
        <button
          aria-label="Close sidebar"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col bg-[#111c35] text-white transition-transform duration-300 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        <div className="flex h-[76px] items-center gap-3 border-b border-white/10 px-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-xl font-black">
            R
          </div>

          <div>
            <p className="text-xl font-extrabold tracking-tight">Rentify</p>
            <p className="text-[10px] font-semibold tracking-[2px] text-blue-300">
              OWNER PANEL
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6">
          {menuSections.map((section) => (
            <div key={section.label} className="mb-7">
              <p className="mb-3 px-3 text-[10px] font-bold tracking-[1.7px] text-slate-500">
                {section.label}
              </p>

              <div className="space-y-1">
                {section.items.map((item) => {
                  const selected = isActiveRoute(pathname, item.href);

                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      aria-current={selected ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                        selected
                          ? "bg-blue-600 text-white shadow-lg shadow-blue-950/30"
                          : "text-slate-300 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <span className="w-6 text-center text-lg">
                        {item.icon}
                      </span>

                      <span>{item.name}</span>

                      {selected && (
                        <span className="ml-auto h-1.5 w-1.5 rounded-full bg-white" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-white/10 p-4">
          <div className="mb-3 flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500 font-bold">
              {initials}
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{ownerName}</p>
              <p className="text-xs text-slate-400">Property Owner</p>
            </div>
          </div>

          <button
            onClick={logout}
            className="w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium text-red-300 transition hover:bg-red-500/10"
          >
            ↪ &nbsp; Sign out
          </button>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-[260px]">
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xl lg:hidden"
              aria-label="Open sidebar"
            >
              ☰
            </button>

            <div className="hidden min-w-0 sm:block">
              <p className="text-xs text-slate-400">Workspace / Owner</p>
              <p className="truncate text-sm font-bold text-slate-800">
                {pageTitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-5">
            <Link
              href="/"
              className="hidden rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 sm:block"
            >
              View Website ↗
            </Link>

            <div className="relative">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-slate-50"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">
                  {initials}
                </div>

                <div className="hidden text-left md:block">
                  <p className="max-w-32 truncate text-xs font-bold">
                    {ownerName}
                  </p>
                  <p className="text-[10px] text-slate-400">Owner</p>
                </div>

                <span className="hidden text-xs text-slate-400 md:block">
                  ⌄
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-14 w-60 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                  <p className="truncate text-sm font-semibold">{ownerName}</p>

                  <p className="mb-3 truncate text-xs text-slate-500">
                    {ownerEmail}
                  </p>

                  <Link
                    href="/owner/profile"
                    className="mb-2 block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    My Profile
                  </Link>

                  <button
                    onClick={logout}
                    className="w-full rounded-lg bg-red-50 px-3 py-2 text-left text-sm font-semibold text-red-600 hover:bg-red-100"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] p-4 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f5f7fb]">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
        </div>
      }
    >
      <OwnerLayoutContent>{children}</OwnerLayoutContent>
    </Suspense>
  );
}
