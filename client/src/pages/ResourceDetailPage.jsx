import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, MapPin, Users } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  CATEGORY_LABELS,
  DAY_NAMES,
  formatDateString,
  formatRange,
  todayString,
} from "../utils/format";

const MAX_SLOTS = 16;

const slotStyles = {
  available: "border-slate-300 bg-white text-slate-800 hover:border-indigo-400 hover:bg-indigo-50",
  selected: "border-indigo-600 bg-indigo-600 text-white",
  booked: "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through",
  past: "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300",
};

export default function ResourceDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [resource, setResource] = useState(null);
  const [resourceError, setResourceError] = useState("");
    const [date, setDate] = useState(() => {
    const fromLink = searchParams.get("date");
    return fromLink && /^\d{4}-\d{2}-\d{2}$/.test(fromLink) ? fromLink : todayString();
  });
  const [slotData, setSlotData] = useState({ slots: [], reason: "" });
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selection, setSelection] = useState(null); // { from, to } slot indexes
  const [purpose, setPurpose] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null); // { type, text }

  useEffect(() => {
    api
      .get(`/resources/${id}`)
      .then((res) => setResource(res.data.resource))
      .catch((err) => setResourceError(getErrorMessage(err)));
  }, [id]);

  const loadSlots = useCallback(async () => {
    setSlotsLoading(true);
    try {
      const res = await api.get(`/resources/${id}/slots`, { params: { date } });
      setSlotData({ slots: res.data.slots, reason: res.data.reason || "" });
    } catch (err) {
      setSlotData({ slots: [], reason: "" });
      setMessage({ type: "error", text: getErrorMessage(err) });
    } finally {
      setSlotsLoading(false);
    }
  }, [id, date]);

  useEffect(() => {
    setSelection(null);
    loadSlots();
  }, [loadSlots]);

  const handleSlotClick = (i) => {
    const slot = slotData.slots[i];
    if (slot.status !== "available") return;
    setMessage(null);

    setSelection((sel) => {
      if (!sel) return { from: i, to: i };
      const { from, to } = sel;
      if (i === from && i === to) return null;
      if (i === from) return { from: from + 1, to };
      if (i === to) return { from, to: to - 1 };
      if (i === from - 1 && to - i + 1 <= MAX_SLOTS) return { from: i, to };
      if (i === to + 1 && i - from + 1 <= MAX_SLOTS) return { from, to: i };
      return { from: i, to: i };
    });
  };

  const selected = useMemo(() => {
    if (!selection) return null;
    const first = slotData.slots[selection.from];
    const last = slotData.slots[selection.to];
    if (!first || !last) return null;
    return {
      start: first.start,
      end: last.end,
      count: selection.to - selection.from + 1,
    };
  }, [selection, slotData.slots]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    setMessage(null);

    try {
      await api.post("/bookings", {
        resource: id,
        start: selected.start,
        end: selected.end,
        purpose: purpose.trim(),
      });
      setMessage({
        type: "success",
        text: `Booked ${formatRange(selected.start, selected.end, resource?.timezone)}.`,
      });
      setSelection(null);
      setPurpose("");
    } catch (err) {
      setMessage({ type: "error", text: getErrorMessage(err) });
      setSelection(null);
    } finally {
      setSubmitting(false);
      loadSlots();
    }
  };

  if (resourceError) {
    return (
      <div className="py-16 text-center">
        <p className="text-lg font-medium text-slate-900">{resourceError}</p>
        <Link to="/resources" className="mt-4 inline-block text-indigo-600 hover:text-indigo-700">
          Back to resources
        </Link>
      </div>
    );
  }

  if (!resource) {
    return (
      <div className="flex justify-center py-20 text-slate-400">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const availabilityByDay = DAY_NAMES.map((name, dow) => ({
    name,
    windows: resource.weeklyAvailability.filter((w) => w.dayOfWeek === dow),
  }));

  return (
    <div>
      <Link
        to="/resources"
        className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> All resources
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <aside className="space-y-5">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {resource.imageUrl && (
              <img src={resource.imageUrl} alt={resource.name} className="h-48 w-full object-cover" />
            )}
            <div className="p-6">
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                {CATEGORY_LABELS[resource.category] || resource.category}
              </span>
              <h1 className="mt-3 text-2xl font-bold text-slate-900">{resource.name}</h1>
              {resource.description && <p className="mt-2 text-slate-600">{resource.description}</p>}
              <div className="mt-4 space-y-1.5 text-sm text-slate-600">
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-slate-400" /> {resource.location}
                </p>
                <p className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-slate-400" /> Up to {resource.capacity} people
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="font-semibold text-slate-900">Weekly availability</h2>
            <p className="text-xs text-slate-500">Times in {resource.timezone}</p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {availabilityByDay.map(({ name, windows }) => (
                <li key={name} className="flex justify-between">
                  <span className="font-medium text-slate-700">{name}</span>
                  <span className="text-slate-600">
                    {windows.length
                      ? windows.map((w) => `${w.startTime}-${w.endTime}`).join(", ")
                      : "Closed"}
                  </span>
                </li>
              ))}
            </ul>
            {resource.blackoutDates.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="text-sm font-medium text-slate-700">Unavailable dates</p>
                <ul className="mt-1 space-y-0.5 text-sm text-slate-600">
                  {resource.blackoutDates.map((b) => (
                    <li key={b.date}>
                      {formatDateString(b.date)}
                      {b.reason ? ` (${b.reason})` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </aside>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Book a time</h2>

          {!resource.isActive && (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              This resource is inactive and cannot be booked.
            </p>
          )}

          <div className="mt-4">
            <label htmlFor="date" className="block text-sm font-medium text-slate-700">
              Date
            </label>
            <input
              id="date"
              type="date"
              min={todayString(resource.timezone)}
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div className="mt-6">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border border-slate-300 bg-white" /> Available
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-indigo-600" /> Selected
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-slate-200" /> Booked / past
              </span>
            </div>

            {slotsLoading ? (
              <div className="flex justify-center py-12 text-slate-400">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : slotData.slots.length === 0 ? (
              <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                {slotData.reason || "No slots available on this date."}
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {slotData.slots.map((slot, i) => {
                  const isSelected = selection && i >= selection.from && i <= selection.to;
                  const style = isSelected ? slotStyles.selected : slotStyles[slot.status];
                  return (
                    <button
                      key={slot.start}
                      type="button"
                      disabled={slot.status !== "available"}
                      onClick={() => handleSlotClick(i)}
                      className={`rounded-lg border px-2 py-2 text-sm font-medium transition ${style}`}
                    >
                      {slot.startTime}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {message && (
            <div
              className={`mt-5 flex items-start gap-2 rounded-lg border p-3 text-sm ${
                message.type === "success"
                  ? "border-green-200 bg-green-50 text-green-800"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {message.type === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div>
                <p>{message.text}</p>
                {message.type === "success" && (
                  <Link to="/bookings" className="mt-1 inline-block font-medium underline">
                    View my bookings
                  </Link>
                )}
              </div>
            </div>
          )}

          {selected && (
            <form onSubmit={handleBook} className="mt-6 space-y-4 border-t border-slate-100 pt-6">
              <div className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900">
                <p className="font-medium">{formatRange(selected.start, selected.end, resource.timezone)}</p>
                <p className="text-indigo-700">
                  {selected.count} slot{selected.count > 1 ? "s" : ""} ({selected.count * 30} minutes)
                </p>
              </div>

              {user ? (
                <>
                  <div>
                    <label htmlFor="purpose" className="block text-sm font-medium text-slate-700">
                      Purpose
                    </label>
                    <input
                      id="purpose"
                      required
                      minLength={3}
                      maxLength={300}
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      placeholder="e.g. Sprint planning"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {submitting ? "Booking..." : "Confirm booking"}
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  state={{ from: location }}
                  className="block rounded-lg bg-indigo-600 px-4 py-2.5 text-center font-medium text-white hover:bg-indigo-700"
                >
                  Log in to book
                </Link>
              )}
            </form>
          )}
        </section>
      </div>
    </div>
  );
}