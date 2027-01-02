
import { useCallback, useEffect, useState } from "react";

import {
  BrainCircuit,
  Sparkles,
  RefreshCw,
  MapPin,
  BriefcaseBusiness,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  AlertCircle,
  Send,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import Sidebar from "../components/Sidebar";
import api from "../services/api";

// --------------------------------------------------
// Helper functions
// --------------------------------------------------

function formatScore(value) {
  return `${Number(value || 0).toFixed(1)}%`;
}

function getMatchLabel(score) {
  if (score >= 80) return "Excellent Match";
  if (score >= 65) return "Good Match";
  if (score >= 45) return "Moderate Match";
  return "Developing Match";
}

function getMatchColor(score) {
  if (score >= 80) return "bg-emerald-500";
  if (score >= 65) return "bg-indigo-500";
  if (score >= 45) return "bg-amber-500";
  return "bg-orange-500";
}

function SkillBadge({ skill, matched }) {
  return (
    <span
      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
        matched
          ? "bg-emerald-50 text-emerald-700"
          : "bg-amber-50 text-amber-700"
      }`}
    >
      {skill}
    </span>
  );
}

// --------------------------------------------------
// Recommendation Card
// --------------------------------------------------

function RecommendationCard({
  job,
  applyingId,
  appliedIds,
  onApply,
}) {
  const score = Number(job.match_score || 0);
  const jobId = Number(job.job_id ?? job.id);

  const matchedSkills = Array.isArray(job.skills_matched)
    ? job.skills_matched
    : [];

  const missingSkills = Array.isArray(job.missing_skills)
    ? job.missing_skills
    : [];

  const experience = job.experience_analysis || {};

  const isApplying = applyingId === jobId;
  const isApplied = appliedIds.includes(jobId);

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md">

      {/* Job Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {job.title || "Untitled Job"}
          </h2>

          <p className="mt-1 font-medium text-indigo-600">
            {job.department || "General"}
          </p>

          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3 text-sm text-slate-500">
            <span className="flex items-center gap-2">
              <MapPin size={16} />
              {job.location || "Location not specified"}
            </span>

            <span className="flex items-center gap-2">
              <BriefcaseBusiness size={16} />
              {job.employment_type || "Not specified"}
            </span>

            <span className="flex items-center gap-2">
              <Clock size={16} />
              {job.experience_min ?? 0}–
              {job.experience_max ?? "Any"} years
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-indigo-50 px-5 py-3 text-center">
          <p className="text-3xl font-extrabold text-indigo-600">
            {formatScore(score)}
          </p>

          <p className="text-xs font-semibold uppercase text-indigo-500">
            Match
          </p>
        </div>
      </div>

      {/* Match Score */}
      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between gap-3 text-sm">
          <span className="font-semibold text-slate-700">
            Compatibility
          </span>

          <span className="font-semibold text-slate-700">
            {getMatchLabel(score)}
          </span>
        </div>

        <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full ${getMatchColor(score)}`}
            style={{
              width: `${Math.min(100, Math.max(0, score))}%`,
            }}
          />
        </div>
      </div>

      {/* AI Summary */}
      {job.ai_summary && (
        <p className="mt-5 text-sm leading-6 text-slate-600">
          {job.ai_summary}
        </p>
      )}

      {/* Skills */}
      <div className="mt-6 grid gap-6 md:grid-cols-2">

        <section>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-emerald-700">
            <CheckCircle2 size={17} />
            MATCHING SKILLS
          </h3>

          <div className="flex flex-wrap gap-2">
            {matchedSkills.length > 0 ? (
              matchedSkills.map((skill, index) => (
                <SkillBadge
                  key={`${skill}-${index}`}
                  skill={skill}
                  matched
                />
              ))
            ) : (
              <p className="text-sm text-slate-400">
                No matching skills identified.
              </p>
            )}
          </div>
        </section>

        <section>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-700">
            <XCircle size={17} />
            SKILLS TO DEVELOP
          </h3>

          <div className="flex flex-wrap gap-2">
            {missingSkills.length > 0 ? (
              missingSkills.map((skill, index) => (
                <SkillBadge
                  key={`${skill}-${index}`}
                  skill={skill}
                  matched={false}
                />
              ))
            ) : (
              <p className="text-sm text-emerald-600">
                All identified required skills matched.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Experience Assessment */}
      <div className="mt-6 border-t border-slate-200 pt-5">
        <h3 className="mb-2 text-sm font-semibold text-slate-700">
          Experience Assessment
        </h3>

        <p className="text-sm leading-6 text-slate-500">
          {experience.message ||
            `Candidate experience: ${
              experience.candidate_experience ?? "Not specified"
            } years. Required experience: ${
              job.experience_min ?? 0
            } to ${job.experience_max ?? "Any"} years.`}
        </p>
      </div>

      {/* Apply Job Button */}
      <div className="mt-6 flex justify-end border-t border-slate-200 pt-5">
        <button
          type="button"
          onClick={() => onApply(jobId)}
          disabled={isApplying || isApplied || !Number.isFinite(jobId)}
          className={`flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold transition ${
            isApplied
              ? "cursor-not-allowed bg-emerald-100 text-emerald-700"
              : "bg-sky-500 text-white hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-60"
          }`}
        >
          {isApplying ? (
            <>
              <RefreshCw size={17} className="animate-spin" />
              Applying...
            </>
          ) : isApplied ? (
            <>
              <CheckCircle2 size={17} />
              Applied
            </>
          ) : (
            <>
              <Send size={17} />
              Apply Job
            </>
          )}
        </button>
      </div>
    </article>
  );
}

