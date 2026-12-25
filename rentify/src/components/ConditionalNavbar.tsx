
"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";

export default function ConditionalNavbar() {
  const pathname = usePathname();

  // Hide the public navbar on Admin and Owner panels.
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/owner")
  ) {
    return null;
  }

  return <Navbar />;
}
