
import { useEffect, useMemo, useState } from "react";
import {
  MapPin,
  BriefcaseBusiness,
  GraduationCap,
  Send,
  RefreshCw,
  Search,
  Clock,
  CheckCircle,
  XCircle,
  FileText,
  Building2,
  Eye,
  X,
} from "lucide-react";

import ManagementPage from "../components/ManagementPage";
import api from "../services/api";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";

const JOB_FILTERS = [
  { label: "All Jobs", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "Open", value: "open" },
  { label: "Draft", value: "draft" },
  { label: "Closed", value: "closed" },
  { label: "Rejected", value: "rejected" },
];

function JobStatusBadge({ status }) {
  const styles = {
    pending: "bg-amber-50 text-amber-700",
    open: "bg-emerald-50 text-emerald-700",
    draft: "bg-slate-100 text-slate-700",
    closed: "bg-orange-50 text-orange-700",
    rejected: "bg-red-50 text-red-700",
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {status || "unknown"}
    </span>
  );
}

function AdminSummaryCard({ label, value, icon: Icon, color }) {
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

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString();
}

function JobDetailsModal({ job, onClose }) {
  if (!job) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="sticky top-0 flex items-center justify-between border-b bg-white p-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Job Details
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Job ID: {job.id}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-6 p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-2xl font-bold text-slate-900">
                {job.title}
              </h3>
              <JobStatusBadge status={job.status} />
            </div>

            <p className="mt-2 text-indigo-600">
              {job.department || "General"}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Recruiter ID</p>
              <p className="mt-1 font-semibold">{job.recruiter_id}</p>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Location</p>
              <p className="mt-1 font-semibold">
                {job.location || "Not specified"}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Employment Type</p>
              <p className="mt-1 font-semibold">
                {job.employment_type || "Not specified"}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Experience</p>
              <p className="mt-1 font-semibold">
                {job.experience_min ?? 0} - {job.experience_max ?? "Not specified"} years
              </p>
            </div>
          </div>

          <div>
            <h4 className="mb-2 font-bold text-slate-800">
              Job Description
            </h4>
            <p className="whitespace-pre-line text-sm leading-7 text-slate-600">
              {job.description || "No description provided."}
            </p>
          </div>

          <div>
            <h4 className="mb-3 font-bold text-slate-800">
              Required Skills
            </h4>

            <div className="flex flex-wrap gap-2">
              {Array.isArray(job.required_skills) &&
              job.required_skills.length > 0 ? (
                job.required_skills.map((skill, index) => (
                  <span
                    key={index}
                    className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700"
                  >
                    {skill}
                  </span>
                ))
              ) : (
                <p className="text-sm text-slate-400">
                  No skills specified.
                </p>
              )}
            </div>
          </div>

          <div className="border-t pt-4 text-xs text-slate-500">
            <p>Created: {formatDate(job.created_at)}</p>
            <p className="mt-1">Last updated: {formatDate(job.updated_at)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function AdminJobs() {
  const [jobs, setJobs] = useState([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedJob, setSelectedJob] = useState(null);

  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadJobs = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/jobs");

      setJobs(
        Array.isArray(response.data)
          ? response.data
          : response.data.items || response.data.results || []
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load jobs."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  const counts = useMemo(() => ({
    total: jobs.length,
    pending: jobs.filter((job) => job.status === "pending").length,
    open: jobs.filter((job) => job.status === "open").length,
    rejected: jobs.filter((job) => job.status === "rejected").length,
  }), [jobs]);

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase();

    return jobs.filter((job) => {
      const matchesStatus =
        filter === "all" || job.status === filter;

      const matchesSearch =
        !query ||
        job.title?.toLowerCase().includes(query) ||
        job.location?.toLowerCase().includes(query) ||
        job.department?.toLowerCase().includes(query) ||
        String(job.recruiter_id).includes(query);

      return matchesStatus && matchesSearch;
    });
  }, [jobs, filter, search]);

  const updateJobStatus = async (jobId, status) => {
    const action = status === "open" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this job?`
    );

    if (!confirmed) return;

    try {
      setProcessingId(jobId);
      setError("");
      setMessage("");

      const response = await api.patch(
        `/admin/jobs/${jobId}/approval`,
        { status }
      );

      setJobs((previous) =>
        previous.map((job) =>
          job.id === jobId
            ? { ...job, ...response.data, status }
            : job
        )
      );

      setSelectedJob((previous) =>
        previous?.id === jobId
          ? { ...previous, ...response.data, status }
          : previous
      );

      setMessage(
        `Job ${action}d successfully.`
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          `Unable to ${action} job.`
      );
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <>
      <div className="flex min-h-screen bg-slate-100">
        <Sidebar />

        <main className="min-w-0 flex-1 overflow-x-hidden p-5 md:p-8">
          <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
                Job Management
              </h1>
              <p className="mt-2 text-slate-500">
                Review job postings and manage recruiter submissions.
              </p>
            </div>

            <button
              type="button"
              onClick={loadJobs}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                className={loading ? "animate-spin" : ""}
              />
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
            <AdminSummaryCard
              label="Total Jobs"
              value={counts.total}
              icon={BriefcaseBusiness}
              color="bg-indigo-50 text-indigo-600"
            />

            <AdminSummaryCard
              label="Pending Approval"
              value={counts.pending}
              icon={Clock}
              color="bg-amber-50 text-amber-600"
            />

            <AdminSummaryCard
              label="Open Jobs"
              value={counts.open}
              icon={CheckCircle}
              color="bg-emerald-50 text-emerald-600"
            />

            <AdminSummaryCard
              label="Rejected Jobs"
              value={counts.rejected}
              icon={XCircle}
              color="bg-red-50 text-red-600"
            />
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-sm md:p-6">
            <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  All Job Postings
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {filteredJobs.length} job(s) displayed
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
                  placeholder="Search title, location or recruiter ID..."
                  className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            <div className="mb-6 flex flex-wrap gap-2">
              {JOB_FILTERS.map((item) => (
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
                      {counts[item.value] ?? jobs.filter(
                        (job) => job.status === item.value
                      ).length}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="py-16 text-center text-slate-500">
                Loading jobs...
              </div>
            ) : filteredJobs.length === 0 ? (
              <div className="py-16 text-center">
                <BriefcaseBusiness
                  size={40}
                  className="mx-auto mb-3 text-slate-300"
                />
                <p className="font-semibold text-slate-700">
                  No jobs found
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  Try changing your search or filter.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left">
                  <thead>
                    <tr className="border-b text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-4">Job</th>
                      <th>Recruiter ID</th>
                      <th>Location</th>
                      <th>Employment</th>
                      <th>Status</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredJobs.map((job) => (
                      <tr
                        key={job.id}
                        className="border-b last:border-0 hover:bg-slate-50/70"
                      >
                        <td className="py-5">
                          <p className="font-semibold text-slate-800">
                            {job.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {job.department || "General"} · ID {job.id}
                          </p>
                        </td>

                        <td>
                          <div className="flex items-center gap-2 text-sm text-slate-600">
                            <Building2 size={15} />
                            {job.recruiter_id}
                          </div>
                        </td>

                        <td className="text-sm text-slate-600">
                          {job.location || "Not specified"}
                        </td>

                        <td className="text-sm text-slate-600">
                          {job.employment_type || "Not specified"}
                        </td>

                        <td>
                          <JobStatusBadge status={job.status} />
                        </td>

                        <td>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedJob(job)}
                              title="View job details"
                              className="rounded-lg bg-indigo-50 p-2 text-indigo-700 hover:bg-indigo-100"
                            >
                              <Eye size={17} />
                            </button>

                            {job.status === "pending" && (
                              <>
                                <button
                                  type="button"
                                  disabled={processingId === job.id}
                                  onClick={() =>
                                    updateJobStatus(job.id, "open")
                                  }
                                  className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                >
                                  {processingId === job.id
                                    ? "Processing..."
                                    : "Approve"}
                                </button>

                                <button
                                  type="button"
                                  disabled={processingId === job.id}
                                  onClick={() =>
                                    updateJobStatus(job.id, "rejected")
                                  }
                                  className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              </>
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

      {selectedJob && (
        <JobDetailsModal
          job={selectedJob}
          onClose={() => setSelectedJob(null)}
        />
      )}
    </>
  );
}

export default function Jobs() {
  const { user, setUser } = useAuth();

  const [role, setRole] = useState(
    user?.role?.toLowerCase() || null
  );
  const [recruiterId, setRecruiterId] = useState(null);

  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);

  const [loading, setLoading] = useState(true);
  const [applyingId, setApplyingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    const initialize = async () => {
      try {
        let currentUser = user;

        if (!currentUser) {
          const response = await api.get("/auth/me");
          currentUser = response.data;
          setUser(currentUser);
        }

        if (!active) return;

        const currentRole = currentUser.role?.toLowerCase();
        setRole(currentRole);

        if (currentRole === "recruiter") {
          const response = await api.get("/recruiters/me");

          if (active) {
            setRecruiterId(response.data.id);
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.detail ||
              "Unable to identify your account."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    initialize();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (role !== "candidate") return;

    let active = true;

    const loadCandidateJobs = async () => {
      setLoading(true);
      setError("");

      try {
        const [jobsResponse, applicationsResponse] =
          await Promise.all([
            api.get("/jobs/"),
            api.get("/applications/"),
          ]);

        if (!active) return;

        const jobData = jobsResponse.data;
        const applicationData = applicationsResponse.data;

        setJobs(
          Array.isArray(jobData)
            ? jobData
            : jobData.items || jobData.results || []
        );

        setApplications(
          Array.isArray(applicationData)
            ? applicationData
            : applicationData.items || applicationData.results || []
        );
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.detail ||
              "Unable to load jobs. Please try again."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadCandidateJobs();

    return () => {
      active = false;
    };
  }, [role]);

  const handleApply = async (jobId) => {
    setApplyingId(jobId);
    setError("");
    setSuccess("");

    try {
      await api.post("/applications/", {
        job_id: jobId,
      });

      setSuccess("Application submitted successfully!");

      const response = await api.get("/applications/");
      const data = response.data;

      setApplications(
        Array.isArray(data)
          ? data
          : data.items || data.results || []
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to submit your application."
      );
    } finally {
      setApplyingId(null);
    }
  };

  if (!role || loading && role !== "candidate") {
    return (
      <div className="p-8 text-slate-600">
        Loading Jobs...
      </div>
    );
  }

  // Recruiter: existing job management remains unchanged.
  if (role === "recruiter") {
    if (!recruiterId) {
      return (
        <div className="p-8 text-red-600">
          {error || "Unable to load recruiter profile."}
        </div>
      );
    }

    const config = {
      title: "Jobs",
      singular: "Job",
      endpoint: "/jobs/",
      recruiterId,

      columns: [
        { name: "id", label: "ID" },
        { name: "title", label: "Job Title" },
        { name: "department", label: "Department" },
        { name: "location", label: "Location" },
        { name: "employment_type", label: "Employment Type" },
        { name: "status", label: "Status" },
      ],

      fields: [
        { name: "title", label: "Job Title", type: "text" },
        {
          name: "department",
          label: "Department",
          type: "text",
          required: false,
        },
        {
          name: "location",
          label: "Location",
          type: "text",
          required: false,
        },
        {
          name: "employment_type",
          label: "Employment Type",
          type: "text",
          required: false,
        },
        {
          name: "description",
          label: "Job Description",
          type: "textarea",
        },
        {
          name: "required_skills",
          label: "Required Skills (comma separated)",
          type: "skills",
          required: false,
        },
        {
          name: "experience_min",
          label: "Minimum Experience (years)",
          type: "number",
          required: false,
        },
        {
          name: "experience_max",
          label: "Maximum Experience (years)",
          type: "number",
          required: false,
        },
        {
          name: "status",
          label: "Job Status",
          type: "select",
          defaultValue: "open",
          options: [
            { value: "draft", label: "Draft" },
            { value: "open", label: "Open" },
            { value: "closed", label: "Closed" },
          ],
        },
      ],
    };

    return <ManagementPage config={config} />;
  }

  // Admin: dedicated job approval and review interface.
  if (role === "admin") {
    return <AdminJobs />;
  }

  // Candidate: browse and apply for open jobs.
  if (role === "candidate") {
    const appliedJobIds = new Set(
      applications.map((application) => application.job_id)
    );

    return (
      <div className="flex min-h-screen bg-slate-100">
        <Sidebar />

        <main className="min-w-0 flex-1 p-6 md:p-8">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                Explore Jobs
              </h1>
              <p className="mt-2 text-slate-500">
                Discover opportunities and apply for jobs.
              </p>
            </div>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex items-center gap-2 rounded-xl border bg-white px-4 py-3"
            >
              <RefreshCw size={18} />
              Refresh
            </button>
          </div>

          {error && (
            <div className="mb-5 rounded-xl bg-red-50 p-4 text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 rounded-xl bg-green-50 p-4 text-green-700">
              {success}
            </div>
          )}

          {loading ? (
            <p className="text-slate-500">Loading available jobs...</p>
          ) : jobs.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 text-center">
              <BriefcaseBusiness
                size={40}
                className="mx-auto mb-4 text-slate-400"
              />
              <h2 className="text-xl font-semibold">
                No jobs available
              </h2>
              <p className="mt-2 text-slate-500">
                Please check again later for new opportunities.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              {jobs.map((job) => {
                const alreadyApplied = appliedJobIds.has(job.id);

                return (
                  <div
                    key={job.id}
                    className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-xl font-bold text-slate-900">
                          {job.title}
                        </h2>
                        <p className="mt-1 font-medium text-indigo-600">
                          {job.department || "General"}
                        </p>
                      </div>

                      <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                        {job.status}
                      </span>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-3 text-sm text-slate-600 sm:grid-cols-2">
                      <div className="flex items-center gap-2">
                        <MapPin size={17} />
                        {job.location || "Not specified"}
                      </div>

                      <div className="flex items-center gap-2">
                        <BriefcaseBusiness size={17} />
                        {job.employment_type || "Not specified"}
                      </div>

                      <div className="flex items-center gap-2">
                        <GraduationCap size={17} />
                        {job.experience_min ?? 0} - {job.experience_max ?? "Not specified"} years
                      </div>
                    </div>

                    <div className="mt-5">
                      <h3 className="mb-2 font-semibold text-slate-800">
                        Job Description
                      </h3>
                      <p className="whitespace-pre-line text-sm text-slate-600">
                        {job.description || "No description provided."}
                      </p>
                    </div>

                    {job.required_skills?.length > 0 && (
                      <div className="mt-5">
                        <h3 className="mb-2 font-semibold text-slate-800">
                          Required Skills
                        </h3>

                        <div className="flex flex-wrap gap-2">
                          {job.required_skills.map((skill, index) => (
                            <span
                              key={index}
                              className="rounded-lg bg-indigo-50 px-3 py-1 text-xs text-indigo-700"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-6 border-t pt-5">
                      <button
                        type="button"
                        onClick={() => handleApply(job.id)}
                        disabled={alreadyApplied || applyingId === job.id}
                        className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 font-semibold ${
                          alreadyApplied
                            ? "cursor-not-allowed bg-green-100 text-green-700"
                            : "bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                        }`}
                      >
                        <Send size={17} />
                        {alreadyApplied
                          ? "Already Applied"
                          : applyingId === job.id
                            ? "Applying..."
                            : "Apply Now"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="p-8 text-red-600">
      Unsupported account role.
    </div>
  );
}
