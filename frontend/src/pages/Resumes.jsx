
import { useEffect, useState } from "react";
import { Upload, Trash2, FileText, Brain, RefreshCw } from "lucide-react";
import api from "../services/api";
import Sidebar from "../components/Sidebar";

export default function Resumes() {
  const [candidates, setCandidates] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [candidateId, setCandidateId] = useState("");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const getError = err => {
    const detail = err.response?.data?.detail;
    return typeof detail === "string"
      ? detail
      : JSON.stringify(detail || err.message);
  };

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [candidateRes, resumeRes] = await Promise.all([
        api.get("/candidates/"),
        api.get("/resumes/")
      ]);

      setCandidates(Array.isArray(candidateRes.data)
        ? candidateRes.data : candidateRes.data.items || []);

      setResumes(Array.isArray(resumeRes.data)
        ? resumeRes.data : resumeRes.data.items || []);

    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const uploadResume = async e => {
    e.preventDefault();

    if (!candidateId || !file) {
      setError("Select a candidate and a resume file.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);
    setError("");
    setMessage("");

    try {
      await api.post(
        `/resumes/upload/${candidateId}`,
        formData
      );

      setMessage("Resume uploaded successfully!");
      setFile(null);
      e.target.reset();
      await loadData();

    } catch (err) {
      setError(getError(err));
    } finally {
      setUploading(false);
    }
  };

  const parseResume = async resumeId => {
    setError("");
    setMessage("");

    try {
      await api.post(`/resume-parsing/${resumeId}/parse`);
      setMessage(`Resume #${resumeId} parsed successfully!`);
    } catch (err) {
      setError(getError(err));
    }
  };

  const deleteResume = async id => {
    if (!window.confirm("Delete this resume?")) return;

    try {
      await api.delete(`/resumes/${id}`);
      await loadData();
      setMessage("Resume deleted successfully.");
    } catch (err) {
      setError(getError(err));
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-100">
      <Sidebar />

      <main className="flex-1 p-8 min-w-0">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              Resume Management
            </h1>
            <p className="text-slate-500 mt-2">
              Upload, manage and parse candidate resumes.
            </p>
          </div>

          <button
            onClick={loadData}
            className="bg-white border p-3 rounded-xl"
          >
            <RefreshCw size={18} />
          </button>
        </div>

        {message && (
          <div className="bg-green-50 text-green-700 p-4 rounded-xl mb-5">
            {message}
          </div>
        )}

        {error && (
          <pre className="bg-red-50 text-red-700 p-4 rounded-xl mb-5 whitespace-pre-wrap">
            {error}
          </pre>
        )}

        <section className="bg-white rounded-2xl shadow-sm p-6 mb-8">
          <h2 className="text-xl font-bold mb-5 flex gap-2 items-center">
            <Upload size={20} /> Upload Resume
          </h2>

          <form onSubmit={uploadResume} className="space-y-4">
            <div>
              <label className="block font-medium mb-2">
                Select Candidate
              </label>

              <select
                required
                value={candidateId}
                onChange={e => setCandidateId(e.target.value)}
                className="w-full border rounded-xl p-3"
              >
                <option value="">Choose candidate</option>
                {candidates.map(candidate => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.full_name} (ID: {candidate.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium mb-2">
                Resume File (PDF or DOCX, max 5 MB)
              </label>

              <input
                type="file"
                accept=".pdf,.docx"
                required
                onChange={e => setFile(e.target.files[0])}
                className="w-full border rounded-xl p-3"
              />
            </div>

            <button
              type="submit"
              disabled={uploading}
              className="bg-indigo-600 text-white px-6 py-3 rounded-xl hover:bg-indigo-700 disabled:opacity-50"
            >
              {uploading ? "Uploading..." : "Upload Resume"}
            </button>
          </form>
        </section>

        <section className="bg-white rounded-2xl shadow-sm overflow-x-auto">
          <div className="p-6 border-b">
            <h2 className="text-xl font-bold">Uploaded Resumes</h2>
          </div>

          {loading ? (
            <p className="p-6">Loading resumes...</p>
          ) : (
            <table className="w-full min-w-[650px] text-left">
              <thead className="bg-slate-50">
                <tr>
                  <th className="p-4">ID</th>
                  <th className="p-4">Candidate ID</th>
                  <th className="p-4">File Name</th>
                  <th className="p-4">File Type</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>

              <tbody>
                {resumes.map(resume => (
                  <tr key={resume.id} className="border-t">
                    <td className="p-4">{resume.id}</td>
                    <td className="p-4">{resume.candidate_id}</td>
                    <td className="p-4">{resume.file_name}</td>
                    <td className="p-4">{resume.file_type}</td>
                    <td className="p-4">
                      <div className="flex gap-3">
                        <button
                          onClick={() => parseResume(resume.id)}
                          className="text-indigo-600"
                          title="Parse resume"
                        >
                          <Brain size={19} />
                        </button>

                        <button
                          onClick={() => deleteResume(resume.id)}
                          className="text-red-500"
                          title="Delete resume"
                        >
                          <Trash2 size={19} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {resumes.length === 0 && (
                  <tr>
                    <td colSpan="5" className="p-8 text-center text-slate-400">
                      No resumes uploaded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </div>
  );
}
