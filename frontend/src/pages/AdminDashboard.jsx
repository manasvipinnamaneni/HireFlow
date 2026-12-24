
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  UserCheck,
  UserRound,
  BriefcaseBusiness,
  FileText,
  CalendarDays,
  Clock,
  ArrowRight,
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from "recharts";

import api from "../services/api";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";

const COLORS = [
  "#4f46e5",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#64748b",
];

function StatCard({ label, value, icon: Icon, description }) {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div className="rounded-xl bg-indigo-50 p-3">
          <Icon size={21} className="text-indigo-600" />
        </div>
      </div>

      <h2 className="mt-4 text-3xl font-bold text-slate-900">
        {value ?? 0}
      </h2>

      {description && (
        <p className="mt-2 text-xs text-slate-500">{description}</p>
      )}
    </div>
  );
}

function ChartCard({ title, data, nameKey }) {
  const chartData = data.filter((item) => item.count > 0);

  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-lg font-bold text-slate-800">{title}</h2>

      <div className="h-72">
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="count"
                nameKey={nameKey}
                outerRadius={95}
                label={({ name, value }) => `${name}: ${value}`}
              >
                {chartData.map((item, index) => (
                  <Cell
                    key={item[nameKey]}
                    fill={COLORS[index % COLORS.length]}
                  />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            No data available.
          </div>
        )}
      </div>
    </section>
  );
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString();
}

