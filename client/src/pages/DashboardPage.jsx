import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, Loader2, MapPin, Search, Shield } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { formatRange } from "../utils/format";

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/bookings/mine", { params: { status: "confirmed", upcoming: true, limit: 5 } })
      .then((res) => setBookings(res.data.bookings))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Hello, {user.name}</h1>
        <p className="mt-1 text-slate-600">Here is what is coming up for you.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          to="/resources"
          className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-indigo-300"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Search className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold text-slate-900">Browse resources</p>
            <p className="text-sm text-slate-600">Find and book a space</p>
          </div>
        </Link>
        <Link
          to="/bookings"
          className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-indigo-300"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <CalendarClock className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold text-slate-900">My bookings</p>
            <p className="text-sm text-slate-600">View or cancel bookings</p>
          </div>
        </Link>
        {isAdmin && (
          <Link
            to="/admin"
            className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-indigo-300"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Shield className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold text-slate-900">Admin dashboard</p>
              <p className="text-sm text-slate-600">Stats and management</p>
            </div>
          </Link>
        )}
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Upcoming bookings</h2>
          <Link to="/bookings" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
            View all
          </Link>
        </div>

        {loading ? (
          <div className="flex justify-center py-10 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : error ? (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        ) : bookings.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-slate-600">You have no upcoming bookings.</p>
            <Link
              to="/resources"
              className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Book a resource
            </Link>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {bookings.map((b) => (
              <li key={b._id} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-slate-900">{b.resource?.name}</p>
                  <p className="flex items-center gap-1 text-sm text-slate-500">
                    <MapPin className="h-3.5 w-3.5" /> {b.resource?.location}
                  </p>
                </div>
                <p className="text-sm font-medium text-slate-700">
                  {formatRange(b.startTime, b.endTime, b.resource?.timezone)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}