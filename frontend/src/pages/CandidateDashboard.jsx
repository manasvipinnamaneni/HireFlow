import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, BriefcaseBusiness, CalendarDays, CheckCircle2, Clock3,
  FileText, Search, Sparkles, TrendingUp, UserRound, AlertCircle,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const pretty = (value = "") => String(value).replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
const dateLabel = (value) => value ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "Date unavailable";
const statusTone = (status = "") => {
  const s = status.toLowerCase();
  if (["selected", "shortlisted", "completed"].includes(s)) return "hf-status-good";
  if (["rejected", "cancelled", "withdrawn"].includes(s)) return "hf-status-bad";
  return "hf-status-info";
};

function Panel({ title, action, children, className = "" }) {
  return <section className={`hf-content-card rounded-2xl border p-5 md:p-6 ${className}`}>
    <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-lg font-bold">{title}</h2>{action}</div>
    {children}
  </section>;
}

export default function CandidateDashboard() {
  const { user } = useAuth();
  const [applications, setApplications] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const requests = await Promise.allSettled([
        api.get("/applications/candidate/me"),
        api.get("/interviews/"),
        api.get("/jobs/"),
      ]);
      if (!active) return;
      const [appsResult, interviewsResult, jobsResult] = requests;
      const nextErrors = [];
      if (appsResult.status === "fulfilled") setApplications(Array.isArray(appsResult.value.data) ? appsResult.value.data : []);
      else nextErrors.push("Applications could not be loaded.");
      if (interviewsResult.status === "fulfilled") setInterviews(Array.isArray(interviewsResult.value.data) ? interviewsResult.value.data : []);
      else nextErrors.push("Interview information could not be loaded.");
      if (jobsResult.status === "fulfilled") {
        const payload = jobsResult.value.data;
        setJobs(Array.isArray(payload) ? payload : Array.isArray(payload?.items) ? payload.items : []);
      } else nextErrors.push("Job recommendations could not be loaded.");
      setErrors(nextErrors);
      setLoading(false);
    };
    load();
    return () => { active = false; };
  }, []);

  const upcoming = useMemo(() => interviews
    .filter((item) => ["scheduled", "rescheduled"].includes(item.interview_status) && item.interview_date && new Date(item.interview_date) >= new Date())
    .sort((a, b) => new Date(a.interview_date) - new Date(b.interview_date)), [interviews]);
  const activeApplications = applications.filter((item) => !["rejected", "withdrawn", "selected"].includes(item.application_status)).length;
  const stats = [
    { label: "Applications submitted", value: applications.length, detail: `${activeApplications} active applications`, icon: FileText, accent: "blue" },
    { label: "Upcoming interviews", value: upcoming.length, detail: upcoming[0] ? `Next: ${dateLabel(upcoming[0].interview_date)}` : "No interviews scheduled", icon: CalendarDays, accent: "pink" },
    { label: "Open opportunities", value: jobs.length, detail: "Roles available to explore", icon: BriefcaseBusiness, accent: "purple" },
  ];

  return <div className="hf-page-shell flex min-h-screen"><Sidebar />
    <main className="min-w-0 flex-1 p-5 md:p-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div><p className="hf-eyebrow mb-2 text-xs font-bold uppercase tracking-[.18em]">Your career workspace</p>
          <h1 className="text-3xl font-extrabold tracking-tight">Dashboard</h1>
          <p className="hf-muted mt-2">Welcome back, {user?.full_name || "Candidate"}. Here's what's happening with your job search.</p></div>
        <Link to="/jobs" className="hf-primary-button inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold"><Search size={17}/> Find opportunities</Link>
      </header>

      {errors.length > 0 && <div className="hf-alert mb-5 flex items-start gap-2 rounded-xl p-4 text-sm"><AlertCircle size={18} className="mt-0.5 shrink-0"/><div>{errors.map((message) => <p key={message}>{message}</p>)}</div></div>}

      <section className="mb-6 grid gap-4 md:grid-cols-3">
        {stats.map(({ label, value, detail, icon: Icon, accent }) => <div key={label} className="hf-content-card rounded-2xl border p-5 shadow-sm">
          <div className="flex items-start justify-between"><div><p className="hf-muted text-sm">{label}</p><p className="mt-3 text-3xl font-extrabold">{loading ? "—" : value}</p></div><span className={`hf-stat-icon ${accent}`}><Icon size={21}/></span></div>
          <p className="hf-muted mt-3 text-xs">{detail}</p>
        </div>)}
      </section>

      <section className="mb-6 grid gap-5 xl:grid-cols-2">
        <Panel title="Recent applications" action={<Link to="/applications" className="hf-inline-link">View all <ArrowRight size={14}/></Link>}>
          {loading ? <p className="hf-muted py-8 text-center text-sm">Loading applications…</p> : applications.length ? <div className="divide-y" style={{ borderColor: "var(--hf-border)" }}>
            {applications.slice(0, 5).map((application) => <div key={application.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0"><p className="truncate text-sm font-semibold">{application.job_title || `Job #${application.job_id}`}</p><p className="hf-muted mt-1 text-xs">Applied {dateLabel(application.applied_at)}</p></div>
              <span className={`hf-status ${statusTone(application.application_status)}`}>{pretty(application.application_status)}</span>
            </div>)}
          </div> : <div className="hf-empty-state"><FileText size={25}/><p className="mt-2 text-sm font-semibold">No applications yet</p><p className="hf-muted mt-1 text-xs">Explore open jobs and submit your first application.</p><Link to="/jobs" className="hf-inline-link mt-3">Browse jobs <ArrowRight size={14}/></Link></div>}
        </Panel>

        <Panel title="Upcoming interviews" action={<Link to="/interviews" className="hf-inline-link">View all <ArrowRight size={14}/></Link>}>
          {loading ? <p className="hf-muted py-8 text-center text-sm">Loading interviews…</p> : upcoming.length ? <div className="divide-y" style={{ borderColor: "var(--hf-border)" }}>
            {upcoming.slice(0, 4).map((interview) => <div key={interview.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              <span className="hf-settings-icon rounded-xl p-2"><CalendarDays size={18}/></span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{interview.interview_round || "Interview"}</p><p className="hf-muted mt-1 text-xs">{new Date(interview.interview_date).toLocaleString()}</p>{interview.meeting_link && <a href={interview.meeting_link} target="_blank" rel="noreferrer" className="hf-inline-link mt-2">Join meeting <ArrowRight size={13}/></a>}</div>
            </div>)}
          </div> : <div className="hf-empty-state"><CalendarDays size={25}/><p className="mt-2 text-sm font-semibold">No upcoming interviews</p><p className="hf-muted mt-1 text-xs">Scheduled interviews will appear here.</p></div>}
        </Panel>
      </section>

      <Panel title="Explore opportunities" action={<Link to="/jobs" className="hf-inline-link">Browse all jobs <ArrowRight size={14}/></Link>}>
        {loading ? <p className="hf-muted py-5 text-sm">Finding opportunities…</p> : jobs.length ? <div className="grid gap-3 md:grid-cols-2">
          {jobs.slice(0, 4).map((job) => <article key={job.id} className="hf-job-preview rounded-xl border p-4" style={{ borderColor: "var(--hf-border)" }}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate text-sm font-bold">{job.title || "Open position"}</h3><p className="hf-muted mt-1 text-xs">{job.company_name || job.company || "Company"}{job.location ? ` · ${job.location}` : ""}</p></div><span className="hf-job-dot"/></div><p className="hf-muted mt-3 line-clamp-2 text-xs">{job.description || "Explore this opportunity and review the requirements."}</p><Link to="/jobs" className="hf-inline-link mt-3">View opportunity <ArrowRight size={13}/></Link></article>)}
        </div> : <div className="hf-empty-state"><BriefcaseBusiness size={25}/><p className="mt-2 text-sm font-semibold">No open jobs to show</p><p className="hf-muted mt-1 text-xs">Check back later for new opportunities.</p></div>}
      </Panel>

      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        <Link to="/profile" className="hf-quick-link"><UserRound size={18}/><span>Complete your profile</span><ArrowRight size={15}/></Link>
        <Link to="/resumes" className="hf-quick-link"><FileText size={18}/><span>Manage your resume</span><ArrowRight size={15}/></Link>
        <Link to="/applications" className="hf-quick-link"><TrendingUp size={18}/><span>Track applications</span><ArrowRight size={15}/></Link>
      </section>
    </main>
  </div>;
}
