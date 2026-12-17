import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  Search,
  ShieldCheck,
  BarChart3,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const features = [
  {
    icon: Search,
    title: "Discover resources",
    text: "Search and filter meeting rooms, labs and equipment by category, location and capacity.",
  },
  {
    icon: Clock,
    title: "Live availability",
    text: "See open 30-minute slots for any date, based on real bookings and each resource's schedule.",
  },
  {
    icon: ShieldCheck,
    title: "No double bookings",
    text: "Conflicts are blocked by the database itself, even when many people book at the same moment.",
  },
  {
    icon: BarChart3,
    title: "Admin insights",
    text: "Manage resources, review every booking and track how much each resource is used.",
  },
];

const steps = [
  { n: "1", title: "Pick a resource", text: "Browse what is available and check its details." },
  { n: "2", title: "Choose a slot", text: "Select a date and the 30-minute slots that suit you." },
  { n: "3", title: "Confirm", text: "Add a purpose and book. Manage or cancel from My Bookings." },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-20">
      <section className="mx-auto max-w-3xl pt-8 text-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700">
          <CalendarCheck className="h-4 w-4" /> Shared resource booking
        </span>
        <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Book shared spaces and equipment, without the scheduling chaos.
        </h1>
        <p className="mt-5 text-lg text-slate-600">
          ReserveX gives your organization one place to find resources, check real availability
          and book with confidence.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {user ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 font-medium text-white shadow-sm hover:bg-indigo-700"
            >
              Go to dashboard <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 font-medium text-white shadow-sm hover:bg-indigo-700"
              >
                Get started <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="rounded-lg border border-slate-300 bg-white px-6 py-3 font-medium text-slate-700 hover:bg-slate-50"
              >
                Log in
              </Link>
            </>
          )}
        </div>
      </section>

      <section>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl bg-slate-900 px-6 py-12 text-white sm:px-12">
        <h2 className="text-center text-2xl font-bold">How it works</h2>
        <div className="mt-8 grid gap-8 sm:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="text-center">
              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-indigo-500 font-bold">
                {s.n}
              </span>
              <h3 className="mt-4 font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-slate-300">{s.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}