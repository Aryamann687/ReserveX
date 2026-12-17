import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, Pencil, Plus, Power, Trash2, X } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import Pagination from "../components/Pagination";
import { CATEGORY_LABELS, DAY_NAMES } from "../utils/format";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";

const emptyForm = () => ({
  name: "",
  description: "",
  category: "meeting-room",
  location: "",
  capacity: "",
  imageUrl: "",
  isActive: true,
  weeklyAvailability: [1, 2, 3, 4, 5].map((d) => ({
    dayOfWeek: d,
    startTime: "09:00",
    endTime: "18:00",
  })),
  blackoutDates: [],
});

const toForm = (r) => ({
  name: r.name,
  description: r.description || "",
  category: r.category,
  location: r.location,
  capacity: String(r.capacity),
  imageUrl: r.imageUrl || "",
  isActive: r.isActive,
  weeklyAvailability: r.weeklyAvailability.map(({ dayOfWeek, startTime, endTime }) => ({
    dayOfWeek,
    startTime,
    endTime,
  })),
  blackoutDates: r.blackoutDates.map(({ date, reason }) => ({ date, reason: reason || "" })),
});

function ResourceModal({ resource, onClose, onSaved }) {
  const [form, setForm] = useState(resource ? toForm(resource) : emptyForm());
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }));

  const updateWindow = (i, field, value) =>
    set(
      "weeklyAvailability",
      form.weeklyAvailability.map((w, idx) => (idx === i ? { ...w, [field]: value } : w))
    );

  const updateBlackout = (i, field, value) =>
    set(
      "blackoutDates",
      form.blackoutDates.map((b, idx) => (idx === i ? { ...b, [field]: value } : b))
    );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category,
      location: form.location.trim(),
      capacity: Number(form.capacity),
      imageUrl: form.imageUrl.trim(),
      isActive: form.isActive,
      weeklyAvailability: form.weeklyAvailability.map((w) => ({
        dayOfWeek: Number(w.dayOfWeek),
        startTime: w.startTime,
        endTime: w.endTime,
      })),
      blackoutDates: form.blackoutDates
        .filter((b) => b.date)
        .map((b) => ({ date: b.date, reason: b.reason.trim() })),
    };

    try {
      if (resource) await api.patch(`/resources/${resource._id}`, payload);
      else await api.post("/resources", payload);
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4">
      <div className="my-8 w-full max-w-2xl rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">
            {resource ? "Edit resource" : "New resource"}
          </h2>
          <button onClick={onClose} className="rounded-md p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-6 py-5">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">Name</label>
              <input required minLength={2} className={inputClass} value={form.name} onChange={(e) => set("name", e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Category</label>
              <select className={inputClass} value={form.category} onChange={(e) => set("category", e.target.value)}>
                {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Capacity</label>
              <input required type="number" min="1" step="1" className={inputClass} value={form.capacity} onChange={(e) => set("capacity", e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">Location</label>
              <input required className={inputClass} value={form.location} onChange={(e) => set("location", e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">Description</label>
              <textarea rows={2} maxLength={1000} className={inputClass} value={form.description} onChange={(e) => set("description", e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">Image URL (optional)</label>
              <input type="url" placeholder="https://..." className={inputClass} value={form.imageUrl} onChange={(e) => set("imageUrl", e.target.value)} />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">Weekly availability</label>
              <button
                type="button"
                onClick={() =>
                  set("weeklyAvailability", [
                    ...form.weeklyAvailability,
                    { dayOfWeek: 1, startTime: "09:00", endTime: "17:00" },
                  ])
                }
                className="flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
              >
                <Plus className="h-4 w-4" /> Add window
              </button>
            </div>
            {form.weeklyAvailability.length === 0 && (
              <p className="text-sm text-amber-700">No windows: this resource can never be booked.</p>
            )}
            <div className="space-y-2">
              {form.weeklyAvailability.map((w, i) => (
                <div key={i} className="flex items-center gap-2">
                  <select className={`${inputClass} w-24`} value={w.dayOfWeek} onChange={(e) => updateWindow(i, "dayOfWeek", e.target.value)}>
                    {DAY_NAMES.map((d, idx) => (
                      <option key={d} value={idx}>{d}</option>
                    ))}
                  </select>
                  <input type="time" step="1800" required className={inputClass} value={w.startTime} onChange={(e) => updateWindow(i, "startTime", e.target.value)} />
                  <span className="text-slate-400">to</span>
                  <input type="time" step="1800" required className={inputClass} value={w.endTime} onChange={(e) => updateWindow(i, "endTime", e.target.value)} />
                  <button
                    type="button"
                    onClick={() => set("weeklyAvailability", form.weeklyAvailability.filter((_, idx) => idx !== i))}
                    className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-500">Times in Asia/Kolkata, on 30-minute boundaries.</p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">Blackout dates</label>
              <button
                type="button"
                onClick={() => set("blackoutDates", [...form.blackoutDates, { date: "", reason: "" }])}
                className="flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
              >
                <Plus className="h-4 w-4" /> Add date
              </button>
            </div>
            <div className="space-y-2">
              {form.blackoutDates.map((b, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="date" required className={`${inputClass} w-44`} value={b.date} onChange={(e) => updateBlackout(i, "date", e.target.value)} />
                  <input placeholder="Reason (optional)" maxLength={200} className={inputClass} value={b.reason} onChange={(e) => updateBlackout(i, "reason", e.target.value)} />
                  <button
                    type="button"
                    onClick={() => set("blackoutDates", form.blackoutDates.filter((_, idx) => idx !== i))}
                    className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
            Active (available for booking)
          </label>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {resource ? "Save changes" : "Create resource"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminResourcesPage() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ resources: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null); // null | { resource? }
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = { page, limit: 10 };
      if (debounced) params.search = debounced;
      if (status) params.isActive = status === "active";
      const res = await api.get("/resources", { params });
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, debounced, status]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleActive = async (r) => {
    if (r.isActive && !window.confirm(`Deactivate "${r.name}"? Users will no longer see or book it.`)) return;
    setBusyId(r._id);
    setError("");
    try {
      if (r.isActive) await api.delete(`/resources/${r._id}`);
      else await api.patch(`/resources/${r._id}`, { isActive: true });
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Manage resources</h1>
          <p className="mt-1 text-slate-600">Create, edit and deactivate bookable resources.</p>
        </div>
        <button
          onClick={() => setModal({})}
          className="flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" /> New resource
        </button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_180px]">
        <input className={inputClass} placeholder="Search resources" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className={inputClass} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {error && <p className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-20 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : data.resources.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center text-slate-600">
          No resources found.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Capacity</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.resources.map((r) => (
                <tr key={r._id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{r.name}</td>
                  <td className="px-4 py-3 text-slate-600">{CATEGORY_LABELS[r.category]}</td>
                  <td className="px-4 py-3 text-slate-600">{r.location}</td>
                  <td className="px-4 py-3 text-slate-600">{r.capacity}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${r.isActive ? "bg-green-100 text-green-800" : "bg-slate-200 text-slate-700"}`}>
                      {r.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => setModal({ resource: r })} className="flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-slate-700 hover:bg-slate-50">
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => toggleActive(r)}
                        disabled={busyId === r._id}
                        className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 disabled:opacity-60 ${
                          r.isActive ? "border-red-200 text-red-700 hover:bg-red-50" : "border-green-200 text-green-700 hover:bg-green-50"
                        }`}
                      >
                        <Power className="h-3.5 w-3.5" /> {r.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination pagination={data.pagination} onChange={setPage} />

      {modal && (
        <ResourceModal
          resource={modal.resource}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            load();
          }}
        />
      )}
    </div>
  );
}