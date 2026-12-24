
import { useEffect, useState } from "react";
import {
  Users,
  BriefcaseBusiness,
  FileText,
  CalendarDays,
  TrendingUp,
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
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

export default function Dashboard() {
  const { user, setUser } = useAuth();

  const [overview, setOverview] = useState(null);
  const [statuses, setStatuses] = useState([]);
  const [applications, setApplications] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const profile = await api.get("/recruiters/me");
        setUser(profile.data);

        const results = await Promise.all([
          api.get("/dashboard/overview"),
          api.get("/dashboard/application-status"),
          api.get("/dashboard/recent-applications"),
          api.get("/dashboard/upcoming-interviews"),
          api.get("/dashboard/top-candidates"),
        ]);

        setOverview(results[0].data);
        setStatuses(results[1].data);
        setApplications(results[2].data);
        setInterviews(results[3].data);
        setCandidates(results[4].data);
      } catch (err) {
        setError(
          err.response?.data?.detail || "Unable to load dashboard."
        );
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, [setUser]);

  const stats = overview
    ? [
        {
          label: "Candidates",
          value: overview.total_candidates,
          icon: Users,
        },
        {
          label: "Applications",
          value: overview.total_applications,
          icon: FileText,
        },
        {
          label: "Open Jobs",
          value: overview.open_jobs,
          icon: BriefcaseBusiness,
        },
        {
          label: "Total Interviews",
          value: overview.total_interviews,
          icon: CalendarDays,
        },
      ]
    : [];

  return (
    <div className="min-h-screen flex bg-slate-100">
      <Sidebar />

      <main className="flex-1 p-8 overflow-x-hidden">
        <header className="flex flex-wrap justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              Recruiter Dashboard
            </h1>
            <p className="text-slate-500 mt-2">
              Welcome back, {user?.full_name || "Recruiter"}.
            </p>
          </div>

          <div className="bg-white px-5 py-3 rounded-xl shadow-sm">
            <p className="font-semibold">{user?.company_name || "HireFlow"}</p>
            <p className="text-xs text-slate-500">{user?.email || ""}</p>
          </div>
        </header>

        {loading && (
          <p className="text-slate-500">Loading dashboard data...</p>
        )}

        {error && (
          <div className="bg-red-50 text-red-700 p-4 rounded-xl mb-6">
            {error}
          </div>
        )}

        {!loading && overview && (
          <>
            <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
              {stats.map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className="bg-white p-6 rounded-2xl shadow-sm"
                >
                  <div className="flex justify-between items-center">
                    <p className="text-slate-500">{label}</p>
                    <Icon className="text-indigo-600" size={22} />
                  </div>

                  <h2 className="text-3xl font-bold mt-4">{value}</h2>
                </div>
              ))}
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              <div className="bg-white p-6 rounded-2xl shadow-sm">
                <h2 className="font-bold text-lg mb-2">
                  Application Status
                </h2>

                <div className="h-72">
                  {statuses.some((item) => item.count > 0) ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statuses.filter((item) => item.count > 0)}
                          dataKey="count"
                          nameKey="status"
                          outerRadius={100}
                          label
                        >
                          {statuses
                            .filter((item) => item.count > 0)
                            .map((item, index) => (
                              <Cell
                                key={item.status}
                                fill={COLORS[index % COLORS.length]}
                              />
                            ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-400">
                      No application data available.
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm">
                <h2 className="font-bold text-lg mb-5">
                  Upcoming Interviews
                </h2>

                <p className="text-3xl font-bold text-indigo-600 mb-5">
                  {overview.upcoming_interviews}
                </p>

                <div className="space-y-4">
                  {interviews.slice(0, 4).map((item) => (
                    <div
                      key={item.interview_id}
                      className="border-b pb-3"
                    >
                      <p className="font-semibold">
                        {item.candidate_name}
                      </p>
                      <p className="text-sm text-slate-500">
                        {item.job_title}
                      </p>
                      <p className="text-xs text-indigo-600 mt-1">
                        {new Date(item.interview_date).toLocaleString()}
                      </p>
                    </div>
                  ))}

                  {interviews.length === 0 && (
                    <p className="text-slate-400">
                      No upcoming interviews.
                    </p>
                  )}
                </div>
              </div>
            </section>

            <section className="bg-white rounded-2xl shadow-sm p-6 mb-8 overflow-x-auto">
              <h2 className="font-bold text-lg mb-5">
                Recent Applications
              </h2>

              <table className="w-full text-left min-w-[600px]">
                <thead>
                  <tr className="text-slate-500 text-sm border-b">
                    <th className="py-3">Candidate</th>
                    <th>Job</th>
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
                        <p className="font-semibold">{item.candidate_name}</p>
                        <p className="text-xs text-slate-500">
                          {item.candidate_email}
                        </p>
                      </td>

                      <td>{item.job_title}</td>

                      <td>
                        <span className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full text-xs">
                          {item.application_status}
                        </span>
                      </td>

                      <td className="text-sm text-slate-500">
                        {new Date(item.applied_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {applications.length === 0 && (
                <p className="text-slate-400 py-5">
                  No applications found.
                </p>
              )}
            </section>

            <section className="bg-white rounded-2xl shadow-sm p-6">
              <div className="flex items-center gap-2 mb-5">
                <TrendingUp className="text-indigo-600" />
                <h2 className="font-bold text-lg">
                  Top AI-Matched Candidates
                </h2>
              </div>

              <div className="space-y-4">
                {candidates.slice(0, 5).map((candidate) => (
                  <div
                    key={candidate.application_id}
                    className="flex flex-wrap justify-between gap-3 border-b pb-4"
                  >
                    <div>
                      <p className="font-semibold">
                        {candidate.candidate_name}
                      </p>
                      <p className="text-sm text-slate-500">
                        {candidate.job_title}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="font-bold text-indigo-600">
                        {candidate.match_score.toFixed(1)}%
                      </p>
                      <p className="text-xs text-slate-500">
                        Match score
                      </p>
                    </div>
                  </div>
                ))}

                {candidates.length === 0 && (
                  <p className="text-slate-400">
                    No candidate evaluations available.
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
