
import { useEffect, useState } from "react";
import { RefreshCw, Brain } from "lucide-react";
import api from "../services/api";
import Sidebar from "../components/Sidebar";

export default function ParsedResumes() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/resume-parsing/");
      const data = response.data;

      setRecords(Array.isArray(data) ? data : data.items || []);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string"
        ? detail
        : JSON.stringify(detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const display = value => {
    if (value === null || value === undefined) return "—";
    if (Array.isArray(value)) return value.map(item =>
      typeof item === "object" ? JSON.stringify(item) : item
    ).join(", ");
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
  };

  return (
    <div className="min-h-screen flex bg-slate-100">
      <Sidebar />

      <main className="flex-1 p-8 min-w-0">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold">AI Parsed Resumes</h1>
            <p className="text-slate-500 mt-2">
              Structured candidate information extracted from resumes.
            </p>
          </div>

          <button
            onClick={loadData}
            className="bg-white border p-3 rounded-xl"
          >
            <RefreshCw size={18} />
          </button>
        </div>

        {error && (
          <pre className="bg-red-50 text-red-700 p-4 rounded-xl mb-5 whitespace-pre-wrap">
            {error}
          </pre>
        )}

        {loading ? (
          <p>Loading parsed resumes...</p>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {records.map(record => (
              <div
                key={record.id}
                className="bg-white rounded-2xl shadow-sm p-6 space-y-4"
              >
                <div className="flex gap-3 items-center">
                  <Brain className="text-indigo-600" size={25} />
                  <div>
                    <h2 className="font-bold text-lg">
                      {record.full_name || "Candidate"}
                    </h2>
                    <p className="text-sm text-slate-500">
                      Resume ID: {record.resume_id}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-sm text-slate-500">Email</p>
                  <p>{display(record.email)}</p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">Phone</p>
                  <p>{display(record.phone)}</p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">Skills</p>
                  <p>{display(record.skills)}</p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">Education</p>
                  <p>{display(record.education)}</p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">Experience</p>
                  <p>{display(record.experience)}</p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">Projects</p>
                  <p>{display(record.projects)}</p>
                </div>

                <div className="border-t pt-4">
                  <span className="text-sm text-slate-500">
                    Total Experience
                  </span>
                  <p className="font-bold">
                    {display(record.total_experience_years)} years
                  </p>
                </div>
              </div>
            ))}

            {records.length === 0 && (
              <div className="bg-white rounded-xl p-8 text-slate-500">
                No parsed resumes found. Upload and parse a resume first.
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
