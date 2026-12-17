import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, MapPin, Search, Users } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import Pagination from "../components/Pagination";
import { CATEGORY_LABELS } from "../utils/format";

const inputClass =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";

export default function ResourcesPage() {
  const [filters, setFilters] = useState({ search: "", category: "", minCapacity: "" });
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ resources: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(filters.search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [filters.search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    const params = { page, limit: 12 };
    if (debouncedSearch) params.search = debouncedSearch;
    if (filters.category) params.category = filters.category;
    if (filters.minCapacity) params.minCapacity = filters.minCapacity;

    api
      .get("/resources", { params })
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => !cancelled && setError(getErrorMessage(err)))
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, filters.category, filters.minCapacity, page]);

  const setFilter = (name, value) => {
    setFilters((f) => ({ ...f, [name]: value }));
    if (name !== "search") setPage(1);
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Resources</h1>
      <p className="mt-1 text-slate-600">Find a room, lab or piece of equipment to book.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_200px_160px]">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, description or location"
            value={filters.search}
            onChange={(e) => setFilter("search", e.target.value)}
            className={`${inputClass} w-full pl-9`}
          />
        </div>
        <select
          value={filters.category}
          onChange={(e) => setFilter("category", e.target.value)}
          className={inputClass}
        >
          <option value="">All categories</option>
          {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input
          type="number"
          min="1"
          placeholder="Min capacity"
          value={filters.minCapacity}
          onChange={(e) => setFilter("minCapacity", e.target.value)}
          className={inputClass}
        />
      </div>

      {error && <p className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-20 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : data.resources.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <p className="font-medium text-slate-900">No resources found</p>
          <p className="mt-1 text-sm text-slate-600">Try changing your search or filters.</p>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.resources.map((r) => (
            <Link
              key={r._id}
              to={`/resources/${r._id}`}
              className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-indigo-300 hover:shadow-md"
            >
              {r.imageUrl ? (
                <img src={r.imageUrl} alt={r.name} className="h-40 w-full object-cover" />
              ) : (
                <div className="flex h-40 items-center justify-center bg-gradient-to-br from-slate-100 to-indigo-50 text-4xl font-bold text-indigo-300">
                  {r.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-slate-900 group-hover:text-indigo-700">{r.name}</h3>
                  {!r.isActive && (
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
                      Inactive
                    </span>
                  )}
                </div>
                <span className="mt-2 inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                  {CATEGORY_LABELS[r.category] || r.category}
                </span>
                <div className="mt-3 space-y-1 text-sm text-slate-600">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-slate-400" /> {r.location}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-slate-400" /> Up to {r.capacity} people
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Pagination pagination={data.pagination} onChange={setPage} />
    </div>
  );
}