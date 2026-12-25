
import Link from "next/link";

const categories = [
  { icon: "🏢", title: "Apartments", text: "Modern city living" },
  { icon: "🏡", title: "Independent Houses", text: "Space for your family" },
  { icon: "🛏️", title: "PG & Hostels", text: "Affordable stays" },
  { icon: "🏬", title: "Commercial", text: "Spaces for your business" },
];

const features = [
  {
    icon: "✓",
    title: "Verified Properties",
    text: "Find genuine rental properties with confidence.",
  },
  {
    icon: "⌕",
    title: "Easy Property Search",
    text: "Discover homes based on your needs and budget.",
  },
  {
    icon: "♡",
    title: "Direct Connections",
    text: "Connect with property owners easily.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      {/* Hero */}
      <section
        id="home"
        className="relative overflow-hidden bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-800"
      >
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 md:grid-cols-2 md:py-28">
          <div>
            <span className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm text-blue-100">
              Find a place you will love
            </span>

            <h1 className="mt-8 text-5xl font-extrabold leading-tight text-white md:text-6xl">
              Find Your Perfect
              <span className="block text-blue-300">Rental Home</span>
            </h1>

            <p className="mt-6 max-w-lg text-lg leading-8 text-blue-100">
              Discover apartments, houses and rooms that match your lifestyle
              and budget. Your next home is just a search away.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">
              <Link
                href="/signup"
                className="rounded-xl bg-white px-7 py-3.5 font-bold text-blue-900 shadow-lg transition hover:bg-blue-50"
              >
                Get Started →
              </Link>

              <a
                href="#categories"
                className="rounded-xl border border-white/40 px-7 py-3.5 font-semibold text-white transition hover:bg-white/10"
              >
                Explore Properties
              </a>
            </div>
          </div>

          {/* Search Card */}
          <div className="rounded-3xl border border-white/20 bg-white/10 p-5 shadow-2xl backdrop-blur-sm md:p-8">
            <div className="rounded-2xl bg-white p-6 text-slate-900 md:p-8">
              <div className="text-5xl">🏡</div>

              <h2 className="mt-5 text-2xl font-bold">
                Where do you want to live?
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Start exploring your next home.
              </p>

              <form action="/tenant/dashboard" method="GET" className="mt-7 space-y-4">
                <div>
                  <label htmlFor="city" className="mb-2 block text-sm font-semibold">
                    Location
                  </label>

                  <input
                    id="city"
                    name="city"
                    type="text"
                    placeholder="Enter city, e.g. Bhopal"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="propertyType"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Property Type
                  </label>

                  <select
                    id="propertyType"
                    name="type"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-600"
                  >
                    <option value="">All Properties</option>
                    <option value="FLAT">Flat / Apartment</option>
                    <option value="HOUSE">Independent House</option>
                    <option value="VILLA">Villa</option>
                    <option value="PG">PG / Hostel</option>
                    <option value="ROOM">Room</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-blue-700 py-3.5 font-bold text-white hover:bg-blue-800"
                >
                  Search Properties →
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="mx-auto max-w-7xl px-6 py-20">
        <div className="text-center">
          <p className="font-bold uppercase tracking-widest text-blue-700">
            Explore Categories
          </p>

          <h2 className="mt-3 text-3xl font-extrabold md:text-4xl">
            Find the Right Space for You
          </h2>

          <p className="mt-4 text-slate-500">
            Explore different types of rental properties.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category) => (
            <div
              key={category.title}
              className="rounded-2xl border border-slate-200 p-7 transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl"
            >
              <div className="text-4xl">{category.icon}</div>
              <h3 className="mt-5 text-lg font-bold">{category.title}</h3>
              <p className="mt-2 text-sm text-slate-500">{category.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* About */}
      <section id="about" className="bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center">
            <p className="font-bold uppercase tracking-widest text-blue-700">
              Why Rentify?
            </p>

            <h2 className="mt-3 text-3xl font-extrabold md:text-4xl">
              A Smarter Way to Find Your Home
            </h2>
          </div>

          <div className="mt-12 grid gap-7 md:grid-cols-3">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="rounded-2xl bg-white p-8 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-2xl font-bold text-blue-700">
                  {feature.icon}
                </div>

                <h3 className="mt-6 text-xl font-bold">{feature.title}</h3>
                <p className="mt-3 leading-7 text-slate-500">{feature.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-blue-800 px-6 py-16 text-center text-white">
        <h2 className="text-3xl font-extrabold md:text-4xl">
          Ready to Find Your Next Home?
        </h2>

        <p className="mx-auto mt-4 max-w-xl text-blue-100">
          Join Rentify and start exploring rental properties today.
        </p>

        <Link
          href="/signup"
          className="mt-8 inline-block rounded-xl bg-white px-8 py-3.5 font-bold text-blue-900 hover:bg-blue-50"
        >
          Create Your Account →
        </Link>
      </section>

      {/* Footer */}
      <footer className="bg-slate-950 px-6 py-8 text-center text-sm text-slate-400">
        <p className="text-2xl font-extrabold text-white">Rentify</p>
        <p className="mt-3">Find your space. Feel at home.</p>
        <p className="mt-5">
        © 2026 Rentify. All rights reserved.
        </p>
      </footer>
    </main>
  );
}
