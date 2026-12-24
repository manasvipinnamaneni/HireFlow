
import { useEffect, useState } from "react";
import {
  ClipboardCheck,
  Download,
  RefreshCw,
  AlertCircle,
  Award,
} from "lucide-react";

import api from "../services/api";
import Sidebar from "../components/Sidebar";

export default function CandidateEvaluations() {
  const [applications, setApplications] = useState([]);
  const [applicationId, setApplicationId] = useState("");
  const [evaluation, setEvaluation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    loadApplications();
  }, []);

  const loadApplications = async () => {
    try {
      const response = await api.get("/applications/");
      setApplications(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Failed to load applications."
      );
    }
  };

  const getEvaluation = async () => {
    if (!applicationId) {
      setError("Please select an application.");
      return;
    }

    setLoading(true);
    setError("");
    setEvaluation(null);

    try {
      const response = await api.get(
        `/candidate-evaluations/applications/${applicationId}`
      );

      setEvaluation(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Failed to load candidate evaluation."
      );
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = async () => {
    if (!applicationId) return;

    setDownloading(true);
    setError("");

    try {
      const response = await api.get(
        `/candidate-evaluations/applications/${applicationId}/report`,
        { responseType: "blob" }
      );

      const url = window.URL.createObjectURL(
        new Blob([response.data], { type: "application/pdf" })
      );

      const link = document.createElement("a");
      link.href = url;
      link.download = `candidate_evaluation_${applicationId}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError("Failed to download evaluation report.");
    } finally {
      setDownloading(false);
    }
  };

  const formatLabel = (key) =>
    key.replace(/_/g, " ").replace(/\b\w/g, (char) =>
      char.toUpperCase()
    );

  const renderValue = (value) => {
    if (value === null || value === undefined) return "N/A";

    if (typeof value === "object") {
      if (Array.isArray(value)) {
        return value.length
          ? value.map((item, index) => (
              <div key={index} className="mb-2">
                {typeof item === "object"
                  ? JSON.stringify(item, null, 2)
                  : String(item)}
              </div>
            ))
          : "None";
      }

      return (
        <pre className="whitespace-pre-wrap text-sm">
          {JSON.stringify(value, null, 2)}
        </pre>
      );
    }

    return String(value);
  };

  const ignoredKeys = ["id", "application_id", "created_at", "updated_at"];

  const displayFields = evaluation
    ? Object.entries(evaluation).filter(
        ([key]) => !ignoredKeys.includes(key)
      )
    : [];

  return (
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar />

      <main className="flex-1 p-8">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              AI Candidate Evaluation
            </h1>
            <p className="text-slate-500 mt-2">
              Review candidate performance and hiring recommendations.
            </p>
          </div>

          <ClipboardCheck size={38} className="text-indigo-600" />
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-6 mb-8">
          <h2 className="text-lg font-semibold mb-4">
            Select Application
          </h2>

          <div className="flex flex-wrap gap-3">
            <select
              value={applicationId}
              onChange={(e) => setApplicationId(e.target.value)}
              className="flex-1 min-w-60 border border-slate-300 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Choose an application</option>

              {applications.map((application) => (
                <option key={application.id} value={application.id}>
                  Application #{application.id} — Candidate #
                  {application.candidate_id} — Job #{application.job_id}
                </option>
              ))}
            </select>

            <button
              onClick={getEvaluation}
              disabled={loading || !applicationId}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl flex items-center gap-2 disabled:opacity-50"
            >
              <RefreshCw size={18} />
              {loading ? "Evaluating..." : "View Evaluation"}
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-6 flex gap-2">
            <AlertCircle size={20} />
            {error}
          </div>
        )}

        {evaluation && (
          <>
            <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
              <h2 className="text-xl font-bold text-slate-800">
                Evaluation Results
              </h2>

              <button
                onClick={downloadReport}
                disabled={downloading}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 rounded-xl flex items-center gap-2 disabled:opacity-50"
              >
                <Download size={18} />
                {downloading ? "Downloading..." : "Download PDF Report"}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {displayFields.map(([key, value]) => (
                <div
                  key={key}
                  className="bg-white rounded-2xl shadow-sm p-6"
                >
                  <div className="flex items-center gap-2 mb-3">
                    <Award size={19} className="text-indigo-600" />
                    <h3 className="font-semibold text-slate-700">
                      {formatLabel(key)}
                    </h3>
                  </div>

                  <div className="text-slate-600 break-words">
                    {renderValue(value)}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {!evaluation && !loading && !error && (
          <div className="bg-white rounded-2xl shadow-sm p-12 text-center">
            <ClipboardCheck
              size={50}
              className="mx-auto text-slate-300 mb-4"
            />
            <h3 className="text-lg font-semibold text-slate-700">
              No Evaluation Selected
            </h3>
            <p className="text-slate-500 mt-2">
              Select an application to view its candidate evaluation.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
