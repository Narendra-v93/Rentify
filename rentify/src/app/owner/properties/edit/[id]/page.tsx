
"use client";

import { useEffect, useState, ChangeEvent, FormEvent, Suspense } from "react";
import { useParams, useRouter } from "next/navigation";

interface Property {
  id: string;
  title: string;
  description: string;
  propertyType: string;
  furnishing: string;
  availability: string;
  amenities: string[];
  price: number;
  address: string;
  city: string;
  bedrooms: number;
  bathrooms: number;
  images: string[];
}

const AMENITIES = [
  "Parking",
  "Wi-Fi",
  "AC",
  "Lift",
  "Balcony",
  "Security",
  "Water Supply",
];

function EditPropertyForm() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [form, setForm] = useState({
    title: "",
    description: "",
    propertyType: "FLAT",
    furnishing: "UNFURNISHED",
    availability: "AVAILABLE",
    price: "",
    address: "",
    city: "",
    bedrooms: "1",
    bathrooms: "1",
  });

  const [amenities, setAmenities] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100";

  useEffect(() => {
    const userData = localStorage.getItem("rentify_user");

    if (!userData) {
      router.push("/login");
      return;
    }

    try {
      const user = JSON.parse(userData);

      if (user.role !== "OWNER") {
        router.push("/tenant/dashboard");
        return;
      }
    } catch {
      router.push("/login");
      return;
    }

    async function fetchProperty() {
      try {
        const response = await fetch("/api/properties", {
          credentials: "same-origin",
          cache: "no-store",
        });

        const data = await response.json();

        if (response.status === 401) {
          router.push("/login");
          return;
        }

        if (!response.ok) {
          throw new Error(data.error || "Properties load nahi hui.");
        }

        const property: Property | undefined = data.properties?.find(
          (item: Property) => item.id === id
        );

        if (!property) {
          throw new Error("Property nahi mili.");
        }

        setForm({
          title: property.title,
          description: property.description,
          propertyType: property.propertyType || "FLAT",
          furnishing: property.furnishing || "UNFURNISHED",
          availability: property.availability || "AVAILABLE",
          price: String(property.price),
          address: property.address,
          city: property.city,
          bedrooms: String(property.bedrooms),
          bathrooms: String(property.bathrooms),
        });

        setAmenities(property.amenities || []);
        setImages(property.images || []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    }

    fetchProperty();
  }, [id, router]);

  function handleChange(
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    setForm((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));
  }

  function handleAmenityChange(amenity: string) {
    setAmenities((previous) =>
      previous.includes(amenity)
        ? previous.filter((item) => item !== amenity)
        : [...previous, amenity]
    );
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files || []);
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (selected.some((file) => !allowedTypes.includes(file.type))) {
      setError("Sirf JPG, PNG aur WEBP images allowed hain.");
      e.target.value = "";
      return;
    }

    if (selected.some((file) => file.size > 5 * 1024 * 1024)) {
      setError("Har image maximum 5MB ki honi chahiye.");
      e.target.value = "";
      return;
    }

    if (images.length + newFiles.length + selected.length > 5) {
      setError("Maximum 5 images allowed hain.");
      e.target.value = "";
      return;
    }

    setError("");
    setNewFiles((previous) => [...previous, ...selected]);
    e.target.value = "";
  }

  function removeExistingImage(index: number) {
    setImages((previous) => previous.filter((_, i) => i !== index));
  }

  function removeNewImage(index: number) {
    setNewFiles((previous) => previous.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      let finalImages = [...images];

      if (newFiles.length > 0) {
        const formData = new FormData();

        newFiles.forEach((file) => {
          formData.append("images", file);
        });

        const uploadResponse = await fetch("/api/upload", {
          method: "POST",
          credentials: "same-origin",
          body: formData,
        });

        const uploadData = await uploadResponse.json();

        if (uploadResponse.status === 401) {
          router.push("/login");
          return;
        }

        if (!uploadResponse.ok) {
          throw new Error(uploadData.error || "Image upload failed.");
        }

        finalImages = [
          ...finalImages,
          ...uploadData.images.map(
            (image: { url: string }) => image.url
          ),
        ];
      }

      const response = await fetch("/api/properties", {
        method: "PUT",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id,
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
          images: finalImages,
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        router.push("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(data.error || "Property update failed.");
      }

      alert("Property successfully update ho gayi!");
      router.push("/owner/properties");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="p-10 text-center text-lg">
        Loading property...
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-10">
      <div className="mx-auto max-w-3xl">
        <button
          onClick={() => router.push("/owner/properties")}
          className="mb-6 font-semibold text-blue-700"
        >
          ← Back to My Properties
        </button>

        <h1 className="text-3xl font-extrabold text-slate-900">
          Edit Property
        </h1>

        <p className="mb-8 mt-2 text-slate-500">
          Update your property details and images.
        </p>

        {error && (
          <div className="mb-5 rounded-xl bg-red-100 p-4 text-red-700">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div>
            <label className="mb-2 block font-semibold">Property Title</label>
            <input name="title" required value={form.title} onChange={handleChange} className={inputClass} />
          </div>

          <div>
            <label className="mb-2 block font-semibold">Property Type</label>
            <select name="propertyType" value={form.propertyType} onChange={handleChange} className={inputClass}>
              <option value="FLAT">Flat / Apartment</option>
              <option value="HOUSE">Independent House</option>
              <option value="VILLA">Villa</option>
              <option value="PG">PG</option>
              <option value="ROOM">Room</option>
            </select>
          </div>

          <div>
            <label className="mb-2 block font-semibold">Furnishing Status</label>
            <select name="furnishing" value={form.furnishing} onChange={handleChange} className={inputClass}>
              <option value="FURNISHED">Furnished</option>
              <option value="SEMI_FURNISHED">Semi-Furnished</option>
              <option value="UNFURNISHED">Unfurnished</option>
            </select>
          </div>

          <div>
            <label className="mb-2 block font-semibold">Property Availability</label>
            <select name="availability" value={form.availability} onChange={handleChange} className={inputClass}>
              <option value="AVAILABLE">Available</option>
              <option value="BOOKED">Booked</option>
              <option value="RENTED">Rented</option>
            </select>
            <p className="mt-1 text-sm text-slate-500">
              Property ka current rental status select karo.
            </p>
          </div>

          <div>
            <label className="mb-3 block font-semibold">Available Amenities</label>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {AMENITIES.map((amenity) => (
                <label key={amenity} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-3 text-slate-700 hover:bg-blue-50">
                  <input type="checkbox" checked={amenities.includes(amenity)} onChange={() => handleAmenityChange(amenity)} className="h-4 w-4 accent-blue-600" />
                  <span>{amenity}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block font-semibold">Description</label>
            <textarea name="description" required rows={4} value={form.description} onChange={handleChange} className={inputClass} />
          </div>

          <div>
            <label className="mb-2 block font-semibold">Monthly Rent (₹)</label>
            <input name="price" type="number" min="1" required value={form.price} onChange={handleChange} className={inputClass} />
          </div>

          <div>
            <label className="mb-2 block font-semibold">Full Address</label>
            <textarea name="address" required rows={2} value={form.address} onChange={handleChange} className={inputClass} />
          </div>

          <div>
            <label className="mb-2 block font-semibold">City</label>
            <input name="city" required value={form.city} onChange={handleChange} className={inputClass} />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-2 block font-semibold">Bedrooms</label>
              <select name="bedrooms" value={form.bedrooms} onChange={handleChange} className={inputClass}>
                {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block font-semibold">Bathrooms</label>
              <select name="bathrooms" value={form.bathrooms} onChange={handleChange} className={inputClass}>
                {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-3 block font-semibold">Current Images</label>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {images.map((image, index) => (
                <div key={image} className="relative">
                  <img src={image} alt={`Property ${index + 1}`} className="h-32 w-full rounded-xl object-cover" />
                  <button type="button" onClick={() => removeExistingImage(index)} className="absolute right-2 top-2 rounded-full bg-red-600 px-3 py-1 text-white">
                    ×
                  </button>
                </div>
              ))}

              {newFiles.map((file, index) => (
                <div key={`${file.name}-${index}`} className="relative">
                  <img src={URL.createObjectURL(file)} alt={file.name} className="h-32 w-full rounded-xl object-cover" />
                  <button type="button" onClick={() => removeNewImage(index)} className="absolute right-2 top-2 rounded-full bg-red-600 px-3 py-1 text-white">
                    ×
                  </button>
                </div>
              ))}
            </div>

            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleFileChange} className="mt-4 block w-full text-sm" />

            <p className="mt-2 text-sm text-slate-500">
              Maximum 5 images, 5MB each. JPG, PNG or WEBP.
            </p>
          </div>

          <button type="submit" disabled={saving} className="w-full rounded-xl bg-blue-700 px-6 py-4 font-bold text-white hover:bg-blue-800 disabled:opacity-50">
            {saving ? "Updating Property..." : "Update Property"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function EditPropertyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          Loading property...
        </div>
      }
    >
      <EditPropertyForm />
    </Suspense>
  );
}
