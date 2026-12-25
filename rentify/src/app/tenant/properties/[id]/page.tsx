
"use client";

import { useEffect, useState, Suspense } from "react";
import { useParams, useRouter } from "next/navigation";

interface Property {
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
  owner: {
    id: string;
    name: string;
    phone: string | null;
    role: string;
  };
}

interface Review {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
  };
}

function PropertyDetailsContent() {
  const params = useParams();
  const router = useRouter();
  const propertyId = params.id as string;

  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeImage, setActiveImage] = useState(0);

  // Rental Request states
  const [message, setMessage] = useState("");
  const [requestLoading, setRequestLoading] = useState(false);
  const [requestFeedback, setRequestFeedback] = useState("");

  // Property Visit states
  const [visitDate, setVisitDate] = useState("");
  const [visitMessage, setVisitMessage] = useState("");
  const [visitLoading, setVisitLoading] = useState(false);
  const [visitFeedback, setVisitFeedback] = useState("");
  const [minVisitDate, setMinVisitDate] = useState("");

  // Reviews states
  const [reviews, setReviews] = useState<Review[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [reviewsLoading, setReviewsLoading] = useState(true);

  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [hasReviewed, setHasReviewed] = useState(false);

  // Report states
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    type: "PROPERTY" | "REVIEW";
    id: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportDescription, setReportDescription] = useState("");
  const [reportLoading, setReportLoading] = useState(false);
  const [reportFeedback, setReportFeedback] = useState("");

  // Set minimum visit date/time using local time
  useEffect(() => {
    const updateMinDate = () => {
      const now = new Date();
      now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
      setMinVisitDate(now.toISOString().slice(0, 16));
    };

    updateMinDate();
  }, []);

  // Fetch property details
  useEffect(() => {
    const fetchProperty = async () => {
      const userData = localStorage.getItem("rentify_user");

      if (!userData) {
        router.push("/login");
        return;
      }

      try {
        const user = JSON.parse(userData);

        if (user.role !== "TENANT") {
          router.push("/login");
          return;
        }

        const response = await fetch(`/api/properties/${propertyId}`, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Property not found.");
        }

        setProperty(data.property);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProperty();
  }, [propertyId, router]);

  // Fetch property reviews
  useEffect(() => {
    const fetchReviews = async () => {
      if (!propertyId) {
        setReviewsLoading(false);
        return;
      }

      try {
        const response = await fetch(
          `/api/reviews?propertyId=${encodeURIComponent(propertyId)}`,
          {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to fetch reviews.");
        }

        setReviews(data.reviews || []);
        setAverageRating(Number(data.averageRating) || 0);
        setTotalReviews(Number(data.totalReviews) || 0);

        const userData = localStorage.getItem("rentify_user");

        if (userData) {
          const user = JSON.parse(userData);
          const alreadyReviewed = (data.reviews || []).some(
            (review: Review) => review.user.id === user.id
          );

          setHasReviewed(alreadyReviewed);
        }
      } catch (err) {
        console.error("Fetch reviews error:", err);
      } finally {
        setReviewsLoading(false);
      }
    };

    fetchReviews();
  }, [propertyId]);

  // Submit rental request
  const handleRentalRequest = async () => {
    if (!property) {
      router.push("/login");
      return;
    }

    if (property.availability !== "AVAILABLE") {
      setRequestFeedback("error: This property is not available for rent.");
      return;
    }

    setRequestLoading(true);
    setRequestFeedback("");

    try {
      const response = await fetch("/api/rental-requests", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          propertyId: property.id,
          message,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to send request.");
      }

      setRequestFeedback("success: " + data.message);
      setMessage("");
    } catch (err) {
      setRequestFeedback(
        "error: " +
          (err instanceof Error ? err.message : "Something went wrong.")
      );
    } finally {
      setRequestLoading(false);
    }
  };

  // Submit property visit request
  const handleVisitSubmit = async () => {
    if (!property) {
      router.push("/login");
      return;
    }

    if (property.availability !== "AVAILABLE") {
      setVisitFeedback("error: This property is not available for visits.");
      return;
    }

    if (!visitDate) {
      setVisitFeedback("error: Please select a visit date and time.");
      return;
    }

    if (new Date(visitDate) <= new Date()) {
      setVisitFeedback("error: Please select a future date and time.");
      return;
    }

    if (visitMessage.trim().length > 1000) {
      setVisitFeedback("error: Message cannot exceed 1000 characters.");
      return;
    }

    setVisitLoading(true);
    setVisitFeedback("");

    try {
      const response = await fetch("/api/property-visits", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          propertyId: property.id,
          visitDate: new Date(visitDate).toISOString(),
          message: visitMessage.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to book property visit.");
      }

      setVisitFeedback("success: " + data.message);
      setVisitDate("");
      setVisitMessage("");
    } catch (err) {
      setVisitFeedback(
        "error: " +
          (err instanceof Error ? err.message : "Something went wrong.")
      );
    } finally {
      setVisitLoading(false);
    }
  };

  // Submit review
  const handleReviewSubmit = async () => {
    if (!reviewComment.trim()) {
      setReviewFeedback("error: Please write a review.");
      return;
    }

    if (reviewComment.trim().length > 1000) {
      setReviewFeedback("error: Review cannot exceed 1000 characters.");
      return;
    }

    setReviewLoading(true);
    setReviewFeedback("");

    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          propertyId,
          rating,
          comment: reviewComment.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to submit review.");
      }

      const newReview = data.review;

      if (newReview) {
        setReviews((previous) => [newReview, ...previous]);

        const newTotal = totalReviews + 1;
        const newAverage =
          (averageRating * totalReviews + newReview.rating) / newTotal;

        setTotalReviews(newTotal);
        setAverageRating(newAverage);
      } else {
        const refreshResponse = await fetch(
          `/api/reviews?propertyId=${encodeURIComponent(propertyId)}`,
          {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
          }
        );

        const refreshData = await refreshResponse.json();

        if (refreshResponse.ok) {
          setReviews(refreshData.reviews || []);
          setAverageRating(Number(refreshData.averageRating) || 0);
          setTotalReviews(Number(refreshData.totalReviews) || 0);
        }
      }

      setHasReviewed(true);
      setReviewComment("");
      setReviewFeedback("success: Your review has been submitted successfully.");
    } catch (err) {
      setReviewFeedback(
        "error: " +
          (err instanceof Error ? err.message : "Something went wrong.")
      );
    } finally {
      setReviewLoading(false);
    }
  };

  // Open report modal
  const openReportModal = (
    type: "PROPERTY" | "REVIEW",
    id: string
  ) => {
    setReportTarget({ type, id });
    setReportReason("");
    setReportDescription("");
    setReportFeedback("");
    setReportModalOpen(true);
  };

  // Submit report
  const handleReportSubmit = async () => {
    if (!reportTarget || !reportReason) {
      setReportFeedback("error: Please select a report reason.");
      return;
    }

    if (reportDescription.trim().length > 1000) {
      setReportFeedback("error: Description cannot exceed 1000 characters.");
      return;
    }

    setReportLoading(true);
    setReportFeedback("");

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: reportReason,
          description: reportDescription.trim(),
          ...(reportTarget.type === "PROPERTY"
            ? { propertyId: reportTarget.id }
            : { reviewId: reportTarget.id }),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to submit report.");
      }

      setReportFeedback(
        "success: " + (data.message || "Report submitted successfully.")
      );
      setReportReason("");
      setReportDescription("");

      setTimeout(() => {
        setReportModalOpen(false);
        setReportFeedback("");
        setReportTarget(null);
      }, 1500);
    } catch (err) {
      setReportFeedback(
        "error: " +
          (err instanceof Error ? err.message : "Something went wrong.")
      );
    } finally {
      setReportLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-lg text-gray-600">
          Loading property details...
        </p>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4">
        <h2 className="text-2xl font-bold text-gray-800">
          Property Not Found
        </h2>

        <p className="mt-2 text-gray-500">
          {error || "This property is not available."}
        </p>

        <button
          onClick={() => router.push("/tenant/dashboard")}
          className="mt-5 rounded-lg bg-blue-600 px-6 py-3 text-white hover:bg-blue-700"
        >
          Back to Properties
        </button>
      </div>
    );
  }

  const currentImage = property.images[activeImage];

  const availabilityConfig = {
    AVAILABLE: {
      label: "Available for Rent",
      className: "bg-green-100 text-green-700 border-green-200",
    },
    BOOKED: {
      label: "Booked",
      className: "bg-yellow-100 text-yellow-700 border-yellow-200",
    },
    RENTED: {
      label: "Rented",
      className: "bg-red-100 text-red-700 border-red-200",
    },
  };

  const availability =
    availabilityConfig[
      property.availability as keyof typeof availabilityConfig
    ] || availabilityConfig.AVAILABLE;

  const isAvailable = property.availability === "AVAILABLE";

  return (
    <div className="min-h-screen bg-slate-50">
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">

        {/* Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
          <button
            onClick={() => router.push("/")}
            className="text-gray-500 transition hover:text-blue-600"
          >
            Home
          </button>

          <span className="text-gray-300">/</span>

          <button
            onClick={() => router.push("/tenant/dashboard")}
            className="text-gray-500 transition hover:text-blue-600"
          >
            Properties
          </button>

          <span className="text-gray-300">/</span>

          <span className="font-semibold text-blue-600">
            Property Details
          </span>
        </div>

        {/* Property Heading */}
        <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              PROPERTY DETAILS
            </span>

            <div
              className={`mt-3 inline-flex items-center rounded-full border px-4 py-2 text-sm font-bold ${availability.className}`}
            >
              <span className="mr-2 h-2 w-2 rounded-full bg-current"></span>
              {availability.label}
            </div>

            <h1 className="mt-3 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
              {property.title}
            </h1>

            <p className="mt-2 flex items-center gap-2 text-gray-600">
              <span className="text-lg">📍</span>
              {property.address}, {property.city}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => openReportModal("PROPERTY", property.id)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-5 py-3 text-sm font-semibold text-red-600 shadow-sm transition hover:bg-red-50"
            >
              🚩 Report Property
            </button>

            <button
              onClick={() => router.push("/tenant/dashboard")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-3 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
            >
              <span>←</span>
              Back to Properties
            </button>
          </div>
        </div>

        {/* Property Content */}
        <div className="grid gap-8 lg:grid-cols-2">

          {/* Images */}
          <section>
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
              {currentImage ? (
                <img
                  src={currentImage}
                  alt={property.title}
                  className="h-[300px] w-full object-cover sm:h-[420px]"
                />
              ) : (
                <div className="flex h-[300px] items-center justify-center text-gray-500 sm:h-[420px]">
                  No Image Available
                </div>
              )}
            </div>

            {property.images.length > 1 && (
              <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
                {property.images.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    onClick={() => setActiveImage(index)}
                    className={`shrink-0 overflow-hidden rounded-xl border-2 transition ${
                      activeImage === index
                        ? "border-blue-600"
                        : "border-transparent"
                    }`}
                  >
                    <img
                      src={image}
                      alt={`Property image ${index + 1}`}
                      className="h-20 w-24 object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Before You Visit */}
            <div className="mt-6 rounded-2xl border border-blue-100 bg-blue-50 p-6">
              <h3 className="text-xl font-bold text-gray-900">
                🏡 Before You Visit
              </h3>
              <p className="mt-2 text-sm leading-6 text-gray-600">
                A few important things to check before visiting your selected property.
              </p>

              <div className="mt-5 space-y-3">
                {[
                  {
                    icon: "📞",
                    title: "Contact the Owner",
                    description: "Confirm your visit date and time with the owner.",
                  },
                  {
                    icon: "🔍",
                    title: "Inspect the Property",
                    description: "Check rooms, bathrooms, fittings and property condition.",
                  },
                  {
                    icon: "💰",
                    title: "Confirm All Charges",
                    description: "Ask about rent, security deposit and extra charges.",
                  },
                  {
                    icon: "📋",
                    title: "Check Amenities",
                    description: "Verify parking, water supply and other listed facilities.",
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex gap-3 rounded-xl border border-blue-50 bg-white p-4"
                  >
                    <span className="text-2xl">{item.icon}</span>
                    <div>
                      <p className="font-semibold text-gray-800">{item.title}</p>
                      <p className="mt-1 text-sm leading-5 text-gray-500">
                        {item.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Property Information */}
          <section>
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">

              {/* Rent */}
              <div>
                <p className="text-sm font-medium text-gray-500">
                  Monthly Rent
                </p>

                <h2 className="mt-1 text-3xl font-bold text-blue-600">
                  ₹{property.price.toLocaleString("en-IN")}
                  <span className="ml-2 text-base font-normal text-gray-500">
                    / month
                  </span>
                </h2>
              </div>

              {/* Bedrooms and Bathrooms */}
              <div className="mt-7 grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-sm text-gray-500">Bedrooms</p>
                  <p className="mt-2 text-xl font-bold text-gray-900">
                    🛏️ {property.bedrooms}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-sm text-gray-500">Bathrooms</p>
                  <p className="mt-2 text-xl font-bold text-gray-900">
                    🚿 {property.bathrooms}
                  </p>
                </div>
              </div>

              {/* Property Type and Furnishing */}
              <div className="mt-5 grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-blue-50 p-4">
                  <p className="text-sm text-gray-500">Property Type</p>
                  <p className="mt-2 text-lg font-bold text-blue-700">
                    {property.propertyType?.replaceAll("_", " ") || "Not specified"}
                  </p>
                </div>

                <div className="rounded-xl bg-purple-50 p-4">
                  <p className="text-sm text-gray-500">Furnishing Status</p>
                  <p className="mt-2 text-lg font-bold text-purple-700">
                    {property.furnishing === "SEMI_FURNISHED"
                      ? "Semi-Furnished"
                      : property.furnishing === "FURNISHED"
                      ? "Furnished"
                      : property.furnishing === "UNFURNISHED"
                      ? "Unfurnished"
                      : "Not specified"}
                  </p>
                </div>
              </div>

              {/* Amenities */}
              <div className="mt-7 border-t border-gray-200 pt-6">
                <h3 className="text-xl font-bold text-gray-900">
                  Property Amenities
                </h3>

                {property.amenities && property.amenities.length > 0 ? (
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {property.amenities.map((amenity) => {
                      const amenityIcons: Record<string, string> = {
                        Parking: "🚗",
                        "Wi-Fi": "📶",
                        AC: "❄️",
                        Lift: "🛗",
                        Balcony: "🌇",
                        Security: "🔒",
                        "Water Supply": "💧",
                      };

                      return (
                        <div
                          key={amenity}
                          className="flex items-center gap-2 rounded-xl border border-gray-200 bg-slate-50 p-3"
                        >
                          <span className="text-xl">
                            {amenityIcons[amenity] || "✓"}
                          </span>
                          <span className="text-sm font-medium text-gray-700">
                            {amenity}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-gray-500">
                    No amenities specified for this property.
                  </p>
                )}
              </div>

              {/* Description */}
              <div className="mt-8 border-t border-gray-200 pt-6">
                <h3 className="text-xl font-bold text-gray-900">
                  Property Description
                </h3>

                <p className="mt-3 whitespace-pre-line leading-7 text-gray-600">
                  {property.description || "No description available."}
                </p>
              </div>

              {/* Location */}
              <div className="mt-7 border-t border-gray-200 pt-6">
                <h3 className="text-xl font-bold text-gray-900">
                  Location
                </h3>

                <p className="mt-3 leading-7 text-gray-600">
                  📍 {property.address}, {property.city}
                </p>
              </div>
            </div>

            {/* Owner Contact */}
            <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold text-gray-900">
                Owner Contact Details
              </h3>

              <div className="mt-5">
                <p className="text-sm text-gray-500">Owner Name</p>
                <p className="mt-1 text-lg font-semibold text-gray-800">
                  {property.owner.name}
                </p>
              </div>

              <div className="mt-4">
                <p className="text-sm text-gray-500">Phone Number</p>

                {property.owner.phone ? (
                  <a
                    href={`tel:${property.owner.phone}`}
                    className="mt-1 inline-block font-semibold text-blue-600 hover:underline"
                  >
                    {property.owner.phone}
                  </a>
                ) : (
                  <p className="mt-1 text-gray-500">
                    Phone number not available
                  </p>
                )}
              </div>

              {property.owner.phone && (
                <a
                  href={`https://wa.me/${property.owner.phone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 block rounded-xl bg-green-600 px-5 py-3 text-center font-semibold text-white transition hover:bg-green-700"
                >
                  Contact Owner on WhatsApp
                </a>
              )}
            </div>

            {/* Interested in this Property */}
            <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold text-gray-900">
                Interested in this Property?
              </h3>
              <p className="mt-2 text-sm text-gray-500">
                Send a rental request or schedule a property visit with the owner.
              </p>

              {!isAvailable ? (
                <div className="mt-5 rounded-xl border border-yellow-200 bg-yellow-50 p-4">
                  <p className="font-semibold text-yellow-800">
                    This property is currently {availability.label.toLowerCase()}.
                  </p>
                  <p className="mt-1 text-sm text-yellow-700">
                    Rental and visit requests are not available right now.
                  </p>
                </div>
              ) : (
                <>
                  {/* Rental Request */}
                  <div className="mt-6 border-b border-gray-200 pb-6">
                    <h4 className="font-bold text-gray-800">
                      🏠 Rental Request
                    </h4>
                    <p className="mt-1 text-sm text-gray-500">
                      Interested in renting? Send a request to the owner.
                    </p>

                    <textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Write a message to the owner (optional)..."
                      maxLength={1000}
                      rows={3}
                      className="mt-3 w-full rounded-xl border border-gray-300 p-3 text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />

                    <p className="mt-1 text-right text-xs text-gray-400">
                      {message.length}/1000
                    </p>

                    <button
                      onClick={handleRentalRequest}
                      disabled={requestLoading}
                      className="mt-3 w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {requestLoading ? "Sending Request..." : "Request to Rent"}
                    </button>

                    {requestFeedback && (
                      <p
                        role="status"
                        className={`mt-3 rounded-xl p-3 text-sm ${
                          requestFeedback.startsWith("success:")
                            ? "bg-green-50 text-green-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {requestFeedback.replace(/^(success|error): /, "")}
                      </p>
                    )}
                  </div>

                  {/* Property Visit */}
                  <div className="mt-6">
                    <h4 className="font-bold text-gray-800">
                      📅 Schedule a Property Visit
                    </h4>
                    <p className="mt-1 text-sm text-gray-500">
                      Choose your preferred date and time to visit.
                    </p>

                    <label className="mt-4 block text-sm font-semibold text-gray-700">
                      Preferred Visit Date & Time
                    </label>

                    <input
                      type="datetime-local"
                      value={visitDate}
                      min={minVisitDate}
                      onChange={(e) => {
                        setVisitDate(e.target.value);
                        setVisitFeedback("");
                      }}
                      disabled={visitLoading}
                      className="mt-2 w-full rounded-xl border border-gray-300 p-3 text-gray-800 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 disabled:opacity-60"
                    />

                    <label className="mt-4 block text-sm font-semibold text-gray-700">
                      Message to Owner (Optional)
                    </label>

                    <textarea
                      value={visitMessage}
                      onChange={(e) => setVisitMessage(e.target.value)}
                      placeholder="Tell the owner anything about your preferred visit..."
                      maxLength={1000}
                      rows={3}
                      disabled={visitLoading}
                      className="mt-2 w-full rounded-xl border border-gray-300 p-3 text-gray-800 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 disabled:opacity-60"
                    />

                    <p className="mt-1 text-right text-xs text-gray-400">
                      {visitMessage.length}/1000
                    </p>

                    <button
                      onClick={handleVisitSubmit}
                      disabled={visitLoading || !visitDate}
                      className="mt-4 w-full rounded-xl bg-purple-600 px-5 py-3 font-semibold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {visitLoading
                        ? "Sending Visit Request..."
                        : "Request Property Visit"}
                    </button>

                    {visitFeedback && (
                      <p
                        role="status"
                        className={`mt-3 rounded-xl p-3 text-sm ${
                          visitFeedback.startsWith("success:")
                            ? "bg-green-50 text-green-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {visitFeedback.replace(/^(success|error): /, "")}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>
        </div>

        {/* Reviews and Ratings */}
        <section className="mt-10 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">
                Reviews & Ratings
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                See what tenants think about this property.
              </p>
            </div>

            <div className="rounded-xl bg-amber-50 px-5 py-3">
              <p className="text-2xl font-bold text-amber-600">
                ⭐ {averageRating.toFixed(1)} / 5
              </p>
              <p className="text-sm text-gray-600">
                {totalReviews} {totalReviews === 1 ? "Review" : "Reviews"}
              </p>
            </div>
          </div>

          {/* Add Review Form */}
          <div className="mt-7 rounded-xl border border-gray-200 bg-slate-50 p-5">
            <h3 className="text-lg font-bold text-gray-900">
              Write Your Review
            </h3>

            {hasReviewed ? (
              <p className="mt-3 rounded-lg bg-green-50 p-4 text-sm font-medium text-green-700">
                ✓ You have already reviewed this property. Thank you for your feedback!
              </p>
            ) : (
              <>
                <p className="mt-3 text-sm text-gray-600">
                  Select your rating:
                </p>

                <div className="mt-2 flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      disabled={reviewLoading}
                      aria-label={`Rate ${star} out of 5 stars`}
                      className={`text-3xl transition hover:scale-110 ${
                        star <= rating ? "text-amber-400" : "text-gray-300"
                      }`}
                    >
                      ★
                    </button>
                  ))}

                  <span className="ml-2 text-sm font-semibold text-gray-700">
                    {rating}/5
                  </span>
                </div>

                <textarea
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share your experience with this property..."
                  maxLength={1000}
                  rows={4}
                  disabled={reviewLoading}
                  className="mt-4 w-full rounded-xl border border-gray-300 bg-white p-3 text-gray-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
                />

                <p className="mt-1 text-right text-xs text-gray-400">
                  {reviewComment.length}/1000
                </p>

                <button
                  onClick={handleReviewSubmit}
                  disabled={reviewLoading || !reviewComment.trim()}
                  className="mt-4 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {reviewLoading ? "Submitting..." : "Submit Review"}
                </button>
              </>
            )}

            {reviewFeedback && (
              <p
                role="status"
                className={`mt-4 rounded-xl p-3 text-sm ${
                  reviewFeedback.startsWith("success:")
                    ? "bg-green-50 text-green-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                {reviewFeedback.replace(/^(success|error): /, "")}
              </p>
            )}
          </div>

          {/* Reviews List */}
          <div className="mt-8">
            <h3 className="text-xl font-bold text-gray-900">
              Tenant Reviews
            </h3>

            {reviewsLoading ? (
              <p className="mt-4 text-gray-500">Loading reviews...</p>
            ) : reviews.length === 0 ? (
              <div className="mt-4 rounded-xl bg-slate-50 p-6 text-center">
                <p className="text-3xl">💬</p>
                <p className="mt-2 font-semibold text-gray-700">
                  No reviews yet
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Be the first tenant to review this property.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {reviews.map((review) => (
                  <article
                    key={review.id}
                    className="rounded-xl border border-gray-200 p-5"
                  >
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                      <div>
                        <p className="font-bold text-gray-900">
                          {review.user.name}
                        </p>

                        <p className="mt-1 text-sm text-amber-500">
                          {"★".repeat(review.rating)}
                          <span className="text-gray-300">
                            {"★".repeat(5 - review.rating)}
                          </span>
                          <span className="ml-2 text-gray-600">
                            {review.rating}/5
                          </span>
                        </p>
                      </div>

                      <time className="text-xs text-gray-400">
                        {new Date(review.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "UTC",
                        })}
                      </time>
                    </div>

                    <p className="mt-3 whitespace-pre-line leading-7 text-gray-600">
                      {review.comment}
                    </p>

                    {/* Report Review */}
                    <button
                      type="button"
                      onClick={() => openReportModal("REVIEW", review.id)}
                      className="mt-4 text-sm font-semibold text-red-600 transition hover:text-red-800 hover:underline"
                    >
                      🚩 Report Review
                    </button>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Report Modal */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-modal-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2
                id="report-modal-title"
                className="text-xl font-bold text-gray-900"
              >
                {reportTarget?.type === "PROPERTY"
                  ? "Report Property"
                  : "Report Review"}
              </h2>

              <button
                type="button"
                onClick={() => {
                  if (!reportLoading) {
                    setReportModalOpen(false);
                    setReportFeedback("");
                    setReportTarget(null);
                  }
                }}
                disabled={reportLoading}
                aria-label="Close report modal"
                className="text-2xl text-gray-400 hover:text-gray-700 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <p className="mt-2 text-sm text-gray-500">
              Please tell us why you are reporting this content. Our admin
              team will review your report.
            </p>

            <label className="mt-5 block text-sm font-semibold text-gray-700">
              Report Reason *
            </label>

            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              disabled={reportLoading}
              className="mt-2 w-full rounded-xl border border-gray-300 bg-white p-3 text-gray-800 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
            >
              <option value="">Select a reason</option>
              <option value="Misleading Information">
                Misleading Information
              </option>
              <option value="Fake or Spam">Fake or Spam</option>
              <option value="Inappropriate Content">
                Inappropriate Content
              </option>
              <option value="Fraud or Scam">Fraud or Scam</option>
              <option value="Other">Other</option>
            </select>

            <label className="mt-4 block text-sm font-semibold text-gray-700">
              Additional Details (Optional)
            </label>

            <textarea
              value={reportDescription}
              onChange={(e) => setReportDescription(e.target.value)}
              placeholder="Explain the issue..."
              maxLength={1000}
              rows={4}
              disabled={reportLoading}
              className="mt-2 w-full rounded-xl border border-gray-300 p-3 text-gray-800 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100 disabled:opacity-60"
            />

            <p className="mt-1 text-right text-xs text-gray-400">
              {reportDescription.length}/1000
            </p>

            {reportFeedback && (
              <p
                role="status"
                className={`mt-4 rounded-xl p-3 text-sm ${
                  reportFeedback.startsWith("success:")
                    ? "bg-green-50 text-green-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                {reportFeedback.replace(/^(success|error): /, "")}
              </p>
            )}

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  if (!reportLoading) {
                    setReportModalOpen(false);
                    setReportFeedback("");
                    setReportTarget(null);
                  }
                }}
                disabled={reportLoading}
                className="flex-1 rounded-xl border border-gray-300 px-4 py-3 font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleReportSubmit}
                disabled={reportLoading || !reportReason}
                className="flex-1 rounded-xl bg-red-600 px-4 py-3 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {reportLoading ? "Submitting..." : "Submit Report"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PropertyDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50">
          <p className="text-lg text-gray-600">
            Loading property details...
          </p>
        </div>
      }
    >
      <PropertyDetailsContent />
    </Suspense>
  );
}