function StatusBadge({ status }) {
  const normalized = (status || "unknown").toLowerCase();

  const styles = {
    applied: "bg-blue-50 text-blue-700",
    under_review: "bg-amber-50 text-amber-700",
    shortlisted: "bg-emerald-50 text-emerald-700",
    interview_scheduled: "bg-violet-50 text-violet-700",
    selected: "bg-green-50 text-green-700",
    rejected: "bg-red-50 text-red-700",
    open: "bg-green-50 text-green-700",
    pending: "bg-amber-50 text-amber-700",
    scheduled: "bg-blue-50 text-blue-700",
    draft: "bg-slate-100 text-slate-700",
    closed: "bg-slate-100 text-slate-700",
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${
        styles[normalized] || "bg-slate-100 text-slate-600"
      }`}
    >
      {normalized.replaceAll("_", " ")}
    </span>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();

  const [overview, setOverview] = useState(null);
  const [applicationStatuses, setApplicationStatuses] = useState([]);
  const [jobStatuses, setJobStatuses] = useState([]);
  const [applications, setApplications] = useState([]);
  const [interviews, setInterviews] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadDashboard = async () => {
      try {
        setLoading(true);
        setError("");

        const results = await Promise.all([
          api.get("/dashboard/admin/overview"),
          api.get("/dashboard/admin/application-status"),
          api.get("/dashboard/admin/job-status"),
          api.get("/dashboard/admin/recent-applications"),
          api.get("/dashboard/admin/upcoming-interviews"),
        ]);

        if (!active) return;

        setOverview(results[0].data);
        setApplicationStatuses(results[1].data);
        setJobStatuses(results[2].data);
        setApplications(results[3].data);
        setInterviews(results[4].data);
      } catch (err) {
        if (!active) return;

        setError(
          err.response?.data?.detail ||
            "Unable to load the admin dashboard. Please try again."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  const stats = overview
    ? [
        {
          label: "Total Recruiters",
          value: overview.total_recruiters,
          icon: Users,
          description: `${overview.approved_recruiters} approved`,
        },
        {
          label: "Pending Recruiters",
          value: overview.pending_recruiters,
          icon: Clock,
          description: "Awaiting approval",
        },
        {
          label: "Total Candidates",
          value: overview.total_candidates,
          icon: UserRound,
          description: "Registered candidates",
        },
        {
          label: "Total Jobs",
          value: overview.total_jobs,
          icon: BriefcaseBusiness,
          description: `${overview.open_jobs} currently open`,
        },
        {
          label: "Pending Jobs",
          value: overview.pending_jobs,
          icon: UserCheck,
          description: "Awaiting approval",
        },
        {
          label: "Applications",
          value: overview.total_applications,
          icon: FileText,
          description: "Across all recruiters",
        },
        {
          label: "Interviews",
          value: overview.total_interviews,
          icon: CalendarDays,
          description: "Total scheduled and completed",
        },
      ]
    : [];

  return (
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar />

      <main className="min-w-0 flex-1 overflow-x-hidden p-5 md:p-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
              Admin Dashboard
            </h1>
            <p className="mt-2 text-slate-500">
              Welcome back, {user?.full_name || "Admin"}.
              Here's an overview of HireFlow.
            </p>
          </div>

          <div className="rounded-xl bg-white px-5 py-3 shadow-sm">
            <p className="font-semibold text-slate-800">HireFlow Admin</p>
            <p className="text-xs text-slate-500">{user?.email || ""}</p>
          </div>
        </header>

        {loading && (
          <div className="rounded-xl bg-white p-6 text-slate-500 shadow-sm">
            Loading admin dashboard...
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {!loading && overview && (
          <>
            <section className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {stats.map((stat) => (
                <StatCard key={stat.label} {...stat} />
              ))}
            </section>

            <section className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <ChartCard
                title="Application Status"
                data={applicationStatuses}
                nameKey="status"
              />

              <ChartCard
                title="Job Status"
                data={jobStatuses}
                nameKey="status"
              />
            </section>

            <section className="mb-8 grid grid-cols-1 gap-5 md:grid-cols-2">
              <Link
                to="/recruiters"
                className="group flex items-center justify-between rounded-2xl bg-white p-6 shadow-sm transition hover:shadow-md"
              >
                <div>
                  <p className="font-bold text-slate-800">
                    Recruiter Management
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Review and manage recruiter accounts.
                  </p>
                  <p className="mt-3 text-sm font-semibold text-indigo-600">
                    {overview.pending_recruiters} pending approvals
                  </p>
                </div>
                <ArrowRight className="text-indigo-600 transition group-hover:translate-x-1" />
              </Link>

              <Link
                to="/jobs"
                className="group flex items-center justify-between rounded-2xl bg-white p-6 shadow-sm transition hover:shadow-md"
              >
                <div>
                  <p className="font-bold text-slate-800">Job Management</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Review job postings across recruiters.
                  </p>
                  <p className="mt-3 text-sm font-semibold text-indigo-600">
                    {overview.pending_jobs} pending approvals
                  </p>
                </div>
                <ArrowRight className="text-indigo-600 transition group-hover:translate-x-1" />
              </Link>
            </section>

            <section className="mb-8 overflow-x-auto rounded-2xl bg-white p-6 shadow-sm">
              <h2 className="mb-5 text-lg font-bold text-slate-800">
                Recent Applications
              </h2>

              <table className="w-full min-w-[750px] text-left">
                <thead>
                  <tr className="border-b text-sm text-slate-500">
                    <th className="py-3">Candidate</th>
                    <th>Job</th>
                    <th>Recruiter</th>
                    <th>Status</th>
                    <th>Applied</th>
                  </tr>
                </thead>

                <tbody>
                  {applications.map((item) => (
                    <tr
                      key={item.application_id}
                      className="border-b last:border-0"
                    >
                      <td className="py-4">
                        <p className="font-semibold text-slate-800">
                          {item.candidate_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.candidate_email}
                        </p>
                      </td>

                      <td className="text-sm text-slate-700">
                        {item.job_title}
                      </td>

                      <td className="text-sm text-slate-700">
                        {item.recruiter_name}
                      </td>

                      <td>
                        <StatusBadge status={item.application_status} />
                      </td>

                      <td className="text-sm text-slate-500">
                        {formatDate(item.applied_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {applications.length === 0 && (
                <p className="py-6 text-center text-sm text-slate-400">
                  No applications found.
                </p>
              )}
            </section>

            <section className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="mb-5 flex items-center gap-2">
                <CalendarDays className="text-indigo-600" size={21} />
                <h2 className="text-lg font-bold text-slate-800">
                  Upcoming Interviews
                </h2>
              </div>

              <div className="space-y-4">
                {interviews.map((item) => (
                  <div
                    key={item.interview_id}
                    className="flex flex-wrap items-center justify-between gap-4 border-b pb-4 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">
                        {item.candidate_name}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {item.job_title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Recruiter: {item.recruiter_name}
                      </p>
                      <p className="mt-1 text-xs text-indigo-600">
                        {item.interview_round}
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-sm font-medium text-slate-700">
                        {formatDate(item.interview_date)}
                      </p>
                      <div className="mt-2">
                        <StatusBadge status={item.interview_status} />
                      </div>
                    </div>
                  </div>
                ))}

                {interviews.length === 0 && (
                  <p className="py-5 text-center text-sm text-slate-400">
                    No upcoming interviews.
                  </p>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