// --------------------------------------------------
// Main Page
// --------------------------------------------------

export default function JobRecommendations() {
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  const [applyingId, setApplyingId] = useState(null);

  const [appliedIds, setAppliedIds] = useState([]);

  const [applyMessage, setApplyMessage] = useState("");
  const [applyError, setApplyError] = useState("");

  // --------------------------------------------------
  // Load recommendations and existing applications
  // --------------------------------------------------

  const loadPageData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [recommendationsResponse, applicationsResponse] =
        await Promise.all([
          api.get("/job-recommendations/me"),
          api.get("/applications/candidate/me"),
        ]);

      setData(recommendationsResponse.data);

      const applicationsData = applicationsResponse.data;

      const applications = Array.isArray(applicationsData)
        ? applicationsData
        : Array.isArray(applicationsData?.applications)
          ? applicationsData.applications
          : [];

      const existingJobIds = applications
        .filter(
          (application) =>
            String(application.status || "").toLowerCase() !== "withdrawn"
        )
        .map((application) =>
          Number(
            application.job_id ??
            application.job?.id ??
            application.job?.job_id
          )
        )
        .filter((id) => Number.isFinite(id));

      setAppliedIds([...new Set(existingJobIds)]);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load job recommendations or application history."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPageData();
  }, [loadPageData]);

  // --------------------------------------------------
  // Apply for a job
  // --------------------------------------------------

  const handleApply = async (jobId) => {
    if (
      !Number.isFinite(jobId) ||
      applyingId !== null ||
      appliedIds.includes(jobId)
    ) {
      return;
    }

    try {
      setApplyingId(jobId);
      setApplyError("");
      setApplyMessage("");

      await api.post("/applications/", {
        job_id: jobId,
      });

      // Immediately update the button
      setAppliedIds((previous) =>
        previous.includes(jobId)
          ? previous
          : [...previous, jobId]
      );

      setApplyMessage(
        "Your job application was submitted successfully."
      );
    } catch (err) {
      setApplyError(
        err.response?.data?.detail ||
          "Unable to submit your application. Please try again."
      );
    } finally {
      setApplyingId(null);
    }
  };

  const recommendations = Array.isArray(data?.recommendations)
    ? data.recommendations
    : [];

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <div className="hf-page-shell flex min-h-screen bg-slate-100">

      <Sidebar />

      <main className="min-w-0 flex-1 overflow-x-hidden p-5 md:p-8">

        {/* Header */}
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-sky-500">
              <Sparkles size={17} />
              AI Powered
            </div>

            <h1 className="text-3xl font-bold text-slate-900">
              Job Recommendations
            </h1>

            <p className="mt-2 text-slate-500">
              Discover opportunities that match your skills, projects and experience.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">

            {/* Single Explore Jobs button */}
            <button
              type="button"
              onClick={() => navigate("/jobs")}
              className="flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-sky-600"
            >
              Explore Jobs
              <ArrowRight size={17} />
            </button>

            <button
              type="button"
              onClick={loadPageData}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>

          </div>
        </header>

        {/* Application success */}
        {applyMessage && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <CheckCircle2 size={19} />
            {applyMessage}
          </div>
        )}

        {/* Application error */}
        {applyError && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} />
            {applyError}
          </div>
        )}

        {/* Loading/error states */}
        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={20} />
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl bg-white p-12 text-center shadow-sm">
            <RefreshCw
              size={30}
              className="mx-auto mb-4 animate-spin text-indigo-500"
            />

            <p className="font-medium text-slate-600">
              Analysing your profile and available jobs...
            </p>
          </div>
        ) : data ? (
          <>

            {/* Statistics */}
            <section className="mb-8 grid gap-5 md:grid-cols-2">

              <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="rounded-xl bg-indigo-50 p-4 text-indigo-600">
                  <BrainCircuit size={25} />
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    Jobs Analysed
                  </p>

                  <p className="mt-1 text-3xl font-bold text-slate-900">
                    {data.total_jobs_analyzed ?? recommendations.length}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="rounded-xl bg-emerald-50 p-4 text-emerald-600">
                  <Sparkles size={25} />
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    Recommended Jobs
                  </p>

                  <p className="mt-1 text-3xl font-bold text-slate-900">
                    {data.total_recommendations ?? recommendations.length}
                  </p>
                </div>
              </div>

            </section>

            {/* Recommendation heading */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-slate-900">
                Recommended for You
              </h2>

              <span className="text-sm text-slate-500">
                Ranked by compatibility
              </span>
            </div>

            {/* Recommendation list */}
            {recommendations.length === 0 ? (
              <div className="rounded-2xl bg-white p-12 text-center shadow-sm">
                <BriefcaseBusiness
                  size={42}
                  className="mx-auto mb-4 text-slate-300"
                />

                <h3 className="text-lg font-bold text-slate-800">
                  No Recommendations Available
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Update your profile and resume to improve your job matches.
                </p>

                <button
                  type="button"
                  onClick={() => navigate("/profile")}
                  className="mt-5 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Update My Profile
                </button>
              </div>
            ) : (
              <div className="space-y-5">

                {recommendations.map((job, index) => (
                  <RecommendationCard
                    key={job.job_id ?? job.id ?? index}
                    job={job}
                    applyingId={applyingId}
                    appliedIds={appliedIds}
                    onApply={handleApply}
                  />
                ))}

              </div>
            )}

          </>
        ) : null}

      </main>
    </div>
  );
}
