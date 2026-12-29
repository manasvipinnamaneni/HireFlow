
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  UserRound,
  Mail,
  Phone,
  MapPin,
  BriefcaseBusiness,
  GraduationCap,
  FolderKanban,
  Award,
  Languages,
  ExternalLink,
  FileText,
  RefreshCw,
  CalendarDays,
  Link2,
  Save,
  AlertCircle,
  Download,
  Eye,
  X,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import api from "../services/api";
const STATUSES = [
  "applied",
  "under_review",
  "shortlisted",
  "interview_scheduled",
  "selected",
  "rejected",
  "withdrawn",
];

const pretty = (value) =>
  String(value ?? "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const dateText = (value) =>
  value ? new Date(value).toLocaleString() : "Not provided";
const [reportLoading, setReportLoading] = useState(false);
const [reportMode, setReportMode] = useState(null);
const [reportUrl, setReportUrl] = useState(null);
const [reportError, setReportError] = useState("");
const asText = (value) => {
  if (value == null || value === "") return "Not provided";

  if (typeof value === "string" || typeof value === "number")
    return String(value);

  if (Array.isArray(value))
    return value.map(asText).join(" · ");

  if (typeof value === "object")
    return Object.entries(value)
      .filter(([, v]) => v != null && v !== "")
      .map(([k, v]) => `${pretty(k)}: ${asText(v)}`)
      .join(" | ");

  return String(value);
};

function Section({ title, icon: Icon, children, empty }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-800">
        <Icon size={19} className="text-indigo-600" />
        {title}
      </h2>
      {children || (
        <p className="text-sm text-slate-500">
          {empty || "No information provided."}
        </p>
      )}
    </section>
  );
}

function Entries({ items }) {
  if (!Array.isArray(items) || !items.length)
    return (
      <p className="text-sm text-slate-500">
        No information provided.
      </p>
    );

  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div
          key={index}
          className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700"
        >
          <p className="whitespace-pre-wrap">{asText(item)}</p>
        </div>
      ))}
    </div>
  );
}

