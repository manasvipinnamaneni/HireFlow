
import { useEffect, useState } from "react";
import {
  Sparkles,
  MapPin,
  BriefcaseBusiness,
  Clock3,
  RefreshCw,
  CheckCircle2,
  XCircle,
  ArrowRight,
  BrainCircuit,
} from "lucide-react";

import api from "../services/api";

export default function JobRecommendations() {
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [resumeAvailable, setResumeAvailable] = useState(false);
  const [totalAnalyzed, setTotalAnalyzed] = useState(0);

  const fetchRecommendations = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/job-recommendations/me");

      setRecommendations(
        response.data.recommendations || []
      );

      setResumeAvailable(
        response.data.resume_available
      );

      setTotalAnalyzed(
        response.data.total_jobs_analyzed || 0
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to load job recommendations."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecommendations();
  }, []);

  const getScoreColor = (score) => {
    if (score >= 85) return "text-emerald-600";
    if (score >= 70) return "text-indigo-600";
    if (score >= 50) return "text-amber-600";
    return "text-slate-500";
  };

  const getScoreBackground = (score) => {
    if (score >= 85) return "bg-emerald-50";
    if (score >= 70) return "bg-indigo-50";
    if (score >= 50) return "bg-amber-50";
    return "bg-slate-100";
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <RefreshCw className="mx-auto mb-3 animate-spin text-indigo-600" size={30} />
          <p className="text-sm text-slate-500">
            Analysing your profile and finding matching jobs...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-indigo-600">
            <Sparkles size={20} />
            <span className="text-xs font-bold uppercase tracking-widest">
              AI Powered
            </span>
          </div>

          <h1 className="text-2xl font-bold text-slate-900">
            Job Recommendations
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Discover opportunities that match your skills,
            projects and experience.
          </p>
        </div>

        <button
          onClick={fetchRecommendations}
          className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Resume notice */}
      {!resumeAvailable && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-800">
            Parsed resume not found
          </p>
          <p className="mt-1 text-sm text-amber-700">
            Recommendations are currently based on your saved profile.
            Upload and parse your resume to include additional resume information.
          </p>
        </div>
      )}

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
              <BrainCircuit size={22} />
            </div>
            <div>
              <p className="text-sm text-slate-500">
                Jobs analysed
              </p>
              <p className="text-2xl font-bold text-slate-900">
                {totalAnalyzed}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
              <Sparkles size={22} />
            </div>
            <div>
              <p className="text-sm text-slate-500">
                Recommended jobs
              </p>
              <p className="text-2xl font-bold text-slate-900">
                {recommendations.length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Recommendations */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            Recommended for you
          </h2>
          <span className="text-xs text-slate-500">
            Ranked by compatibility
          </span>
        </div>

        {recommendations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <BriefcaseBusiness className="mx-auto mb-3 text-slate-400" size={35} />
            <h3 className="font-semibold text-slate-800">
              No recommendations available
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              There are currently no open jobs to recommend.
              Complete your profile to improve future matches.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {recommendations.map((job) => (
              <div
                key={job.job_id}
                className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-indigo-200 hover:shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">

                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold text-slate-900">
                      {job.title}
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      {job.department || "General"}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <MapPin size={14} />
                        {job.location || "Location not specified"}
                      </span>

                      <span className="flex items-center gap-1">
                        <BriefcaseBusiness size={14} />
                        {job.employment_type || "Not specified"}
                      </span>

                      <span className="flex items-center gap-1">
                        <Clock3 size={14} />
                        {job.experience_min}–{job.experience_max ?? "Any"} years
                      </span>
                    </div>
                  </div>

                  <div className={`rounded-xl px-4 py-3 text-center ${getScoreBackground(job.match_score)}`}>
                    <p className={`text-2xl font-extrabold ${getScoreColor(job.match_score)}`}>
                      {Number(job.match_score).toFixed(1)}%
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Match
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="mb-2 flex justify-between text-xs">
                    <span className="font-medium text-slate-600">
                      Compatibility
                    </span>
                    <span className="font-semibold text-slate-800">
                      {job.recommendation}
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{
                        width: `${Math.min(100, Math.max(0, job.match_score))}%`
                      }}
                    />
                  </div>
                </div>

                <p className="mt-4 text-sm leading-6 text-slate-600">
                  {job.ai_summary}
                </p>

                <div className="mt-4 grid gap-4 md:grid-cols-2">

                  <div>
                    <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-700">
                      <CheckCircle2 size={15} />
                      Matching skills
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {job.skills_matched.length ? (
                        job.skills_matched.map((skill, index) => (
                          <span
                            key={`${skill}-${index}`}
                            className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"
                          >
                            {skill}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">
                          No matching skills identified
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-700">
                      <XCircle size={15} />
                      Skills to develop
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {job.missing_skills.length ? (
                        job.missing_skills.map((skill, index) => (
                          <span
                            key={`${skill}-${index}`}
                            className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700"
                          >
                            {skill}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">
                          All listed required skills matched
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-4">
                  <p className="text-xs font-semibold text-slate-500">
                    Experience assessment
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {job.experience_analysis}
                  </p>
                </div>

                <div className="mt-4 flex justify-end">
                  <button
                    onClick={() => {
                      window.location.href = `/jobs`;
                    }}
                    className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Explore Jobs
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
