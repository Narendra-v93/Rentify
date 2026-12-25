
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type PremiumRole = "TENANT" | "OWNER";

interface PremiumPlan {
  id: string;
  name: string;
  slug: string;
  role: PremiumRole;
  interval: string;
  amountPaise: number;
  currency: string;
  durationDays: number;
  features: unknown;
}

interface PremiumStatus {
  isPremium: boolean;
  subscription?: {
    endsAt: string;
    plan: {
      name: string;
    };
  } | null;
}

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
  };
  theme: {
    color: string;
  };
  handler: (response: RazorpaySuccessResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

const intervalLabels: Record<string, string> = {
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  HALF_YEARLY: "Half Yearly",
  YEARLY: "Yearly",
};

export default function PremiumPage() {
  const router = useRouter();

  const [role, setRole] = useState<PremiumRole | null>(null);
  const [plans, setPlans] = useState<PremiumPlan[]>([]);
  const [premium, setPremium] = useState<PremiumStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [buyingPlan, setBuyingPlan] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const userData = localStorage.getItem("rentify_user");

    if (!userData) {
      router.replace("/login");
      return;
    }

    try {
      const user = JSON.parse(userData);

      if (user.role !== "TENANT" && user.role !== "OWNER") {
        router.replace("/login");
        return;
      }

      setRole(user.role);
    } catch {
      localStorage.removeItem("rentify_user");
      router.replace("/login");
    }
  }, [router]);

  useEffect(() => {
    if (!role) return;

    let cancelled = false;

    async function loadPlans() {
      try {
        const [plansResponse, premiumResponse] = await Promise.all([
          fetch("/api/premium/plans", {
            credentials: "same-origin",
            cache: "no-store",
          }),
          fetch("/api/premium/me", {
            credentials: "same-origin",
            cache: "no-store",
          }),
        ]);

        if (plansResponse.status === 401 || plansResponse.status === 403) {
          router.replace("/login");
          return;
        }

        const plansData = await plansResponse.json();
        const premiumData = premiumResponse.ok
          ? await premiumResponse.json()
          : null;

        if (!plansResponse.ok) {
          throw new Error(plansData.error || "Plans load nahi ho paye.");
        }

        if (!cancelled) {
          setPlans(plansData.plans || []);
          setPremium(premiumData?.premium || null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPlans();

    return () => {
      cancelled = true;
    };
  }, [role, router]);

  const loadRazorpayScript = useCallback(async () => {
    if (window.Razorpay) return true;

    const existingScript = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );

    if (existingScript) {
      return new Promise<boolean>((resolve) => {
        existingScript.addEventListener("load", () =>
          resolve(Boolean(window.Razorpay))
        );
        existingScript.addEventListener("error", () => resolve(false));
      });
    }

    return new Promise<boolean>((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;

      script.onload = () => resolve(Boolean(window.Razorpay));
      script.onerror = () => resolve(false);

      document.body.appendChild(script);
    });
  }, []);

  const buyPlan = async (plan: PremiumPlan) => {
    if (buyingPlan) return;

    setError("");
    setSuccess("");
    setBuyingPlan(plan.id);

    try {
      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded || !window.Razorpay) {
        throw new Error("Razorpay Checkout load nahi ho paya.");
      }

      const orderResponse = await fetch("/api/premium/checkout/order", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          planId: plan.id,
        }),
      });

      const orderData = await orderResponse.json();

      if (!orderResponse.ok) {
        throw new Error(orderData.error || "Order create nahi hua.");
      }

      const userData = localStorage.getItem("rentify_user");
      const user = userData ? JSON.parse(userData) : {};

      const options: RazorpayOptions = {
        key: orderData.keyId,
        amount: orderData.order.amount,
        currency: orderData.order.currency,
        name: "Rentify",
        description: `${plan.name} Premium`,
        order_id: orderData.order.id,
        prefill: {
          name: user.name || "",
          email: user.email || "",
        },
        theme: {
          color: "#2563eb",
        },
        handler: async (paymentResponse) => {
          try {
            const verifyResponse = await fetch(
              "/api/premium/checkout/verify",
              {
                method: "POST",
                credentials: "same-origin",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  paymentId: orderData.paymentId,
                  razorpay_order_id: paymentResponse.razorpay_order_id,
                  razorpay_payment_id: paymentResponse.razorpay_payment_id,
                  razorpay_signature: paymentResponse.razorpay_signature,
                }),
              }
            );

            const verifyData = await verifyResponse.json();

            if (!verifyResponse.ok) {
              throw new Error(
                verifyData.error || "Payment verification failed."
              );
            }

            setSuccess(
              "Payment successful! Your Premium subscription is activated."
            );

            const premiumResponse = await fetch("/api/premium/me", {
              credentials: "same-origin",
              cache: "no-store",
            });

            if (premiumResponse.ok) {
              const premiumData = await premiumResponse.json();
              setPremium(premiumData.premium || null);
            }
          } catch (err) {
            setError(
              err instanceof Error
                ? err.message
                : "Payment verification failed."
            );
          } finally {
            setBuyingPlan(null);
          }
        },
        modal: {
          ondismiss: () => {
            setBuyingPlan(null);
          },
        },
      };

      const checkout = new window.Razorpay(options);
      checkout.open();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to start payment."
      );
      setBuyingPlan(null);
    }
  };

  const formatPrice = (amountPaise: number) =>
    `₹${(amountPaise / 100).toLocaleString("en-IN")}`;

  if (loading || !role) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-600">Loading Premium plans...</p>
      </main>
    );
  }

  const isTenant = role === "TENANT";

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-12">
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 text-center">
          <span className="inline-flex rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
            RENTIFY PREMIUM
          </span>

          <h1 className="mt-5 text-3xl font-bold text-gray-900 sm:text-4xl">
            {isTenant
              ? "Find Your Perfect Home Faster"
              : "Grow Your Property Business"}
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-gray-600">
            {isTenant
              ? "Unlock all Tenant Premium features and enjoy a better property search experience."
              : "Unlock powerful tools to promote your properties and manage your rental business."}
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-700">
            {success}
          </div>
        )}

        {premium?.isPremium && (
          <div className="mb-8 rounded-2xl border border-green-200 bg-green-50 p-6">
            <h2 className="text-lg font-bold text-green-800">
              You already have Premium!
            </h2>
            <p className="mt-2 text-sm text-green-700">
              Current plan: {premium.subscription?.plan.name || "Premium"}
            </p>
            {premium.subscription?.endsAt && (
              <p className="mt-1 text-sm text-green-700">
                Valid until:{" "}
                {new Date(
                  premium.subscription.endsAt
                ).toLocaleDateString("en-IN")}
              </p>
            )}
          </div>
        )}

        {plans.length === 0 ? (
          <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
            <p className="font-semibold text-gray-800">
              No Premium plans are currently available.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {plans.map((plan, index) => {
              const features = Array.isArray(plan.features)
                ? plan.features.filter(
                    (feature): feature is string =>
                      typeof feature === "string"
                  )
                : [];

              const recommended = plan.interval === "YEARLY";

              return (
                <section
                  key={plan.id}
                  className={`relative flex flex-col rounded-2xl border bg-white p-6 shadow-sm ${
                    recommended
                      ? "border-blue-500 ring-2 ring-blue-100"
                      : "border-gray-200"
                  }`}
                >
                  {recommended && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-blue-600 px-4 py-1 text-xs font-bold text-white">
                      BEST VALUE
                    </span>
                  )}

                  <div>
                    <p className="text-sm font-semibold text-blue-700">
                      {intervalLabels[plan.interval] || plan.interval}
                    </p>

                    <h2 className="mt-2 text-xl font-bold text-gray-900">
                      {plan.name}
                    </h2>

                    <div className="mt-5 flex items-end gap-1">
                      <span className="text-3xl font-extrabold text-gray-900">
                        {formatPrice(plan.amountPaise)}
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-gray-500">
                      Valid for {plan.durationDays} days
                    </p>
                  </div>

                  <div className="my-6 h-px bg-gray-100" />

                  <ul className="flex-1 space-y-3">
                    {features.map((feature, featureIndex) => (
                      <li
                        key={`${plan.id}-${featureIndex}`}
                        className="flex gap-2 text-sm text-gray-700"
                      >
                        <span className="font-bold text-green-600">✓</span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    disabled={Boolean(buyingPlan) || premium?.isPremium === true}
                    onClick={() => buyPlan(plan)}
                    className="mt-8 w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
                  >
                    {buyingPlan === plan.id
                      ? "Please wait..."
                      : premium?.isPremium
                        ? "Premium Active"
                        : "Choose Plan"}
                  </button>
                </section>
              );
            })}
          </div>
        )}

        <p className="mt-8 text-center text-xs text-gray-500">
          Secure payments powered by Razorpay. Your Premium access activates
          after server-side payment verification.
        </p>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() =>
              router.push(
                isTenant ? "/tenant/dashboard" : "/owner/dashboard"
              )
            }
            className="text-sm font-medium text-blue-700 hover:underline"
          >
            ← Back to Dashboard
          </button>
        </div>
      </div>
    </main>
  );
}
