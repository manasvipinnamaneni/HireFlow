
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileText,
  RefreshCw,
  Search,
  Eye,
  X,
  CheckCircle,
  Clock,
  Users,
  BriefcaseBusiness,
  CalendarDays,
  Trash2,
  RotateCcw,
  Download,
} from "lucide-react";

import api from "../services/api";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";

const STATUSES = [
  "applied",
  "under_review",
  "shortlisted",
  "interview_scheduled",
  "selected",
  "rejected",
  "withdrawn",
];

const STATUS_COLORS = {
  applied: "bg-blue-100 text-blue-700",
  under_review: "bg-yellow-100 text-yellow-700",
  shortlisted: "bg-green-100 text-green-700",
  interview_scheduled: "bg-purple-100 text-purple-700",
  selected: "bg-emerald-100 text-emerald-700",
  rejected: "bg-red-100 text-red-700",
  withdrawn: "bg-slate-200 text-slate-700",
};

const formatStatus = (status) =>
  (status || "applied")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const formatDate = (date, includeTime = false) => {
  if (!date) return "N/A";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "N/A";

  return includeTime
    ? parsed.toLocaleString()
    : parsed.toLocaleDateString();
};

function StatCard({ title, value, icon: Icon, color }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5">
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-500">{title}</p>
        <Icon className={color} size={22} />
      </div>
      <h2 className="text-3xl font-bold mt-3 text-slate-900">
        {value}
      </h2>
    </div>
  );
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex px-3 py-1.5 rounded-full text-xs font-semibold ${
        STATUS_COLORS[status] || "bg-slate-100 text-slate-700"
      }`}
    >
      {formatStatus(status)}
    </span>
  );
}

export default function Applications() {
  const { user, setUser } = useAuth();

  const [role, setRole] = useState(user?.role || null);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedApplication, setSelectedApplication] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
const [reportAvailable, setReportAvailable] = useState(false);
const [checkingReport, setCheckingReport] = useState(false);
const [downloadingReport, setDownloadingReport] = useState(false);
const [reportMessage, setReportMessage] = useState("");
const openApplicationDetails = async (app) => {
  setSelectedApplication(app);
  setReportAvailable(false);
  setReportMessage("");

  if (role !== "recruiter" && role !== "admin") return;

  setCheckingReport(true);

  try {
    await api.get(
      `/candidate-evaluations/applications/${app.id}`
    );

    setReportAvailable(true);
  } catch (err) {
    setReportAvailable(false);

    setReportMessage(
      err.response?.data?.detail ||
      "Evaluation is not available. Please ensure the resume has been parsed."
    );
  } finally {
    setCheckingReport(false);
  }
};

const downloadEvaluationReport = async (applicationId) => {
  setDownloadingReport(true);
  setReportMessage("");

  try {
    const response = await api.get(
      `/candidate-evaluations/applications/${applicationId}/report`,
      { responseType: "blob" }
    );

    const blob = new Blob(
      [response.data],
      { type: "application/pdf" }
    );

    const url = window.URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = `HireFlow_Evaluation_${applicationId}.pdf`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => {
      window.URL.revokeObjectURL(url);
    }, 1000);

  } catch (err) {
    setReportMessage(
      "Unable to download the evaluation report. Please try again."
    );
  } finally {
    setDownloadingReport(false);
  }
};
  const loadApplications = useCallback(async (currentRole) => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      let endpoint;

      if (currentRole === "admin") {
        endpoint = "/applications/admin/all";
      } else if (currentRole === "recruiter") {
        endpoint = "/applications/recruiter/all";
      } else if (currentRole === "candidate") {
        endpoint = "/applications/candidate/me";
      } else {
        throw new Error("Unsupported account role");
      }

      const response = await api.get(endpoint);

      setApplications(
        Array.isArray(response.data) ? response.data : []
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        err.message ||
        "Unable to load applications."
      );
    } finally {
      setLoading(false);
    }
  }, []);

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

        setRole(currentUser.role);
        await loadApplications(currentUser.role);
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.detail ||
            "Unable to identify the logged-in user."
          );
          setLoading(false);
        }
      }
    };

    initialize();

    return () => {
      active = false;
    };
  }, [user, setUser, loadApplications]);

  const refreshApplications = () => {
    if (role) loadApplications(role);
  };

  const filteredApplications = useMemo(() => {
    const term = search.toLowerCase().trim();

    return applications.filter((app) => {
      const matchesSearch = [
        app.candidate_name,
        app.candidate_email,
        app.job_title,
        String(app.id),
        String(app.job_id),
      ].some((value) =>
        String(value || "").toLowerCase().includes(term)
      );

      const matchesStatus =
        statusFilter === "all" ||
        app.application_status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [applications, search, statusFilter]);

  const countStatus = (status) =>
    applications.filter(
      (app) => app.application_status === status
    ).length;

  const updateStatus = async (applicationId, status) => {
    setUpdatingId(applicationId);
    setError("");
    setSuccess("");

    try {
      const response = await api.put(
        `/applications/${applicationId}`,
        { application_status: status }
      );

      setApplications((previous) =>
        previous.map((app) =>
          app.id === applicationId
            ? {
                ...app,
                application_status:
                  response.data.application_status || status,
                updated_at: response.data.updated_at || app.updated_at,
              }
            : app
        )
      );

      setSelectedApplication((previous) =>
        previous?.id === applicationId
          ? {
              ...previous,
              application_status:
                response.data.application_status || status,
              updated_at: response.data.updated_at || previous.updated_at,
            }
          : previous
      );

      setSuccess("Application status updated successfully.");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to update application status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const withdrawApplication = async (applicationId) => {
    const confirmed = window.confirm(
      "Are you sure you want to withdraw this application?"
    );

    if (!confirmed) return;

    setUpdatingId(applicationId);
    setError("");
    setSuccess("");

    try {
      await api.delete(`/applications/${applicationId}`);

      setApplications((previous) =>
        previous.map((app) =>
          app.id === applicationId
            ? { ...app, application_status: "withdrawn" }
            : app
        )
      );

      setSelectedApplication((previous) =>
        previous?.id === applicationId
          ? { ...previous, application_status: "withdrawn" }
          : previous
      );

      setSuccess("Application withdrawn successfully.");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to withdraw application."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const deleteApplication = async (applicationId) => {
    const confirmed = window.confirm(
      `Permanently delete application #${applicationId}? This cannot be undone.`
    );

    if (!confirmed) return;

    setUpdatingId(applicationId);
    setError("");
    setSuccess("");

    try {
      await api.delete(`/applications/admin/${applicationId}`);

      setApplications((previous) =>
        previous.filter((app) => app.id !== applicationId)
      );

      setSelectedApplication(null);
      setSuccess("Application deleted successfully.");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to delete application."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading && !role) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-600">
        Loading applications...
      </div>
    );
  }

  if (!role) {
    return (
      <div className="p-8 text-red-600">
        {error || "Unable to load your account."}
      </div>
    );
  }

  const isAdmin = role === "admin";
  const isRecruiter = role === "recruiter";
  const isCandidate = role === "candidate";

  if (!isAdmin && !isRecruiter && !isCandidate) {
    return <div className="p-8 text-red-600">Unsupported account role.</div>;
  }

  const pageTitle = isAdmin
    ? "Applications Management"
    : isRecruiter
      ? "Applicant Management"
      : "My Applications";

  const pageDescription = isAdmin
    ? "Monitor and manage applications across HireFlow."
    : isRecruiter
      ? "Review and manage applications submitted to your jobs."
      : "Track the progress of your job applications.";

  return (
    <div className="min-h-screen flex bg-slate-100">
      <Sidebar />

      <main className="flex-1 min-w-0 p-5 md:p-8">
        {/* HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
              {pageTitle}
            </h1>
            <p className="text-slate-500 mt-2">
              {pageDescription}
            </p>
          </div>

          <button
            onClick={refreshApplications}
            disabled={loading}
            className="flex items-center gap-2 bg-white border px-4 py-3 rounded-xl hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {/* ALERTS */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-5">
            {error}
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 p-4 rounded-xl mb-5">
            {success}
          </div>
        )}

        {/* STATISTICS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
          <StatCard
            title="Total Applications"
            value={applications.length}
            icon={FileText}
            color="text-indigo-600"
          />

          <StatCard
            title="Under Review"
            value={countStatus("under_review")}
            icon={Clock}
            color="text-yellow-600"
          />

          <StatCard
            title="Shortlisted"
            value={countStatus("shortlisted")}
            icon={Users}
            color="text-green-600"
          />

          <StatCard
            title="Selected"
            value={countStatus("selected")}
            icon={CheckCircle}
            color="text-emerald-600"
          />
        </div>

        {/* ADDITIONAL CANDIDATE STATISTICS */}
        {isCandidate && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
            <StatCard
              title="Interviews Scheduled"
              value={countStatus("interview_scheduled")}
              icon={CalendarDays}
              color="text-purple-600"
            />

            <StatCard
              title="Rejected"
              value={countStatus("rejected")}
              icon={X}
              color="text-red-600"
            />

            <StatCard
              title="Withdrawn"
              value={countStatus("withdrawn")}
              icon={RotateCcw}
              color="text-slate-600"
            />
          </div>
        )}

        {/* SEARCH AND FILTER */}
        <div className="bg-white border rounded-2xl p-5 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search
                size={19}
                className="absolute left-3 top-3.5 text-slate-400"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  isCandidate
                    ? "Search by job title or application ID..."
                    : "Search candidate, email, job title or ID..."
                }
                className="w-full border rounded-xl pl-10 pr-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="md:w-64 border rounded-xl px-4 py-3 bg-white"
            >
              <option value="all">All Statuses</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {formatStatus(status)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* APPLICATION LIST */}
        <div className="bg-white border rounded-2xl overflow-hidden">
          <div className="p-5 border-b flex flex-wrap justify-between gap-2">
            <h2 className="font-bold text-lg">
              {isCandidate ? "My Applications" : "All Applications"}
            </h2>

            <span className="text-sm text-slate-500">
              {filteredApplications.length} records
            </span>
          </div>

          {loading ? (
            <div className="p-12 text-center text-slate-500">
              Loading applications...
            </div>
          ) : filteredApplications.length === 0 ? (
            <div className="p-12 text-center">
              <FileText
                size={42}
                className="mx-auto text-slate-400 mb-4"
              />
              <h3 className="font-semibold text-lg">
                No applications found
              </h3>
              <p className="text-slate-500 mt-2">
                {applications.length === 0
                  ? isCandidate
                    ? "You haven't applied for any jobs yet."
                    : "There are no applications available."
                  : "Try changing your search or status filter."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-4">Application</th>
                    {!isCandidate && <th className="p-4">Candidate</th>}
                    <th className="p-4">Job</th>
                    <th className="p-4">Applied On</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredApplications.map((app) => (
                    <tr key={app.id} className="hover:bg-slate-50">
                      <td className="p-4 font-semibold">
                        #{app.id}
                      </td>

                      {!isCandidate && (
                        <td className="p-4">
                          <p className="font-semibold">
                            {app.candidate_name}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            {app.candidate_email}
                          </p>
                        </td>
                      )}

                      <td className="p-4">
                        <p className="font-medium">
                          {app.job_title || `Job #${app.job_id}`}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Job #{app.job_id}
                        </p>
                      </td>

                      <td className="p-4 text-slate-600">
                        {formatDate(app.applied_at)}
                      </td>

                      <td className="p-4">
                        <StatusBadge status={app.application_status} />
                      </td>

                      <td className="p-4">
                        <button
  onClick={() => openApplicationDetails(app)}
  className="flex items-center gap-2 text-indigo-600 hover:text-indigo-800 font-medium"
>
  <Eye size={17} />
  View
</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* APPLICATION DETAILS MODAL */}
        {selectedApplication && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
              <div className="p-6 border-b flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold">
                    Application Details
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Application #{selectedApplication.id}
                  </p>
                </div>

                <button
                  onClick={() => setSelectedApplication(null)}
                  className="text-slate-500 hover:text-slate-900"
                >
                  <X size={22} />
                </button>
              </div>

              <div className="p-6 space-y-5">
                {!isCandidate && (
                  <>
                    <div>
                      <p className="text-sm text-slate-500">Candidate</p>
                      <p className="font-semibold mt-1">
                        {selectedApplication.candidate_name}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-slate-500">Email</p>
                      <p className="font-semibold mt-1">
                        {selectedApplication.candidate_email}
                      </p>
                    </div>
                  </>
                )}

                <div>
                  <p className="text-sm text-slate-500">Job Title</p>
                  <p className="font-semibold mt-1">
                    {selectedApplication.job_title}
                  </p>
                </div>
                {/* CANDIDATE EVALUATION REPORT */}
{(isRecruiter || isAdmin) && (
  <div className="border border-indigo-100 bg-indigo-50 rounded-xl p-4">
    <div className="flex items-center gap-2 mb-3">
      <FileText className="text-indigo-600" size={20} />

      <h3 className="font-semibold text-slate-800">
        AI Candidate Evaluation
      </h3>
    </div>

    {checkingReport ? (
      <p className="text-sm text-indigo-600">
        Checking evaluation availability...
      </p>
    ) : reportAvailable ? (
      <>
        <p className="text-sm text-green-700 mb-3">
          Candidate evaluation is available.
        </p>

        <button
          onClick={() =>
            downloadEvaluationReport(selectedApplication.id)
          }
          disabled={downloadingReport}
          className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-3 font-semibold disabled:opacity-50"
        >
          <Download size={18} />

          {downloadingReport
            ? "Downloading Report..."
            : "Download Evaluation Report"}
        </button>
      </>
    ) : (
      <p className="text-sm text-slate-600">
        {reportMessage ||
          "Evaluation is not available yet. Parse the candidate's resume first."}
      </p>
    )}
  </div>
)}
                {!isCandidate && (
                  <a
                    href={`/applicants/${selectedApplication.id}`}
                    className="inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Open Applicant Profile
                  </a>
                )}

                <div>
                  <p className="text-sm text-slate-500">Application Date</p>
                  <p className="font-semibold mt-1">
                    {formatDate(selectedApplication.applied_at, true)}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">Last Updated</p>
                  <p className="font-semibold mt-1">
                    {formatDate(selectedApplication.updated_at, true)}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-500 mb-2">
                    Current Status
                  </p>
                  <StatusBadge
                    status={selectedApplication.application_status}
                  />
                </div>

                {/* ADMIN / RECRUITER STATUS MANAGEMENT */}
                {!isCandidate && (
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-2">
                      Update Application Status
                    </label>

                    <select
                      value={selectedApplication.application_status}
                      disabled={updatingId === selectedApplication.id}
                      onChange={(e) =>
                        updateStatus(
                          selectedApplication.id,
                          e.target.value
                        )
                      }
                      className="w-full border rounded-xl p-3 bg-white disabled:opacity-50"
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {formatStatus(status)}
                        </option>
                      ))}
                    </select>

                    {updatingId === selectedApplication.id && (
                      <p className="text-sm text-indigo-600 mt-2">
                        Updating application...
                      </p>
                    )}
                  </div>
                )}

                {/* CANDIDATE WITHDRAWAL */}
                {isCandidate &&
                  selectedApplication.application_status !== "withdrawn" &&
                  selectedApplication.application_status !== "selected" &&
                  selectedApplication.application_status !== "rejected" && (
                    <button
                      onClick={() =>
                        withdrawApplication(selectedApplication.id)
                      }
                      disabled={updatingId === selectedApplication.id}
                      className="w-full border border-red-200 text-red-600 hover:bg-red-50 rounded-xl py-3 font-medium disabled:opacity-50"
                    >
                      Withdraw Application
                    </button>
                  )}

                {/* ADMIN DELETION */}
                {isAdmin && (
                  <button
                    onClick={() =>
                      deleteApplication(selectedApplication.id)
                    }
                    disabled={updatingId === selectedApplication.id}
                    className="w-full flex justify-center items-center gap-2 border border-red-200 text-red-600 hover:bg-red-50 rounded-xl py-3 font-medium disabled:opacity-50"
                  >
                    <Trash2 size={17} />
                    Delete Application Permanently
                  </button>
                )}
              </div>

              <div className="p-6 border-t flex justify-end">
                <button
                  onClick={() => setSelectedApplication(null)}
                  className="bg-slate-900 text-white px-5 py-2.5 rounded-xl hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
