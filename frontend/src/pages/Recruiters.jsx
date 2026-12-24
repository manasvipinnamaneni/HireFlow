
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Users,
  Clock,
  UserCheck,
  UserX,
  Building2,
  Mail,
  CalendarDays,
  RefreshCw,
} from "lucide-react";

import api from "../services/api";
import Sidebar from "../components/Sidebar";

const FILTERS = [
  { label: "All Recruiters", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
];

function StatusBadge({ status }) {
  const styles = {
    pending: "bg-amber-50 text-amber-700",
    approved: "bg-emerald-50 text-emerald-700",
    rejected: "bg-red-50 text-red-700",
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {status}
    </span>
  );
}

function SummaryCard({ label, value, icon: Icon, color }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{label}</p>
        <div className={`rounded-xl p-3 ${color}`}>
          <Icon size={21} />
        </div>
      </div>

      <p className="mt-4 text-3xl font-bold text-slate-900">
        {value}
      </p>
    </div>
  );
}

export default function Recruiters() {
  const [recruiters, setRecruiters] = useState([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadRecruiters = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/recruiters");
      setRecruiters(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load recruiters."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecruiters();
  }, []);

  const counts = useMemo(() => ({
    total: recruiters.length,
    pending: recruiters.filter(
      (item) => item.approval_status === "pending"
    ).length,
    approved: recruiters.filter(
      (item) => item.approval_status === "approved"
    ).length,
    rejected: recruiters.filter(
      (item) => item.approval_status === "rejected"
    ).length,
  }), [recruiters]);

  const filteredRecruiters = useMemo(() => {
    const query = search.trim().toLowerCase();

    return recruiters.filter((recruiter) => {
      const matchesStatus =
        filter === "all" ||
        recruiter.approval_status === filter;

      const matchesSearch =
        !query ||
        recruiter.full_name?.toLowerCase().includes(query) ||
        recruiter.email?.toLowerCase().includes(query) ||
        recruiter.company_name?.toLowerCase().includes(query);

      return matchesStatus && matchesSearch;
    });
  }, [recruiters, filter, search]);

  const updateApproval = async (recruiterId, approvalStatus) => {
    const action = approvalStatus === "approved" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this recruiter?`
    );

    if (!confirmed) return;

    try {
      setProcessingId(recruiterId);
      setError("");
      setMessage("");

      const response = await api.patch(
        `/admin/recruiters/${recruiterId}/approval`,
        { approval_status: approvalStatus }
      );

      setRecruiters((previous) =>
        previous.map((recruiter) =>
          recruiter.id === recruiterId
            ? response.data
            : recruiter
        )
      );

      setMessage(
        `Recruiter ${action}d successfully.`
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          `Unable to ${action} recruiter.`
      );
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar />

      <main className="min-w-0 flex-1 overflow-x-hidden p-5 md:p-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
              Recruiter Management
            </h1>
            <p className="mt-2 text-slate-500">
              Review recruiter registrations and manage approval requests.
            </p>
          </div>

          <button
            type="button"
            onClick={loadRecruiters}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </header>

        {error && (
          <div className="mb-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-6 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">
            {message}
          </div>
        )}

        <section className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Total Recruiters"
            value={counts.total}
            icon={Users}
            color="bg-indigo-50 text-indigo-600"
          />

          <SummaryCard
            label="Pending Approvals"
            value={counts.pending}
            icon={Clock}
            color="bg-amber-50 text-amber-600"
          />

          <SummaryCard
            label="Approved"
            value={counts.approved}
            icon={UserCheck}
            color="bg-emerald-50 text-emerald-600"
          />

          <SummaryCard
            label="Rejected"
            value={counts.rejected}
            icon={UserX}
            color="bg-red-50 text-red-600"
          />
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-sm md:p-6">
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                Registered Recruiters
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {filteredRecruiters.length} recruiter(s) displayed
              </p>
            </div>

            <div className="relative w-full lg:max-w-sm">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email or company..."
                className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div className="mb-6 flex flex-wrap gap-2">
            {FILTERS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setFilter(item.value)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  filter === item.value
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {item.label}
                {item.value !== "all" && (
                  <span className="ml-2">
                    {counts[item.value]}
                  </span>
                )}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-16 text-center text-slate-500">
              Loading recruiters...
            </div>
          ) : filteredRecruiters.length === 0 ? (
            <div className="py-16 text-center">
              <Users
                size={40}
                className="mx-auto mb-3 text-slate-300"
              />
              <p className="font-semibold text-slate-700">
                No recruiters found
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Try changing your search or filter.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead>
                  <tr className="border-b text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-4">Recruiter</th>
                    <th>Company</th>
                    <th>Registered</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredRecruiters.map((recruiter) => (
                    <tr
                      key={recruiter.id}
                      className="border-b last:border-0 hover:bg-slate-50/70"
                    >
                      <td className="py-5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 font-bold text-indigo-600">
                            {recruiter.full_name?.charAt(0)?.toUpperCase() || "R"}
                          </div>

                          <div>
                            <p className="font-semibold text-slate-800">
                              {recruiter.full_name}
                            </p>
                            <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                              <Mail size={13} />
                              {recruiter.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="flex items-center gap-2 text-sm text-slate-600">
                          <Building2 size={16} className="text-slate-400" />
                          {recruiter.company_name || "Not provided"}
                        </div>
                      </td>

                      <td>
                        <div className="flex items-center gap-2 text-sm text-slate-500">
                          <CalendarDays size={15} />
                          {recruiter.created_at
                            ? new Date(recruiter.created_at).toLocaleDateString()
                            : "—"}
                        </div>
                      </td>

                      <td>
                        <StatusBadge status={recruiter.approval_status} />
                      </td>

                      <td>
                        <div className="flex justify-end gap-2">
                          {recruiter.approval_status === "pending" ? (
                            <>
                              <button
                                type="button"
                                disabled={processingId === recruiter.id}
                                onClick={() =>
                                  updateApproval(recruiter.id, "approved")
                                }
                                className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                              >
                                {processingId === recruiter.id
                                  ? "Processing..."
                                  : "Approve"}
                              </button>

                              <button
                                type="button"
                                disabled={processingId === recruiter.id}
                                onClick={() =>
                                  updateApproval(recruiter.id, "rejected")
                                }
                                className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                              >
                                Reject
                              </button>
                            </>
                          ) : (
                            <span className="px-3 py-2 text-xs text-slate-400">
                              No pending action
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
