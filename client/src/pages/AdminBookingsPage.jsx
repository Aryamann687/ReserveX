import { useCallback, useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import Pagination from "../components/Pagination";
import { formatRange } from "../utils/format";

const inputClass =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";

export default function AdminBookingsPage() {
  const [filters, setFilters] = useState({ status: "", resource: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const [resources, setResources] = useState([]);
  const [data, setData] = useState({ bookings: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    api
      .get("/resources", { params: { limit: 50 } })
      .then((res) => setResources(res.data.resources))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = { page, limit: 10 };
      Object.entries(filters).forEach(([k, v]) => v && (params[k] = v));
      const res = await api.get("/admin/bookings", { params });
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    load();
  }, [load]);

  const setFilter = (name, value) => {
    setFilters((f) => ({ ...f, [name]: value }));
    setPage(1);
  };

  const handleCancel = async (b) => {
    if (!window.confirm(`Cancel ${b.user?.name}'s booking of ${b.resource?.name}?`)) return;
    setBusyId(b._id);
    setError("");
    try {
      await api.patch(`/bookings/${b._id}/cancel`);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">All bookings</h1>
      <p className="mt-1 text-slate-600">Review and manage every booking.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select className={inputClass} value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
          <option value="">All statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select className={inputClass} value={filters.resource} onChange={(e) => setFilter("resource", e.target.value)}>
          <option value="">All resources</option>
          {resources.map((r) => (
            <option key={r._id} value={r._id}>{r.name}</option>
          ))}
        </select>
        <input type="date" className={inputClass} value={filters.from} onChange={(e) => setFilter("from", e.target.value)} aria-label="From date" />
        <input type="date" className={inputClass} value={filters.to} onChange={(e) => setFilter("to", e.target.value)} aria-label="To date" />
      </div>

      {error && <p className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-20 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : data.bookings.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center text-slate-600">
          No bookings match these filters.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Resource</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Purpose</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.bookings.map((b) => {
                const canCancel = b.status === "confirmed" && new Date(b.startTime) > new Date();
                return (
                  <tr key={b._id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{b.resource?.name}</td>
                    <td className="px-4 py-3 text-slate-600">
                      <div>{b.user?.name}</div>
                      <div className="text-xs text-slate-500">{b.user?.email}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatRange(b.startTime, b.endTime)}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-slate-600" title={b.purpose}>{b.purpose}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${b.status === "confirmed" ? "bg-green-100 text-green-800" : "bg-slate-200 text-slate-700"}`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canCancel && (
                        <button
                          onClick={() => handleCancel(b)}
                          disabled={busyId === b._id}
                          className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 text-red-700 hover:bg-red-50 disabled:opacity-60"
                        >
                          {busyId === b._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pagination pagination={data.pagination} onChange={setPage} />
    </div>
  );
}