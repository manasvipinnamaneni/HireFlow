
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  BriefcaseBusiness,
  FileText,
  CalendarDays,
  Mail,
  Settings,
  Building2,
  UserRound,
  Search,
  Bell,
  LogOut,
  Sparkles,
  BrainCircuit,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";

const navigation = {
  admin: [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { label: "Recruiters", path: "/recruiters", icon: Building2 },
    { label: "Candidates", path: "/candidates", icon: Users },
    { label: "Jobs", path: "/jobs", icon: BriefcaseBusiness },
    { label: "Applications", path: "/applications", icon: FileText },
    { label: "Interviews", path: "/interviews", icon: CalendarDays },
    { label: "Email Logs", path: "/email-logs", icon: Mail },
    { label: "Settings", path: "/settings", icon: Settings },
  ],

  recruiter: [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { label: "Company Profile", path: "/company-profile", icon: Building2 },
    { label: "My Jobs", path: "/jobs", icon: BriefcaseBusiness },
    { label: "Applications", path: "/applications", icon: FileText },
    {
      label: "Resume Parsing & Ranking",
      path: "/resume-ranking",
      icon: BrainCircuit,
    },
    { label: "Interviews", path: "/interviews", icon: CalendarDays },
    { label: "Notifications", path: "/notifications", icon: Bell },
    { label: "Settings", path: "/settings", icon: Settings },
  ],

  candidate: [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { label: "My Profile", path: "/profile", icon: UserRound },
    { label: "Find Jobs", path: "/jobs", icon: Search },
    {
      label: "AI Job Recommendations",
      path: "/job-recommendations",
      icon: Sparkles,
    },
    { label: "My Applications", path: "/applications", icon: FileText },
    { label: "My Resume", path: "/resumes", icon: FileText },
    { label: "My Interviews", path: "/interviews", icon: CalendarDays },
    { label: "Settings", path: "/settings", icon: Settings },
  ],
};

const roleNames = {
  admin: "Administration",
  recruiter: "Recruiter Workspace",
  candidate: "Candidate Workspace",
};

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const role = user?.role?.toLowerCase();
  const links = navigation[role] || [];

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <aside className="hf-sidebar flex h-screen w-[258px] shrink-0 flex-col px-4 py-6">
      <div className="mb-9 px-3">
        <div className="mb-2 flex items-center gap-2">
          <span className="hf-brand-mark">
            <i />
            <i />
            <i />
          </span>

          <h1 className="hf-brand-title text-[25px] font-extrabold tracking-tight">
            Hire<span className="hf-brand-word">Flow</span>
          </h1>
        </div>

        <p className="pl-1 text-xs tracking-wide text-slate-400">
          {roleNames[role] || "Workspace"}
        </p>
      </div>

      <div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.18em] text-slate-500">
        Workspace
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto">
        {links.map(({ label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === "/dashboard"}
            className={({ isActive }) =>
              `hf-nav-link flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium transition-all duration-200 ${
                isActive ? "hf-nav-active" : ""
              }`
            }
          >
            <Icon size={18} strokeWidth={1.9} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="hf-sidebar-promo mt-5 rounded-2xl p-4">
        <div className="hf-promo-title mb-2 flex items-center gap-2 text-sm font-semibold">
          <Sparkles size={16} />
          Build your future
        </div>

        <p className="hf-promo-copy text-xs leading-5">
          Keep your hiring journey moving with HireFlow.
        </p>

        <div className="hf-promo-orb" aria-hidden="true" />
      </div>

      <div className="mt-5 border-t border-white/10 pt-4">
        <button
          type="button"
          onClick={handleLogout}
          className="hf-logout flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition"
        >
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}
