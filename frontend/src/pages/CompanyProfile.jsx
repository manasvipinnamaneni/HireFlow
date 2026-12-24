import { useEffect, useMemo, useState } from "react";
import { Building2, Globe, MapPin, BriefcaseBusiness, Link as LinkIcon, Save, RefreshCw, Image as ImageIcon, CheckCircle2, AlertCircle } from "lucide-react";
import Sidebar from "../components/Sidebar";
import api from "../services/api";

const emptyProfile = {
  full_name: "", company_name: "", company_website: "", company_industry: "",
  company_size: "", company_location: "", company_description: "",
  company_linkedin: "", company_logo_url: "",
};

export default function CompanyProfile() {
  const [form, setForm] = useState(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const completion = useMemo(() => {
    const fields = ["company_name", "company_website", "company_industry", "company_size", "company_location", "company_description", "company_linkedin", "company_logo_url"];
    return Math.round(fields.filter(key => String(form[key] || "").trim()).length / fields.length * 100);
  }, [form]);

  const loadProfile = async () => {
    setLoading(true); setError("");
    try {
      const { data } = await api.get("/recruiters/me");
      setForm({ ...emptyProfile, ...data });
    } catch (err) { setError(err.response?.data?.detail || "Unable to load company profile."); }
    finally { setLoading(false); }
  };
  useEffect(() => { loadProfile(); }, []);
  const change = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const save = async (event) => {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      const payload = { ...form };
      delete payload.id; delete payload.email; delete payload.role; delete payload.approval_status; delete payload.created_at; delete payload.updated_at;
      const { data } = await api.put("/recruiters/me", payload);
      setForm(current => ({ ...current, ...data }));
      setMessage("Company profile saved successfully.");
    } catch (err) { setError(err.response?.data?.detail || "Unable to save company profile."); }
    finally { setSaving(false); }
  };

  const fields = [
    ["company_name", "Company name", "e.g. HireFlow Technologies", "text"],
    ["company_website", "Company website", "https://company.com", "url"],
    ["company_industry", "Industry", "e.g. Information Technology", "text"],
    ["company_size", "Company size", "e.g. 11–50 employees", "text"],
    ["company_location", "Headquarters / location", "City, State, Country", "text"],
    ["company_linkedin", "LinkedIn company page", "https://linkedin.com/company/...", "url"],
    ["company_logo_url", "Company logo URL", "https://.../logo.png", "url"],
  ];

  return <div className="hf-page-shell flex min-h-screen"><Sidebar/><main className="min-w-0 flex-1 p-5 md:p-8">
    <div className="mb-7 flex flex-wrap items-start justify-between gap-4"><div><div className="mb-2 flex items-center gap-2 text-indigo-500"><Building2 size={21}/><span className="text-xs font-bold uppercase tracking-[.16em]">Recruiter workspace</span></div><h1 className="text-3xl font-bold">Company Profile</h1><p className="hf-muted mt-2">Maintain the company information candidates see when exploring your opportunities.</p></div><button type="button" onClick={loadProfile} className="hf-primary-button inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold"><RefreshCw size={16}/> Refresh</button></div>
    {error && <div className="mb-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17}/>{error}</div>}
    {message && <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"><CheckCircle2 size={17}/>{message}</div>}
    {loading ? <div className="hf-content-card rounded-2xl p-8">Loading company profile...</div> : <form onSubmit={save} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <section className="hf-content-card rounded-2xl p-5 md:p-7"><h2 className="mb-1 text-xl font-bold">Company information</h2><p className="hf-muted mb-6 text-sm">Your recruiter account details and public company profile.</p>
        <div className="grid gap-5 md:grid-cols-2">{fields.map(([key, label, placeholder, type]) => <label key={key} className="block"><span className="mb-2 block text-sm font-semibold">{label}</span><input type={type} value={form[key] || ""} onChange={e => change(key, e.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-slate-300 bg-transparent px-4 py-3 text-sm outline-none focus:border-indigo-500"/></label>)}
          <label className="block md:col-span-2"><span className="mb-2 block text-sm font-semibold">Company description</span><textarea rows={6} maxLength={5000} value={form.company_description || ""} onChange={e => change("company_description", e.target.value)} placeholder="Describe your company, products, culture and what makes it a good place to work..." className="w-full resize-y rounded-xl border border-slate-300 bg-transparent px-4 py-3 text-sm outline-none focus:border-indigo-500"/><span className="hf-muted mt-1 block text-right text-xs">{(form.company_description || "").length}/5000</span></label>
        </div>
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-5"><p className="hf-muted text-xs">Signed in as {form.full_name} · {form.email}</p><button disabled={saving} className="hf-primary-button inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold disabled:opacity-50"><Save size={16}/>{saving ? "Saving..." : "Save company profile"}</button></div>
      </section>
      <aside className="space-y-5"><section className="hf-content-card rounded-2xl p-5"><div className="mb-3 flex items-center justify-between"><h3 className="font-bold">Profile completeness</h3><span className="text-lg font-bold text-indigo-500">{completion}%</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-indigo-500" style={{width:`${completion}%`}}/></div><p className="hf-muted mt-3 text-xs">Complete the company details to build trust with candidates.</p></section>
        <section className="hf-content-card rounded-2xl p-5"><h3 className="mb-4 font-bold">Company preview</h3><div className="mb-4 flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">{form.company_logo_url ? <img src={form.company_logo_url} alt="Company logo" className="h-full w-full object-contain" onError={e => {e.currentTarget.style.display="none";}}/> : <ImageIcon className="text-slate-400" size={28}/>}</div><h4 className="text-lg font-bold">{form.company_name || "Your company name"}</h4><p className="hf-muted mt-1 text-sm">{form.company_industry || "Industry not added"}</p><div className="hf-muted mt-4 space-y-2 text-xs">{form.company_location && <p className="flex items-center gap-2"><MapPin size={14}/>{form.company_location}</p>}{form.company_website && <p className="flex items-center gap-2 break-all"><Globe size={14}/>{form.company_website}</p>}{form.company_size && <p className="flex items-center gap-2"><BriefcaseBusiness size={14}/>{form.company_size}</p>}{form.company_linkedin && <p className="flex items-center gap-2 break-all"><LinkIcon size={14}/>{form.company_linkedin}</p>}</div><p className="hf-muted mt-4 line-clamp-5 text-sm">{form.company_description || "Your company description will appear here."}</p></section>
      </aside>
    </form>}
  </main></div>;
}
