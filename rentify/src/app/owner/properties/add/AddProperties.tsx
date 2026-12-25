
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const AMENITIES = [
  "Parking",
  "Wi-Fi",
  "AC",
  "Lift",
  "Balcony",
  "Security",
  "Water Supply",
];

export default function AddPropertyPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    title: "",
    description: "",
    propertyType: "FLAT",
    furnishing: "UNFURNISHED",
    availability: "AVAILABLE",
    price: "",
    address: "",
    city: "",
    bedrooms: "",
    bathrooms: "",
  });

  const [amenities, setAmenities] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleAmenityChange = (amenity: string) => {
    setAmenities((previous) =>
      previous.includes(amenity)
        ? previous.filter((item) => item !== amenity)
        : [...previous, amenity]
    );
  };

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);

    if (selected.length > 5) {
      setError("Maximum 5 images upload kar sakte ho.");
      e.target.value = "";
      return;
    }

    const valid = selected.every(
      (file) =>
        ["image/jpeg", "image/png", "image/webp"].includes(file.type) &&
        file.size <= 5 * 1024 * 1024
    );

    if (!valid) {
      setError("Sirf JPG, PNG, WEBP images (maximum 5MB each) allowed hain.");
      e.target.value = "";
      return;
    }

    setError("");
    setFiles(selected);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (files.length === 0) {
      setError("Kam se kam ek property image select karo.");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      files.forEach((file) => formData.append("images", file));

      const uploadResponse = await fetch("/api/upload", {
        method: "POST",
        credentials: "same-origin",
        body: formData,
      });

      const uploadData = await uploadResponse.json();

      if (!uploadResponse.ok) {
        if (uploadResponse.status === 401 || uploadResponse.status === 403) {
          throw new Error("Session expire ho gaya. Please dobara login karo.");
        }

        throw new Error(
          uploadData.message || uploadData.error || "Image upload failed."
        );
      }

      const imageUrls = uploadData.images.map(
        (image: { url: string }) => image.url
      );

      const propertyResponse = await fetch("/api/properties", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          propertyType: form.propertyType,
          furnishing: form.furnishing,
          availability: form.availability,
          amenities,
          price: Number(form.price),
          address: form.address,
          city: form.city,
          bedrooms: Number(form.bedrooms),
          bathrooms: Number(form.bathrooms),
          images: imageUrls,
        }),
      });

      const propertyData = await propertyResponse.json();

      if (!propertyResponse.ok) {
        if (propertyResponse.status === 401 || propertyResponse.status === 403) {
          throw new Error("Session expire ho gaya. Please dobara login karo.");
        }

        throw new Error(
          propertyData.error ||
            propertyData.message ||
            "Property save nahi hui."
        );
      }

      setSuccess("Property successfully add ho gayi!");

      setTimeout(() => {
        router.push("/owner/properties");
      }, 1200);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Add New Property
          </h1>
          <p className="mt-2 text-gray-500">
            Apni rental property ki details fill karo.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-2xl bg-white p-6 shadow-sm sm:p-8"
        >
          <div>
            <label className="mb-2 block font-semibold text-gray-700">
              Property Title
            </label>
            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              required
              placeholder="Example: 2 BHK Flat"
              className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-2 block font-semibold text-gray-700">
              Property Type
            </label>
            <select
              name="propertyType"
              value={form.propertyType}
              onChange={handleChange}
              required
              className="w-full rounded-lg border border-gray-300 bg-white p-3 outline-none focus:border-blue-500"
            >
              <option value="FLAT">Flat / Apartment</option>
              <option value="HOUSE">Independent House</option>
              <option value="VILLA">Villa</option>
              <option value="PG">PG</option>
              <option value="ROOM">Room</option>
            </select>
          </div>

          <div>
            <label className="mb-2 block font-semibold text-gray-700">
              Furnishing Status
            </label>
            <select
              name="furnishing"
              value={form.furnishing}
              onChange={handleChange}
              required
              className="w-full rounded-lg border border-gray-300 bg-white p-3 outline-none focus:border-blue-500"
            >
              <option value="FURNISHED">Furnished</option>
              <option value="SEMI_FURNISHED">Semi-Furnished</option>
              <option value="UNFURNISHED">Unfurnished</option>
            </select>
          </div>

          <div>
            <label className="mb-2 block font-semibold text-gray-700">
              Property Availability
            </label>
            <select
              name="availability"
              value={form.availability}
              onChange={handleChange}
              required
              className="w-full rounded-lg border border-gray-300 bg-white p-3 outline-none focus:border-blue-500"
            >
              <option value="AVAILABLE">Available</option>
              <option value="BOOKED">Booked</option>
              <option value="RENTED">Rented</option>
            </select>
            <p className="mt-1 text-sm text-gray-500">
              Property abhi rent ke liye available hai ya nahi, select karo.
            </p>
          </div>

          <div>
            <label className="mb-3 block font-semibold text-gray-700">
              Available Amenities
            </label>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {AMENITIES.map((amenity) => (
                <label
                  key={amenity}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 p-3 text-gray-700 hover:bg-blue-50"
                >
                  <input
                    type="checkbox"
                    checked={amenities.includes(amenity)}
                    onChange={() => handleAmenityChange(amenity)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  <span>{amenity}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block font-semibold text-gray-700">
              Description
            </label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              required
              rows={4}
              placeholder="Property ke baare mein details..."
              className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-2 block font-semibold text-gray-700">
              Monthly Rent (₹)
            </label>
            <input
              type="number"
              name="price"
              value={form.price}
              onChange={handleChange}
              required
              min="1"
              className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-2 block font-semibold text-gray-700">
              Address
            </label>
            <input
              name="address"
              value={form.address}
              onChange={handleChange}
              required
              placeholder="Full property address"
              className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-2 block font-semibold text-gray-700">
              City
            </label>
            <input
              name="city"
              value={form.city}
              onChange={handleChange}
              required
              placeholder="Example: Bhopal"
              className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-2 block font-semibold text-gray-700">
                Bedrooms
              </label>
              <input
                type="number"
                name="bedrooms"
                value={form.bedrooms}
                onChange={handleChange}
                required
                min="0"
                className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-2 block font-semibold text-gray-700">
                Bathrooms
              </label>
              <input
                type="number"
                name="bathrooms"
                value={form.bathrooms}
                onChange={handleChange}
                required
                min="0"
                className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block font-semibold text-gray-700">
              Property Images (Maximum 5)
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleFiles}
              required
              className="w-full rounded-lg border border-gray-300 p-3"
            />
            <p className="mt-2 text-sm text-gray-500">
              JPG, PNG, WEBP — maximum 5MB per image.
            </p>
            {files.length > 0 && (
              <p className="mt-2 text-sm text-green-700">
                {files.length} image(s) selected.
              </p>
            )}
          </div>

          {error && (
            <div className="rounded-lg bg-red-100 p-3 text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-lg bg-green-100 p-3 text-green-700">
              {success}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-blue-600 px-7 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Uploading & Saving..." : "Add Property"}
            </button>

            <button
              type="button"
              onClick={() => router.push("/owner/properties")}
              className="rounded-lg border border-gray-300 px-7 py-3 font-semibold text-gray-700 hover:bg-gray-100"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
