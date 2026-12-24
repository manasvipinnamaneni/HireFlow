import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  UserRound, Building2, ShieldCheck, ArrowRight, Sun, Moon,
  Bell, CheckCircle2, Settings as SettingsIcon, LockKeyhole, Monitor,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";

const DEFAULT_PREFERENCES = { emailUpdates: true, interviewReminders: true, applicationUpdates: true, productAnnouncements: false };
const preferenceKey = (id) => `hireflow-preferences-${id ?? "account"}`;
function readPreferences(id) {
  try { return { ...DEFAULT_PREFERENCES, ...JSON.parse(localStorage.getItem(preferenceKey(id)) || "{}") }; }
  catch { return { ...DEFAULT_PREFERENCES }; }
}

function Section({ icon: Icon, title, description, children }) {
  return <section className="hf-settings-section rounded-2xl border p-5 shadow-sm md:p-6">
    <div className="mb-5 flex items-start gap-3"><div className="hf-settings-icon rounded-xl p-2.5"><Icon size={20}/></div><div><h2 className="text-lg font-bold">{title}</h2>{description && <p className="hf-muted mt-1 text-sm">{description}</p>}</div></div>
    {children}
  </section>;
}
function PreferenceRow({ title, description, checked, onChange }) {
  return <label className="hf-preference-row flex cursor-pointer items-center justify-between gap-4 border-b py-4 last:border-0">
    <span><span className="block text-sm font-semibold">{title}</span><span className="hf-muted mt-1 block text-xs">{description}</span></span>
    <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="hf-checkbox"/>
  </label>;
}

