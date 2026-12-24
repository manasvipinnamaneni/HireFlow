import { useCallback, useEffect, useRef, useState } from "react";
import { FileText, UploadCloud, Trash2, RefreshCw, CheckCircle2, AlertCircle, Info } from "lucide-react";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const MAX_SIZE = 5 * 1024 * 1024;

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : "Date unavailable";
}

function formatSize(bytes) {
  if (!bytes) return "";
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function CandidateResumes() {
  const { user } = useAuth();
  const fileInput = useRef(null);
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadResumes = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError("");
    try {
      const response = await api.get(`/resumes/candidate/${user.id}`);
      setResumes(Array.isArray(response.data) ? response.data : response.data?.items || []);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Unable to load your resumes. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { loadResumes(); }, [loadResumes]);

  const uploadResume = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    if (!file) return setError("Choose a PDF or DOCX resume first.");
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!["pdf", "docx"].includes(extension)) return setError("Only PDF and DOCX files are supported.");
    if (file.size > MAX_SIZE) return setError("Your resume must be 5 MB or smaller.");

    const formData = new FormData();
    formData.append("file", file);
    setUploading(true);
    try {
      await api.post(`/resumes/upload/${user.id}`, formData);
      setMessage("Your resume was uploaded successfully.");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      await loadResumes();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Resume upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const deleteResume = async (resumeId) => {
    if (!window.confirm("Delete this resume permanently?")) return;
    setMessage("");
    setError("");
    setDeletingId(resumeId);
    try {
      await api.delete(`/resumes/${resumeId}`);
      setResumes((current) => current.filter((resume) => resume.id !== resumeId));
      setMessage("Resume deleted successfully.");
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Could not delete this resume.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="hf-page-shell flex min-h-screen">
      <Sidebar />
      <main className="min-w-0 flex-1 p-5 md:p-8">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="hf-eyebrow mb-2 text-xs font-bold uppercase tracking-[.18em]">Candidate workspace</p>
            <h1 className="text-3xl font-extrabold tracking-tight">My Resume</h1>
            <p className="hf-muted mt-2 text-sm">Upload and manage the resume recruiters can review when you apply for jobs.</p>
          </div>
          <button type="button" onClick={loadResumes} disabled={loading} className="hf-secondary-button inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold">
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>

        {(message || error) && (
          <div className={`hf-alert mb-5 flex items-start gap-2 rounded-xl p-4 text-sm ${error ? "is-error" : "is-success"}`}>
            {error ? <AlertCircle size={18} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={18} className="mt-0.5 shrink-0" />}
            <span>{error || message}</span>
          </div>
        )}

        <section className="hf-content-card mb-6 rounded-2xl border p-5 md:p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="hf-upload-icon rounded-xl p-3"><UploadCloud size={23} /></div>
            <div><h2 className="text-lg font-bold">Upload a resume</h2><p className="hf-muted mt-1 text-sm">Accepted formats: PDF and DOCX · Maximum size: 5 MB</p></div>
          </div>
          <form onSubmit={uploadResume}>
            <label className="hf-dropzone flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition">
              <UploadCloud size={30} className="hf-accent mb-3" />
              <span className="text-sm font-semibold">Choose your resume file</span>
              <span className="hf-muted mt-1 text-xs">Click to browse from your device</span>
              <input ref={fileInput} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] || null)} />
            </label>
            {file && <div className="hf-selected-file mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm"><span className="flex min-w-0 items-center gap-2"><FileText size={17} className="hf-accent shrink-0" /><span className="truncate">{file.name}</span></span><span className="hf-muted text-xs">{formatSize(file.size)}</span></div>}
            <button type="submit" disabled={!file || uploading} className="hf-primary-button mt-4 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50">
              <UploadCloud size={17} /> {uploading ? "Uploading..." : "Upload Resume"}
            </button>
          </form>
        </section>

        <section className="hf-content-card overflow-hidden rounded-2xl border">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b p-5">
            <div><h2 className="text-lg font-bold">Uploaded resumes</h2><p className="hf-muted mt-1 text-xs">{resumes.length} {resumes.length === 1 ? "file" : "files"} in your account</p></div>
          </div>
          {loading ? <p className="hf-muted p-6 text-sm">Loading your resumes...</p> : resumes.length ? (
            <div className="divide-y">
              {resumes.map((resume) => (
                <div key={resume.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="hf-file-icon rounded-xl p-3"><FileText size={21} /></div>
                    <div className="min-w-0"><p className="truncate text-sm font-semibold">{resume.file_name}</p><p className="hf-muted mt-1 text-xs">{(resume.file_type || resume.file_name?.split(".").pop() || "FILE").toUpperCase()} · Uploaded {formatDate(resume.uploaded_at || resume.created_at)}</p></div>
                  </div>
                  <button type="button" onClick={() => deleteResume(resume.id)} disabled={deletingId === resume.id} className="hf-danger-button inline-flex items-center gap-2 self-start rounded-lg px-3 py-2 text-xs font-semibold transition sm:self-auto">
                    <Trash2 size={15} /> {deletingId === resume.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-10 text-center"><FileText size={34} className="hf-muted mx-auto" /><h3 className="mt-3 text-sm font-semibold">No resume uploaded yet</h3><p className="hf-muted mt-1 text-xs">Upload your latest resume to make your job applications more complete.</p></div>
          )}
        </section>

        <p className="hf-muted mt-4 flex items-start gap-2 text-xs"><Info size={14} className="mt-0.5 shrink-0" />Your resume is linked to your candidate account. Recruiters can access it only when you have applied to one of their jobs.</p>
      </main>
    </div>
  );
}
