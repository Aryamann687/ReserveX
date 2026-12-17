import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import { formatRange } from "../utils/format";

function StatCard({ label, value, tone = "text-slate-900" }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-3xl font-bold ${tone}`}>{value}</p>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.get("/admin/stats"), api.get("/admin/reports/utilization")])
      .then(([s, r]) => {
        setStats(s.data.stats);
        setReport(r.data.report);
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  if (error) return <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>;
  if (!stats || !report) {
    return (
      <div className="flex justify-center py-20 text-slate-400">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin dashboard</h1>
        <p className="mt-1 text-slate-600">Overview of resources and bookings.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total resources" value={stats.totalResources} />
        <StatCard label="Active resources" value={stats.activeResources} tone="text-indigo-600" />
        <StatCard label="Total bookings" value={stats.totalBookings} />
        <StatCard label="Confirmed" value={stats.confirmedBookings} tone="text-green-600" />
        <StatCard label="Cancelled" value={stats.cancelledBookings} tone="text-slate-500" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Recent bookings</h2>
            <Link to="/admin/bookings" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
              View all
            </Link>
          </div>
          {stats.recentBookings.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No bookings yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {stats.recentBookings.map((b) => (
                <li key={b._id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-slate-900">{b.resource?.name}</p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        b.status === "confirmed" ? "bg-green-100 text-green-800" : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600">{formatRange(b.startTime, b.endTime)}</p>
                  <p className="text-xs text-slate-500">
                    {b.user?.name} ({b.user?.email})
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Resource utilization</h2>
          <p className="text-sm text-slate-500">
            {report.from} to {report.to}. Overall {report.overall.utilizationPercent}%
          </p>
          {report.resources.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No resources yet.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {report.resources.map((row) => (
                <li key={row.resource._id}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-slate-800">{row.resource.name}</span>
                    <span className="text-slate-600">
                      {row.utilizationPercent}% ({row.confirmedBookings} bookings)
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{ width: `${Math.min(row.utilizationPercent, 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}