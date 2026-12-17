import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, Loader2, MapPin, X } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import Pagination from "../components/Pagination";
import { formatRange } from "../utils/format";

const TABS = [
  { key: "upcoming", label: "Upcoming", params: { status: "confirmed", upcoming: true } },
  { key: "past", label: "Past", params: { status: "confirmed", upcoming: false } },
  { key: "cancelled", label: "Cancelled", params: { status: "cancelled" } },
];

export default function MyBookingsPage() {
  const [tab, setTab] = useState("upcoming");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ bookings: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { params } = TABS.find((t) => t.key === tab);
      const res = await api.get("/bookings/mine", { params: { ...params, page, limit: 8 } });
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [tab, page]);

  useEffect(() => {
    load();
  }, [load]);

  const changeTab = (key) => {
    setTab(key);
    setPage(1);
  };

  const handleCancel = async (booking) => {
    if (!window.confirm("Cancel this booking? The slots will be released for others.")) return;
    setCancellingId(booking._id);
    setError("");
    try {
      await api.patch(`/bookings/${booking._id}/cancel`);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">My bookings</h1>

      <div className="mt-6 inline-flex rounded-lg border border-slate-200 bg-white p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => changeTab(t.key)}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
              tab === t.key ? "bg-indigo-600 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : data.bookings.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <p className="font-medium text-slate-900">No {tab} bookings</p>
          {tab === "upcoming" && (
            <Link
              to="/resources"
              className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Book a resource
            </Link>
          )}
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {data.bookings.map((b) => {
            const canCancel = b.status === "confirmed" && new Date(b.startTime) > new Date();
            return (
              <li
                key={b._id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/resources/${b.resource?._id}`}
                      className="font-semibold text-slate-900 hover:text-indigo-700"
                    >
                      {b.resource?.name}
                    </Link>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        b.status === "confirmed"
                          ? "bg-green-100 text-green-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-700">
                    {formatRange(b.startTime, b.endTime, b.resource?.timezone)}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-500">
                    <MapPin className="h-3.5 w-3.5" /> {b.resource?.location}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">{b.purpose}</p>
                </div>
                {canCancel && (
                  <button
                    onClick={() => handleCancel(b)}
                    disabled={cancellingId === b._id}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
                  >
                    {cancellingId === b._id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <X className="h-4 w-4" />
                    )}
                    Cancel
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Pagination pagination={data.pagination} onChange={setPage} />
    </div>
  );
}