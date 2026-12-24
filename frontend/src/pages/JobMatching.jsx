
import { useEffect, useState } from "react";
import {
  Target,
  RefreshCw,
  Trophy,
  Users,
  AlertCircle,
  Play,
  Eye,
} from "lucide-react";

import api from "../services/api";
import Sidebar from "../components/Sidebar";

export default function JobMatching() {
  const [jobs, setJobs] = useState([]);
  const [jobId, setJobId] = useState("");
  const [rankings, setRankings] = useState([]);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [loading, setLoading] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadJobs();
  }, []);

  const loadJobs = async () => {
    try {
      const response = await api.get("/jobs/");
      const data = Array.isArray(response.data)
        ? response.data
        : response.data.items || response.data.results || [];

      setJobs(data.filter((job) => job.status === "open"));
    } catch (err) {
      setError("Failed to load jobs.");
    }
  };

  const loadRankings = async () => {
    if (!jobId) {
      setError("Please select a job.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");
    setSelectedCandidate(null);

    try {
      const response = await api.get(
        `/job-matching/jobs/${jobId}/rankings`
      );

      const data = Array.isArray(response.data)
        ? response.data
        : response.data.rankings ||
          response.data.items ||
          response.data.results ||
          [];

      setRankings(data);
      if (!data.length) {
        setMessage("No rankings found. Run AI matching first.");
      }
    } catch (err) {
      setError(
        err.response?.data?.detail || "Failed to load rankings."
      );
    } finally {
      setLoading(false);
    }
  };

  const runMatching = async () => {
    if (!jobId) {
      setError("Please select a job.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");
    setSelectedCandidate(null);

    try {
      const response = await api.post(
        `/job-matching/jobs/${jobId}/run`
      );

      setMessage(
        response.data.message || "AI matching completed successfully."
      );

      await loadRankings();
    } catch (err) {
      setError(
        err.response?.data?.detail || "AI matching failed."
      );
    } finally {
      setLoading(false);
    }
  };

  const viewDetails = async (applicationId) => {
    setDetailsLoading(true);
    setError("");
    setSelectedCandidate(null);

    try {
      const response = await api.get(
        `/job-matching/applications/${applicationId}`
      );

      setSelectedCandidate(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Failed to load matching details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const getScore = (candidate) =>
    candidate.match_score ??
    candidate.compatibility_score ??
    candidate.overall_score ??
    candidate.score ??
    null;

  const getCandidateName = (candidate) =>
    candidate.candidate_name ||
    candidate.full_name ||
    candidate.name ||
    `Candidate #${candidate.candidate_id ?? "N/A"}`;

  const getApplicationId = (candidate) =>
    candidate.application_id ?? candidate.id;

  const getScoreColor = (score) => {
    if (score >= 80) return "text-emerald-600";
    if (score >= 60) return "text-amber-600";
    return "text-red-600";
  };

  const formatValue = (value) => {
    if (value === null || value === undefined) return "N/A";
    if (typeof value === "object") return JSON.stringify(value, null, 2);
    return String(value);
  };

  const hiddenKeys = [
    "id",
    "created_at",
    "updated_at",
    "application_id",
  ];

  return (
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar />

      <main className="flex-1 p-8">
        <div className="flex justify-between items-center flex-wrap gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              AI Job Matching
            </h1>
            <p className="text-slate-500 mt-2">
              Automatically match and rank candidates against job requirements.
            </p>
          </div>
          <Target size={40} className="text-indigo-600" />
        </div>

        <section className="bg-white p-6 rounded-2xl shadow-sm mb-8">
          <h2 className="text-lg font-semibold mb-4">
            Select Job
          </h2>

          <div className="flex flex-wrap gap-3">
            <select
              value={jobId}
              onChange={(e) => {
                setJobId(e.target.value);
                setRankings([]);
                setSelectedCandidate(null);
                setMessage("");
                setError("");
              }}
              className="flex-1 min-w-60 border border-slate-300 rounded-xl px-4 py-3"
            >
              <option value="">Choose an open job</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title} — Job #{job.id}
                </option>
              ))}
            </select>

            <button
              onClick={runMatching}
              disabled={loading || !jobId}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-xl flex items-center gap-2 disabled:opacity-50"
            >
              <Play size={18} />
              Run AI Matching
            </button>

            <button
              onClick={loadRankings}
              disabled={loading || !jobId}
              className="bg-slate-800 hover:bg-slate-900 text-white px-5 py-3 rounded-xl flex items-center gap-2 disabled:opacity-50"
            >
              <RefreshCw size={18} />
              Refresh Rankings
            </button>
          </div>
        </section>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-6 flex gap-2">
            <AlertCircle size={20} />
            {error}
          </div>
        )}

        {message && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 p-4 rounded-xl mb-6">
            {message}
          </div>
        )}

        <section className="bg-white rounded-2xl shadow-sm p-6 mb-8">
          <div className="flex justify-between items-center mb-5">
            <h2 className="text-xl font-bold text-slate-800">
              Candidate Rankings
            </h2>
            <Users className="text-indigo-600" />
          </div>

          {loading ? (
            <p className="text-slate-500">Processing...</p>
          ) : rankings.length === 0 ? (
            <p className="text-slate-500 text-center py-10">
              Select a job and run AI matching to see candidate rankings.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b text-slate-500 text-sm">
                    <th className="p-3">Rank</th>
                    <th className="p-3">Candidate</th>
                    <th className="p-3">Application ID</th>
                    <th className="p-3">Match Score</th>
                    <th className="p-3">Details</th>
                  </tr>
                </thead>

                <tbody>
                  {rankings.map((candidate, index) => {
                    const score = getScore(candidate);

                    return (
                      <tr
                        key={getApplicationId(candidate) ?? index}
                        className="border-b hover:bg-slate-50"
                      >
                        <td className="p-3 font-semibold">
                          {index === 0 ? (
                            <Trophy className="text-amber-500" />
                          ) : (
                            `#${index + 1}`
                          )}
                        </td>

                        <td className="p-3 font-medium">
                          {getCandidateName(candidate)}
                        </td>

                        <td className="p-3">
                          {getApplicationId(candidate) ?? "N/A"}
                        </td>

                        <td className={`p-3 font-bold ${getScoreColor(Number(score))}`}>
                          {score === null ? "N/A" : `${Number(score).toFixed(2)}%`}
                        </td>

                        <td className="p-3">
                          <button
                            onClick={() =>
                              viewDetails(getApplicationId(candidate))
                            }
                            disabled={!getApplicationId(candidate)}
                            className="text-indigo-600 hover:text-indigo-800 flex items-center gap-2 disabled:opacity-40"
                          >
                            <Eye size={18} />
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {detailsLoading && (
          <p className="text-slate-500 mb-4">Loading candidate details...</p>
        )}

        {selectedCandidate && (
          <section className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-bold mb-5">
              Individual Matching Details
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {Object.entries(selectedCandidate)
                .filter(([key]) => !hiddenKeys.includes(key))
                .map(([key, value]) => (
                  <div
                    key={key}
                    className="bg-slate-50 p-4 rounded-xl"
                  >
                    <p className="text-sm text-slate-500 mb-2">
                      {key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                    </p>
                    <pre className="whitespace-pre-wrap break-words text-slate-800 text-sm">
                      {formatValue(value)}
                    </pre>
                  </div>
                ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