export default function ApplicantDetails() {
  const { applicationId } = useParams();

  const [application, setApplication] = useState(null);
  const [candidate, setCandidate] = useState(null);
  const [job, setJob] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [parsed, setParsed] = useState({});
  const [status, setStatus] = useState("");

  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
    const [reportLoading, setReportLoading] = useState(false);
const [reportMode, setReportMode] = useState(null);
const [reportUrl, setReportUrl] = useState(null);
const fetchEvaluationReport = async () => {
  setReportLoading(true);
  setReportError("");

  try {
    const response = await api.get(
      `/candidate-evaluations/applications/${applicationId}/report`,
      { responseType: "blob" }
    );

    const pdfBlob = new Blob([response.data], {
      type: "application/pdf",
    });

    const url = URL.createObjectURL(pdfBlob);

    return url;
  } catch (error) {
    let message = "Unable to generate the evaluation report.";

    if (error.response?.data instanceof Blob) {
      try {
        const errorText = await error.response.data.text();
        const parsed = JSON.parse(errorText);
        message = parsed.detail || message;
      } catch {
        // Keep the default message.
      }
    }

    setReportError(message);
    return null;
  } finally {
    setReportLoading(false);
  }
};

const handleViewReport = async () => {
  const url = await fetchEvaluationReport();

  if (url) {
    setReportUrl(url);
    setReportMode("view");
  }
};

const handleDownloadReport = async () => {
  const url = await fetchEvaluationReport();

  if (!url) return;

  const link = document.createElement("a");
  link.href = url;
  link.download = `HireFlow_Evaluation_Application_${applicationId}.pdf`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
};

const closeReportViewer = () => {
  if (reportUrl) {
    URL.revokeObjectURL(reportUrl);
  }

  setReportUrl(null);
  setReportMode(null);
};
  // AI Evaluation Report states
  const [downloadingReport, setDownloadingReport] = useState(false);
  const [reportError, setReportError] = useState("");

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotice("");
    setReportError("");

    try {
      const appResponse = await api.get(
        `/applications/${applicationId}`
      );

      const app = appResponse.data;

      setApplication(app);
      setStatus(app.application_status || "applied");

      const [
        candidateResult,
        jobResult,
        resumeResult,
      ] = await Promise.allSettled([
        api.get(`/candidates/${app.candidate_id}`),
        api.get(`/jobs/${app.job_id}`),
        api.get(`/resumes/candidate/${app.candidate_id}`),
      ]);

      if (candidateResult.status === "fulfilled") {
        setCandidate(candidateResult.value.data);
      } else {
        setNotice("Candidate profile details could not be loaded.");
      }

      if (jobResult.status === "fulfilled") {
        setJob(jobResult.value.data);
      }

      if (resumeResult.status === "fulfilled") {
        const list = resumeResult.value.data || [];

        setResumes(list);

        const latest = [...list].sort(
          (a, b) =>
            new Date(b.uploaded_at) -
            new Date(a.uploaded_at)
        )[0];

        if (latest) {
          try {
            const parsedResult = await api.get(
              `/resume-parsing/${latest.id}`
            );

            setParsed({
              [latest.id]: parsedResult.data,
            });
          } catch {
            try {
              const parsedResult = await api.post(
                `/resume-parsing/${latest.id}/parse`
              );

              setParsed({
                [latest.id]: parsedResult.data,
              });
            } catch {
              // Parsing is optional.
            }
          }
        }
      }
    } catch (e) {
      setError(
        e.response?.data?.detail ||
          "Unable to load this applicant. Check that the application belongs to one of your jobs."
      );
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const latestResume = useMemo(
    () =>
      [...resumes].sort(
        (a, b) =>
          new Date(b.uploaded_at) -
          new Date(a.uploaded_at)
      )[0],
    [resumes]
  );

  const parsedResume = latestResume
    ? parsed[latestResume.id]
    : null;

  const skills =
    candidate?.skills ||
    parsedResume?.skills ||
    [];

  const links = candidate?.professional_links || {};

  // DOWNLOAD AI CANDIDATE EVALUATION PDF
  const downloadEvaluationReport = async () => {
    if (!application?.id) return;

    setDownloadingReport(true);
    setReportError("");
    setNotice("");

    try {
      const response = await api.get(
        `/candidate-evaluations/applications/${application.id}/report`,
        {
          responseType: "blob",
        }
      );

      const blob = new Blob(
        [response.data],
        { type: "application/pdf" }
      );

      const url = window.URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = url;
      link.download = `HireFlow_Evaluation_Application_${application.id}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 1000);

      setNotice("Evaluation report download started successfully.");
    } catch (e) {
      setReportError(
        e.response?.data?.detail ||
          "Unable to download the evaluation report. Please check the backend evaluation endpoint."
      );
    } finally {
      setDownloadingReport(false);
    }
  };

  const saveStatus = async () => {
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await api.put(
        `/applications/${applicationId}`,
        {
          application_status: status,
        }
      );

      setApplication((current) => ({
        ...current,
        ...response.data,
      }));

      setNotice("Application status updated successfully.");
    } catch (e) {
      setError(
        e.response?.data?.detail ||
          "Could not update application status."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar />

      <main className="min-w-0 flex-1 p-5 md:p-8">
        <div className="mx-auto max-w-6xl">

          <Link
            to="/applications"
            className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-800"
          >
            <ArrowLeft size={16} />
            Back to applications
          </Link>

          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Recruiter workspace · Applicant profile
              </p>

              <h1 className="mt-1 text-3xl font-bold text-slate-900">
                {candidate?.full_name ||
                  (application
                    ? `Candidate #${application.candidate_id}`
                    : "Applicant Details")}
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Review the candidate's professional profile, resume and application.
              </p>
            </div>

            <button
              onClick={loadDetails}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
              {notice}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl bg-white p-8 text-slate-500">
              Loading applicant details…
            </div>
          ) : application && (
            <>
              <div className="mb-6 grid gap-4 md:grid-cols-3">

                <div className="rounded-2xl bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Applied for
                  </p>

                  <p className="mt-2 font-semibold text-slate-900">
                    {job?.title ||
                      application.job_title ||
                      `Job #${application.job_id}`}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {job?.location || "Location not specified"}
                  </p>
                </div>

                <div className="rounded-2xl bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Application date
                  </p>

                  <p className="mt-2 font-semibold text-slate-900">
                    {dateText(application.applied_at)}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    Application #{application.id}
                  </p>
                </div>

                <div className="rounded-2xl bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Application status
                  </p>

                  <div className="mt-2 flex flex-wrap gap-2">
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {pretty(s)}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={saveStatus}
                      disabled={
                        saving ||
                        status === application.application_status
                      }
                      className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Save size={15} />
                      {saving ? "Saving" : "Save"}
                    </button>
                  </div>
                </div>

              </div>

              <div className="grid gap-5 lg:grid-cols-2">

                <Section
                  title="Contact information"
                  icon={UserRound}
                >
                  <div className="space-y-3 text-sm text-slate-700">
                    <p className="flex items-center gap-3">
                      <UserRound size={16} className="text-slate-400" />
                      {candidate?.full_name ||
                        application.candidate_name ||
                        "Name not provided"}
                    </p>

                    <p className="flex items-center gap-3">
                      <Mail size={16} className="text-slate-400" />
                      {candidate?.email ||
                        application.candidate_email ||
                        "Email not provided"}
                    </p>

                    <p className="flex items-center gap-3">
                      <Phone size={16} className="text-slate-400" />
                      {candidate?.phone || "Phone not provided"}
                    </p>

                    <p className="flex items-center gap-3">
                      <MapPin size={16} className="text-slate-400" />
                      {candidate?.location || "Location not provided"}
                    </p>

                    {candidate?.headline && (
                      <p className="border-t border-slate-100 pt-3 font-medium">
                        {candidate.headline}
                      </p>
                    )}
                  </div>
                </Section>

                <Section
                  title="Professional summary"
                  icon={FileText}
                >
                  <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {candidate?.professional_summary ||
                      "The candidate has not added a professional summary."}
                  </p>
                </Section>

                <Section
                  title="Skills"
                  icon={BriefcaseBusiness}
                >
                  {skills.length ? (
                    <div className="flex flex-wrap gap-2">
                      {skills.map((skill, i) => (
                        <span
                          key={`${skill}-${i}`}
                          className="rounded-full bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </Section>

                <Section
                  title="Experience"
                  icon={BriefcaseBusiness}
                >
                  <Entries items={candidate?.experience} />
                </Section>

                <Section
                  title="Education"
                  icon={GraduationCap}
                >
                  <Entries items={candidate?.education} />
                </Section>

                <Section
                  title="Projects"
                  icon={FolderKanban}
                >
                  <Entries items={candidate?.projects} />
                </Section>

                <Section
                  title="Certifications"
                  icon={Award}
                >
                  <Entries items={candidate?.certifications} />
                </Section>

                <Section
                  title="Languages"
                  icon={Languages}
                >
                  {candidate?.languages?.length ? (
                    <div className="flex flex-wrap gap-2">
                      {candidate.languages.map((v, i) => (
                        <span
                          key={i}
                          className="rounded-full bg-slate-100 px-3 py-1.5 text-sm text-slate-700"
                        >
                          {v}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </Section>

                <Section
                  title="Professional links"
                  icon={Link2}
                >
                  <div className="space-y-2 text-sm">
                    {Object.entries(links)
                      .filter(
                        ([, value]) =>
                          typeof value === "string" &&
                          value.trim()
                      )
                      .map(([key, value]) => (
                        <a
                          key={key}
                          href={
                            value.startsWith("http")
                              ? value
                              : `https://${value}`
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2 text-indigo-600 hover:underline"
                        >
                          <ExternalLink size={14} />
                          {pretty(key)}: {value}
                        </a>
                      ))}
                  </div>
                </Section>

                <Section
                  title="Job preferences"
                  icon={BriefcaseBusiness}
                >
                  <Entries
                    items={
                      candidate?.job_preferences
                        ? [candidate.job_preferences]
                        : []
                    }
                  />
                </Section>
                  {/* AI CANDIDATE EVALUATION REPORT */}
<div className="mt-6 rounded-xl border border-indigo-200 bg-white p-5 shadow-sm">

  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

    <div className="flex items-start gap-3">
      <div className="rounded-lg bg-indigo-100 p-3">
        <FileText className="h-6 w-6 text-indigo-600" />
      </div>

      <div>
        <h3 className="font-semibold text-slate-900">
          AI Candidate Evaluation
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Review the candidate's skills, experience, job compatibility
          and hiring recommendation.
        </p>
      </div>
    </div>

    <div className="flex flex-wrap gap-2">

      <button
        type="button"
        onClick={handleViewReport}
        disabled={reportLoading}
        className="inline-flex items-center gap-2 rounded-lg border border-indigo-600 px-4 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Eye size={17} />
        {reportLoading ? "Preparing..." : "View Report"}
      </button>

      <button
        type="button"
        onClick={handleDownloadReport}
        disabled={reportLoading}
        className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Download size={17} />
        {reportLoading ? "Preparing..." : "Download Report"}
      </button>

    </div>
  </div>

  {reportError && (
    <p className="mt-3 text-sm text-red-600">
      {reportError}
    </p>
  )}
</div>

{/* EMBEDDED PDF VIEWER */}
{reportMode === "view" && reportUrl && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-6">

    <div className="flex h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">

      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">

        <div>
          <h3 className="font-semibold text-slate-900">
            Candidate Evaluation Report
          </h3>

          <p className="text-xs text-slate-500">
            Application #{applicationId}
          </p>
        </div>

        <div className="flex items-center gap-2">

          <button
            type="button"
            onClick={handleDownloadReport}
            disabled={reportLoading}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Download size={16} />
            Download
          </button>

          <button
            type="button"
            onClick={closeReportViewer}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close report viewer"
          >
            <X size={21} />
          </button>

        </div>
      </div>

      <iframe
        src={reportUrl}
        title="Candidate Evaluation Report"
        className="min-h-0 w-full flex-1"
      />

    </div>
  </div>
)}
                {/* RESUME SECTION */}
                <Section
                  title="Resume"
                  icon={FileText}
                >
                  {latestResume ? (
                    <div className="space-y-2 text-sm text-slate-700">
                      <p className="font-semibold">
                        {latestResume.file_name}
                      </p>

                      <p className="text-slate-500">
                        Uploaded {dateText(latestResume.uploaded_at)}
                      </p>

                      {parsedResume ? (
                        <>
                          <p className="font-medium text-emerald-700">
                            Resume parsed successfully
                          </p>

                          {parsedResume.total_experience_years != null && (
                            <p>
                              Detected experience:{" "}
                              {parsedResume.total_experience_years} years
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-amber-700">
                          Resume is uploaded; parsed fields are not available yet.
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      No resume uploaded by this candidate.
                    </p>
                  )}
                </Section>

                {/* NEW: AI CANDIDATE EVALUATION REPORT */}
                <Section
                  title="AI Candidate Evaluation"
                  icon={FileText}
                >
                  <div className="space-y-4">

                    <p className="text-sm leading-6 text-slate-600">
                      Generate and download an AI-powered evaluation
                      report for this candidate based on their parsed
                      resume and the job requirements.
                    </p>

                    <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4">
                      <p className="mb-1 font-semibold text-slate-800">
                        Candidate Evaluation Report
                      </p>

                      <p className="text-xs text-slate-500">
                        Application #{application.id}
                      </p>
                    </div>

                    <button
                      onClick={downloadEvaluationReport}
                      disabled={downloadingReport}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {downloadingReport ? (
                        <>
                          <RefreshCw
                            size={18}
                            className="animate-spin"
                          />
                          Generating Report...
                        </>
                      ) : (
                        <>
                          <Download size={18} />
                          Download Evaluation Report
                        </>
                      )}
                    </button>

                    {reportError && (
                      <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        <AlertCircle
                          size={17}
                          className="mt-0.5 shrink-0"
                        />
                        {reportError}
                      </div>
                    )}

                  </div>
                </Section>

                <Section
                  title="Job information"
                  icon={BriefcaseBusiness}
                >
                  <div className="space-y-2 text-sm text-slate-700">
                    <p>
                      <b>Title:</b>{" "}
                      {job?.title ||
                        application.job_title ||
                        "—"}
                    </p>

                    <p>
                      <b>Department:</b>{" "}
                      {job?.department || "—"}
                    </p>

                    <p>
                      <b>Location:</b>{" "}
                      {job?.location || "—"}
                    </p>

                    <p>
                      <b>Employment type:</b>{" "}
                      {pretty(job?.employment_type) || "—"}
                    </p>

                    <p>
                      <b>Experience:</b>{" "}
                      {job?.experience_min ?? "—"} –{" "}
                      {job?.experience_max ?? "—"} years
                    </p>

                    <p>
                      <b>Required skills:</b>{" "}
                      {asText(job?.required_skills)}
                    </p>
                  </div>
                </Section>

                <Section
                  title="Application timeline"
                  icon={CalendarDays}
                >
                  <div className="space-y-2 text-sm text-slate-700">
                    <p>
                      <b>Applied:</b>{" "}
                      {dateText(application.applied_at)}
                    </p>

                    <p>
                      <b>Last updated:</b>{" "}
                      {dateText(application.updated_at)}
                    </p>

                    <p>
                      <b>Current status:</b>{" "}
                      {pretty(application.application_status)}
                    </p>
                  </div>
                </Section>

              </div>

              {notice && (
                <p className="mt-4 text-xs text-slate-500">
                  Status changes are recorded on the application.
                </p>
              )}
            </>
          )}

        </div>
      </main>
    </div>
  );
}
