import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BrainCircuit, RefreshCw, Search, Trophy, FileText, MapPin,
  CheckCircle2, AlertCircle, ChevronDown, Users
} from "lucide-react";
import api from "../services/api";
import Sidebar from "../components/Sidebar";

const formatStatus = (value = "applied") => value.replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase());

function MatchBar({ value }) {
  const score = Number(value || 0);
  return (
    <div className="min-w-[150px]">
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="font-bold">{score.toFixed(1)}%</span>
        <span className="text-xs text-slate-500">Skill match</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400" style={{ width: `${Math.max(0, Math.min(100, score))}%` }} />
      </div>
    </div>
  );
}

export default function ResumeRanking() {
  const [jobs, setJobs] = useState([]);
  const [jobId, setJobId] = useState("");
  const [result, setResult] = useState(null);
  const [search, setSearch] = useState("");
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingResults, setLoadingResults] = useState(false);
  const [error, setError] = useState("");
  const [parsingResumeId, setParsingResumeId] = useState(null);

  const loadJobs = useCallback(async () => {
    setLoadingJobs(true);
    setError("");
    try {
      const response = await api.get("/jobs/");
      const ownJobs = Array.isArray(response.data) ? response.data : [];
      setJobs(ownJobs);
      setJobId(current => current && ownJobs.some(job => String(job.id) === String(current)) ? current : (ownJobs[0] ? String(ownJobs[0].id) : ""));
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load your jobs.");
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  const loadRanking = useCallback(async (id) => {
    if (!id) return;
    setLoadingResults(true);
    setError("");
    try {
      const response = await api.get(`/resume-parsing/jobs/${id}/ranked`);
      setResult(response.data);
    } catch (err) {
      setResult(null);
      setError(err.response?.data?.detail || "Unable to rank applicants.");
    } finally {
      setLoadingResults(false);
    }
  }, []);

  useEffect(() => { loadJobs(); }, [loadJobs]);
  useEffect(() => { if (jobId) loadRanking(jobId); else setResult(null); }, [jobId, loadRanking]);

  const candidates = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (result?.ranked_candidates || []).filter(candidate =>
      [candidate.candidate_name, candidate.candidate_email, candidate.candidate_location]
        .some(value => String(value || "").toLowerCase().includes(term))
    );
  }, [result, search]);

  const selectedJob = jobs.find(job => String(job.id) === String(jobId));

  const parseResume = async (resumeId) => {
    setParsingResumeId(resumeId);
    setError("");
    try {
      await api.post(`/resume-parsing/${resumeId}/parse`);
      await loadRanking(jobId);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to parse this resume.");
    } finally {
      setParsingResumeId(null);
    }
  };

  return (
    <div className="hf-page-shell flex min-h-screen">
      <Sidebar />
      <main className="min-w-0 flex-1 p-5 md:p-8">
        <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-indigo-500"><BrainCircuit size={22}/><span className="text-xs font-bold uppercase tracking-[.16em]">AI Recruitment</span></div>
            <h1 className="text-3xl font-bold">Resume Parsing & Candidate Ranking</h1>
            <p className="hf-muted mt-2">Automatically extract candidate skills and rank applicants against each job's required skills.</p>
          </div>
          <button onClick={() => jobId ? loadRanking(jobId) : loadJobs()} disabled={loadingJobs || loadingResults} className="hf-primary-button inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold disabled:opacity-50">
            <RefreshCw size={16} className={loadingResults ? "animate-spin" : ""}/> Refresh
          </button>
        </div>

        <section className="hf-content-card mb-6 rounded-2xl p-5">
          <label className="mb-2 block text-sm font-semibold">Select a job to rank its applicants</label>
          <div className="flex flex-wrap gap-3">
            <div className="relative min-w-[260px] flex-1">
              <select value={jobId} onChange={e => { setJobId(e.target.value); setSearch(""); }} disabled={loadingJobs || jobs.length === 0} className="w-full appearance-none rounded-xl border border-slate-300 bg-transparent px-4 py-3 pr-10 text-sm outline-none focus:border-indigo-500">
                {loadingJobs && <option value="">Loading jobs...</option>}
                {!loadingJobs && jobs.length === 0 && <option value="">No jobs found</option>}
                {jobs.map(job => <option key={job.id} value={job.id}>{job.title} · {formatStatus(job.status)}</option>)}
              </select>
              <ChevronDown size={17} className="pointer-events-none absolute right-3 top-3.5 text-slate-500"/>
            </div>
            {selectedJob && <div className="flex items-center gap-2 rounded-xl bg-indigo-500/10 px-4 py-3 text-sm"><FileText size={16}/><span>{(selectedJob.required_skills || []).length} required skills</span></div>}
          </div>
          {selectedJob && !(selectedJob.required_skills || []).length && <p className="mt-3 flex items-center gap-2 text-sm text-amber-600"><AlertCircle size={16}/> Add required skills in this job's details to calculate a meaningful match percentage.</p>}
        </section>

        {error && <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><AlertCircle size={18} className="mt-0.5 shrink-0"/>{error}</div>}

        {result && <>
          <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="hf-content-card rounded-2xl p-5"><p className="hf-muted text-sm">Applicants</p><p className="mt-2 text-3xl font-bold">{result.total_applicants}</p></div>
            <div className="hf-content-card rounded-2xl p-5"><p className="hf-muted text-sm">Required skills</p><p className="mt-2 text-3xl font-bold">{result.required_skills.length}</p></div>
            <div className="hf-content-card rounded-2xl p-5"><p className="hf-muted text-sm">Top skill match</p><p className="mt-2 text-3xl font-bold">{result.ranked_candidates[0]?.match_percentage?.toFixed(1) ?? "0.0"}%</p></div>
          </div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-xl font-bold">Ranked applicants</h2><p className="hf-muted mt-1 text-sm">{result.job_title} · Highest skill match first</p></div>
            <div className="relative w-full sm:w-72"><Search size={17} className="absolute left-3 top-3 text-slate-400"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search candidates..." className="w-full rounded-xl border border-slate-300 bg-transparent py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500"/></div>
          </div>
          {loadingResults ? <div className="hf-content-card rounded-2xl p-10 text-center">Parsing resumes and calculating matches...</div> : candidates.length ? <div className="space-y-4">
            {candidates.map((candidate, index) => <article key={candidate.application_id} className="hf-content-card rounded-2xl p-5 md:p-6">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 font-bold text-indigo-500">{index + 1}</div>
                  <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-bold">{candidate.candidate_name}</h3>{index === 0 && <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700"><Trophy size={13}/> Top match</span>}</div><p className="hf-muted mt-1 break-all text-sm">{candidate.candidate_email}</p>{candidate.candidate_location && <p className="hf-muted mt-1 flex items-center gap-1 text-xs"><MapPin size={13}/>{candidate.candidate_location}</p>}</div>
                </div>
                <div className="flex flex-wrap items-center gap-5"><MatchBar value={candidate.match_percentage}/><div className="text-sm"><p className="font-semibold">{candidate.matched_skills.length}/{result.required_skills.length} skills</p><p className="hf-muted text-xs">{candidate.total_experience_years} yrs experience</p></div></div>
              </div>
              <div className="mt-5 grid gap-4 border-t border-slate-200/70 pt-4 md:grid-cols-2">
                <div><p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-600"><CheckCircle2 size={14}/> Matched skills</p><div className="flex flex-wrap gap-2">{candidate.matched_skills.length ? candidate.matched_skills.map(skill => <span key={skill} className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-700">{skill}</span>) : <span className="hf-muted text-sm">No matching skills found</span>}</div></div>
                <div><p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-rose-600"><AlertCircle size={14}/> Missing skills</p><div className="flex flex-wrap gap-2">{candidate.missing_skills.length ? candidate.missing_skills.map(skill => <span key={skill} className="rounded-full bg-rose-500/10 px-2.5 py-1 text-xs text-rose-700">{skill}</span>) : <span className="hf-muted text-sm">All required skills matched</span>}</div></div>
              </div>
              <div className="hf-muted mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-4 text-xs"><span>{candidate.resume_history?.length || 0} resume file(s) uploaded · ranking uses the best matching resume</span><span>{formatStatus(candidate.application_status)}</span></div>
              {candidate.resume_history?.length ? <div className="mt-4 space-y-2"><p className="text-xs font-bold uppercase tracking-wide">All resumes uploaded by this applicant</p>{candidate.resume_history.map(resume => <div key={resume.resume_id} className="flex flex-col gap-3 rounded-xl border border-slate-200/70 p-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="break-all text-sm font-semibold">{resume.file_name}</p><p className="hf-muted mt-1 text-xs">{resume.uploaded_at ? new Date(resume.uploaded_at).toLocaleString() : "Upload date unavailable"} · {resume.parsed ? "Parsed" : "Not parsed"}{resume.parse_error ? ` · ${resume.parse_error}` : ""}</p>{resume.parsed && <p className="mt-1 text-xs">Skill match: <strong>{Number(resume.match_percentage || 0).toFixed(1)}%</strong></p>}</div><div className="flex shrink-0 items-center gap-2"><span className="rounded-lg bg-indigo-500/10 px-2.5 py-1.5 text-xs font-semibold text-indigo-600">{Number(resume.match_percentage || 0).toFixed(1)}%</span><button type="button" onClick={() => parseResume(resume.resume_id)} disabled={parsingResumeId === resume.resume_id} className="hf-primary-button rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50">{parsingResumeId === resume.resume_id ? "Parsing..." : resume.parsed ? "Re-parse" : "Parse resume"}</button></div></div>)}</div> : <p className="hf-muted mt-3 text-sm">No resume has been uploaded by this applicant.</p>}
            </article>)}
          </div> : <div className="hf-content-card rounded-2xl p-10 text-center"><Users size={30} className="mx-auto mb-3 text-slate-400"/><p className="font-semibold">No applicants found</p><p className="hf-muted mt-1 text-sm">Applicants for this job will appear here after they apply.</p></div>}
          <p className="hf-muted mt-5 text-xs">Scoring: {result.scoring_method}. This is a skills-based screening aid, not a hiring decision; recruiters should review the full application and resume.</p>
        </>}
      </main>
    </div>
  );
}