export default function Settings() {
  const { user } = useAuth();
  const role = user?.role?.toLowerCase();
  const profilePath = role === "candidate" ? "/profile" : role === "recruiter" ? "/company-profile" : "/dashboard";
  const ProfileIcon = role === "recruiter" ? Building2 : role === "admin" ? ShieldCheck : UserRound;
  const [theme, setTheme] = useState(() => localStorage.getItem("hireflow-theme") || document.documentElement.getAttribute("data-theme") || "dark");
  const [preferences, setPreferences] = useState(() => readPreferences(user?.id));
  const [saved, setSaved] = useState(false);

  useEffect(() => { setPreferences(readPreferences(user?.id)); }, [user?.id]);
  useEffect(() => { document.documentElement.setAttribute("data-theme", theme); localStorage.setItem("hireflow-theme", theme); }, [theme]);

  const updatePreference = (key, value) => {
    setPreferences((current) => ({ ...current, [key]: value }));
    setSaved(false);
  };
  const savePreferences = () => {
    localStorage.setItem(preferenceKey(user?.id), JSON.stringify(preferences));
    setSaved(true);
  };
  const applyTheme = (nextTheme) => {
    setTheme(nextTheme);
    window.dispatchEvent(new CustomEvent("hireflow-theme-change", { detail: nextTheme }));
  };

  return <div className="hf-page-shell flex min-h-screen"><Sidebar/>
    <main className="min-w-0 flex-1 p-5 md:p-8">
      <header className="mb-8"><p className="hf-eyebrow mb-2 text-xs font-bold uppercase tracking-[.18em]">Workspace preferences</p><h1 className="text-3xl font-extrabold tracking-tight">Settings</h1><p className="hf-muted mt-2 text-sm">Manage your account, appearance, notifications and security preferences.</p></header>

      <div className="grid max-w-5xl gap-6">
        <Section icon={UserRound} title="Account information" description="Your account identity and workspace access.">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center"><div className="flex items-center gap-4"><div className="hf-settings-avatar grid h-14 w-14 place-items-center rounded-2xl"><UserRound size={27}/></div><div><h3 className="text-lg font-bold">{user?.full_name || "HireFlow User"}</h3><p className="hf-muted text-sm">{user?.email || "—"}</p></div></div>
            <Link to={profilePath} className="hf-primary-button inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition"><ProfileIcon size={17}/> Manage Profile <ArrowRight size={16}/></Link></div>
          <div className="hf-settings-meta mt-5 grid gap-4 border-t pt-5 sm:grid-cols-3"><div><p className="hf-muted text-xs font-semibold uppercase tracking-wide">Account role</p><p className="mt-1 font-semibold capitalize">{role || "Unknown"}</p></div><div><p className="hf-muted text-xs font-semibold uppercase tracking-wide">Account ID</p><p className="mt-1 font-semibold">{user?.id ?? "—"}</p></div>{user?.company_name && <div><p className="hf-muted text-xs font-semibold uppercase tracking-wide">Company</p><p className="mt-1 font-semibold">{user.company_name}</p></div>}</div>
        </Section>

        <Section icon={Sun} title="Appearance" description="Choose how HireFlow looks on this device.">
          <div className="grid gap-3 sm:grid-cols-2">{[{ value: "dark", label: "Dark theme", detail: "Charcoal surfaces with blue, pink and purple accents", Icon: Moon }, { value: "light", label: "Light theme", detail: "Bright surfaces with the same accent palette", Icon: Sun }].map(({ value, label, detail, Icon }) => <button key={value} type="button" onClick={() => applyTheme(value)} aria-pressed={theme === value} className={`hf-theme-choice flex items-center gap-3 rounded-xl border p-4 text-left transition ${theme === value ? "is-selected" : ""}`}><span className="hf-settings-icon rounded-xl p-2.5"><Icon size={20}/></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="hf-muted mt-1 block text-xs">{detail}</span></span>{theme === value && <CheckCircle2 size={19} className="hf-accent shrink-0"/>}</button>)}</div>
          <p className="hf-muted mt-3 flex items-center gap-2 text-xs"><Monitor size={14}/> Theme preference is saved on this device.</p>
        </Section>

        <Section icon={Bell} title="Notification preferences" description="Choose the types of updates you want to keep track of.">
          <PreferenceRow title="Email updates" description="General account and workspace updates." checked={preferences.emailUpdates} onChange={(value) => updatePreference("emailUpdates", value)}/>
          <PreferenceRow title="Interview reminders" description="Reminders about upcoming interviews and schedule changes." checked={preferences.interviewReminders} onChange={(value) => updatePreference("interviewReminders", value)}/>
          <PreferenceRow title="Application updates" description="Updates when an application status changes." checked={preferences.applicationUpdates} onChange={(value) => updatePreference("applicationUpdates", value)}/>
          <PreferenceRow title="Product announcements" description="Occasional news about HireFlow features." checked={preferences.productAnnouncements} onChange={(value) => updatePreference("productAnnouncements", value)}/>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="hf-muted text-xs">Preferences are currently stored in this browser for this account.</p><button type="button" onClick={savePreferences} className="hf-primary-button rounded-xl px-4 py-2.5 text-sm font-semibold">Save preferences</button></div>
          {saved && <p role="status" className="hf-success mt-3 flex items-center gap-2 text-sm"><CheckCircle2 size={16}/> Preferences saved.</p>}
        </Section>

        <Section icon={LockKeyhole} title="Password and security" description="Your password is managed securely through the authentication system.">
          <div className="hf-security-panel flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-semibold">Password and login</p><p className="hf-muted mt-1 text-xs">For security, password changes are not handled from this settings page.</p></div><span className="hf-success inline-flex items-center gap-2 text-xs font-semibold"><ShieldCheck size={16}/> Protected account</span></div>
        </Section>

        <div className="hf-settings-footer rounded-xl border px-5 py-4 text-xs"><div className="flex items-center gap-2 font-semibold"><SettingsIcon size={15}/> Workspace settings</div><p className="hf-muted mt-1">Account information is managed by HireFlow. Appearance and notification preferences are stored locally on this device.</p></div>
      </div>
    </main>
  </div>;
}
