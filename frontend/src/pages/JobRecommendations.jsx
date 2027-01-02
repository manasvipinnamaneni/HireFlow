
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
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import Sidebar from "../components/Sidebar";
import api from "../services/api";

function formatScore(value) {
  const score = Number(value || 0);
  return `${score.toFixed(1)}%`;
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

function RecommendationCard({ job, navigate }) {
  const score = Number(job.match_score || 0);

  const matchedSkills = Array.isArray(job.skills_matched)
    ? job.skills_matched
    : [];

  const missingSkills = Array.isArray(job.missing_skills)
    ? job.missing_skills
    : [];

  const experience = job.experience_analysis || {};

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md">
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
              {job.experience_min ?? 0}–{job.experience_max ?? "Any"} years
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

      {job.ai_summary && (
        <p className="mt-5 text-sm leading-6 text-slate-600">
          {job.ai_summary}
        </p>
      )}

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

      <div className="mt-6 border-t border-slate-200 pt-5">
        <h3 className="mb-2 text-sm font-semibold text-slate-700">
          Experience assessment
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

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={() => navigate("/jobs")}
          className="flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-sky-600"
        >
          Explore Jobs
          <ArrowRight size={17} />
        </button>
      </div>
    </article>
  );
}

export default function JobRecommendations() {
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRecommendations = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/job-recommendations/me");

      setData(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load AI job recommendations."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  const recommendations = Array.isArray(data?.recommendations)
    ? data.recommendations
    : [];

  return (
    <div className="hf-page-shell flex min-h-screen bg-slate-100">
      {/* Render exactly one sidebar */}
      <Sidebar />

      <main className="min-w-0 flex-1 overflow-x-hidden p-5 md:p-8">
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
              Discover opportunities that match your skills, projects and
              experience.
            </p>
          </div>

          <button
            type="button"
            onClick={loadRecommendations}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </header>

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
            <section className="mb-8 grid gap-5 md:grid-cols-2">
              <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="rounded-xl bg-indigo-50 p-4 text-indigo-600">
                  <BrainCircuit size={25} />
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    Jobs analysed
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
                    Recommended jobs
                  </p>
                  <p className="mt-1 text-3xl font-bold text-slate-900">
                    {data.total_recommendations ?? recommendations.length}
                  </p>
                </div>
              </div>
            </section>

            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-slate-900">
                Recommended for you
              </h2>

              <span className="text-sm text-slate-500">
                Ranked by compatibility
              </span>
            </div>

            {recommendations.length === 0 ? (
              <div className="rounded-2xl bg-white p-12 text-center shadow-sm">
                <BriefcaseBusiness
                  size={42}
                  className="mx-auto mb-4 text-slate-300"
                />

                <h3 className="text-lg font-bold text-slate-800">
                  No recommendations available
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
                    navigate={navigate}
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
