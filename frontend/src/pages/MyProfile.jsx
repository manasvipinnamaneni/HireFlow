
import { useEffect, useMemo, useState } from "react";
import {
  Save,
  UserRound,
  GraduationCap,
  BriefcaseBusiness,
  Code2,
  Award,
  Link as LinkIcon,
  Target,
  LoaderCircle,
} from "lucide-react";

import api from "../services/api";
import Sidebar from "../components/Sidebar";

const empty = {
  full_name: "",
  email: "",
  phone: "",
  location: "",
  headline: "",
  professional_summary: "",
  skills: [],
  education: [],
  experience: [],
  projects: [],
  certifications: [],
  languages: [],
  professional_links: {
    linkedin: "",
    github: "",
    portfolio: "",
  },
  job_preferences: {
    preferred_roles: "",
    preferred_locations: "",
    work_mode: "Any",
    employment_type: "Any",
    expected_salary: "",
  },
};

const lines = (items) =>
  (items || [])
    .map((item) =>
      typeof item === "string"
        ? item
        : item.details || item.name || item.title || ""
    )
    .join("\n");

const records = (value) =>
  value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((details) => ({ details }));

function Section({ icon: Icon, title, description, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="mb-4 flex items-start gap-3">
        <div className="rounded-xl bg-sky-100 p-2 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
          <Icon size={20} />
        </div>

        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white">
            {title}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {description}
          </p>
        </div>
      </div>

      {children}
    </section>
  );
}

function Field({ label, value, onChange, placeholder = "", type = "text" }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </span>

      <input
        type={type}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 dark:border-slate-600 dark:bg-slate-900 dark:text-white dark:focus:ring-sky-900"
      />
    </label>
  );
}

function Area({ label, value, onChange, placeholder = "" }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </span>

      <textarea
        rows={4}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 dark:border-slate-600 dark:bg-slate-900 dark:text-white dark:focus:ring-sky-900"
      />
    </label>
  );
}

export default function MyProfile() {
  const [form, setForm] = useState(empty);

  // Keep editable text as strings while typing.
  const [skillsText, setSkillsText] = useState("");
  const [languagesText, setLanguagesText] = useState("");

  const [educationText, setEducationText] = useState("");
  const [experienceText, setExperienceText] = useState("");
  const [projectsText, setProjectsText] = useState("");
  const [certificationsText, setCertificationsText] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      try {
        const { data } = await api.get("/candidates/me");

        if (!active) return;

        const profile = {
          ...empty,
          ...data,
          professional_links: {
            ...empty.professional_links,
            ...(data.professional_links || {}),
          },
          job_preferences: {
            ...empty.job_preferences,
            ...(data.job_preferences || {}),
          },
        };

        setForm(profile);
        setSkillsText((profile.skills || []).join(", "));
        setLanguagesText((profile.languages || []).join("\n"));
        setEducationText(lines(profile.education));
        setExperienceText(lines(profile.experience));
        setProjectsText(lines(profile.projects));
        setCertificationsText(lines(profile.certifications));
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.detail || "Could not load your profile."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProfile();

    return () => {
      active = false;
    };
  }, []);

  const update = (key, value) => {
    setForm((old) => ({ ...old, [key]: value }));
  };

  const updateNested = (key, field, value) => {
    setForm((old) => ({
      ...old,
      [key]: {
        ...old[key],
        [field]: value,
      },
    }));
  };

  const completion = useMemo(() => {
    const checks = [
      form.full_name,
      form.phone,
      form.location,
      form.headline,
      form.professional_summary,
      skillsText.trim(),
      educationText.trim(),
      projectsText.trim(),
      form.professional_links.linkedin || form.professional_links.github,
      form.job_preferences.preferred_roles,
    ];

    return Math.round(
      (checks.filter(Boolean).length / checks.length) * 100
    );
  }, [form, skillsText, educationText, projectsText]);

  const save = async (event) => {
    event.preventDefault();

    setSaving(true);
    setMessage("");
    setError("");

    const payload = {
      ...form,
      email: undefined,

      // Convert editable text to API arrays only when saving.
      skills: skillsText
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),

      languages: languagesText
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean),

      education: records(educationText),
      experience: records(experienceText),
      projects: records(projectsText),
      certifications: records(certificationsText),
    };

    try {
      const { data } = await api.put("/candidates/me", payload);

      setForm((old) => ({
        ...old,
        ...data,
        professional_links: {
          ...old.professional_links,
          ...(data.professional_links || {}),
        },
        job_preferences: {
          ...old.job_preferences,
          ...(data.job_preferences || {}),
        },
      }));

      setMessage("Your professional profile has been saved successfully.");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to save your profile. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="min-w-0 flex-1 bg-slate-50 p-4 dark:bg-slate-900 md:p-8">
        {loading ? (
          <div className="flex min-h-[70vh] items-center justify-center text-slate-500">
            <LoaderCircle className="mr-2 animate-spin" />
            Loading profile...
          </div>
        ) : (
          <div className="mx-auto max-w-5xl">
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wider text-sky-600">
                  Candidate workspace
                </p>

                <h1 className="mt-1 text-3xl font-bold text-slate-900 dark:text-white">
                  My Professional Profile
                </h1>

                <p className="mt-1 text-slate-500 dark:text-slate-400">
                  Build a profile that helps recruiters understand your
                  experience and potential.
                </p>
              </div>

              <button
                type="submit"
                form="candidate-profile-form"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-3 font-semibold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60"
              >
                <Save size={18} />
                {saving ? "Saving..." : "Save Profile"}
              </button>
            </div>

            <div className="mb-6 rounded-2xl border border-sky-100 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
              <div className="mb-2 flex justify-between">
                <span className="font-semibold text-slate-800 dark:text-white">
                  Profile completeness
                </span>
                <strong className="text-sky-600">{completion}%</strong>
              </div>

              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-violet-500 transition-all"
                  style={{ width: `${completion}%` }}
                />
              </div>

              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Complete more sections to make your profile more useful to
                recruiters.
              </p>
            </div>

            {message && (
              <div className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                {message}
              </div>
            )}

            {error && (
              <div className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
                {error}
              </div>
            )}

            <form
              id="candidate-profile-form"
              onSubmit={save}
              className="space-y-5"
            >
              <Section
                icon={UserRound}
                title="Personal information"
                description="Your contact details and professional headline."
              >
                <div className="grid gap-4 md:grid-cols-2">
                  <Field
                    label="Full name"
                    value={form.full_name}
                    onChange={(v) => update("full_name", v)}
                  />

                  <Field
                    label="Email address"
                    value={form.email}
                    onChange={() => {}}
                  />

                  <Field
                    label="Phone number"
                    value={form.phone}
                    onChange={(v) => update("phone", v)}
                  />

                  <Field
                    label="Location"
                    value={form.location}
                    onChange={(v) => update("location", v)}
                    placeholder="City, State"
                  />

                  <div className="md:col-span-2">
                    <Field
                      label="Professional headline"
                      value={form.headline}
                      onChange={(v) => update("headline", v)}
                      placeholder="Computer Science Student | Java & AI/ML Enthusiast"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <Area
                      label="Professional summary"
                      value={form.professional_summary}
                      onChange={(v) => update("professional_summary", v)}
                      placeholder="Introduce yourself, your strengths, career interests and goals..."
                    />
                  </div>
                </div>
              </Section>

              <Section
                icon={GraduationCap}
                title="Education"
                description="Add your degrees, institutions and academic achievements."
              >
                <Area
                  label="Education records (one entry per line)"
                  value={educationText}
                  onChange={setEducationText}
                  placeholder={"B.Tech Computer Science, Institute name, 2024-2028, CGPA 9.3\nIntermediate MPC, College name, 2022-2024, 97.9%"}
                />
              </Section>

              <Section
                icon={Code2}
                title="Skills & languages"
                description="List technical skills, tools and languages you know."
              >
                <div className="grid gap-4 md:grid-cols-2">
                  <Area
                    label="Skills (comma separated)"
                    value={skillsText}
                    onChange={setSkillsText}
                    placeholder="Java, Python, SQL, React, Machine Learning"
                  />

                  <Area
                    label="Languages (one per line)"
                    value={languagesText}
                    onChange={setLanguagesText}
                    placeholder={"English\nTelugu\nHindi"}
                  />
                </div>
              </Section>

              <Section
                icon={BriefcaseBusiness}
                title="Work experience"
                description="Internships, jobs and relevant professional experience."
              >
                <Area
                  label="Experience (one entry per line)"
                  value={experienceText}
                  onChange={setExperienceText}
                  placeholder="Java Development Intern, Cognifyz Technologies, Apr-May 2026"
                />
              </Section>

              <Section
                icon={Code2}
                title="Projects"
                description="Showcase projects that demonstrate your abilities."
              >
                <Area
                  label="Projects (one entry per line)"
                  value={projectsText}
                  onChange={setProjectsText}
                  placeholder="HireFlow - Recruitment platform using React, FastAPI and MySQL"
                />
              </Section>

              <Section
                icon={Award}
                title="Certifications"
                description="Courses, certifications and professional achievements."
              >
                <Area
                  label="Certifications (one entry per line)"
                  value={certificationsText}
                  onChange={setCertificationsText}
                  placeholder={"Programming in Java - NPTEL\nAzure Fundamentals - Microsoft"}
                />
              </Section>

              <Section
                icon={LinkIcon}
                title="Professional links"
                description="Help recruiters find your professional work online."
              >
                <div className="grid gap-4 md:grid-cols-2">
                  <Field
                    label="LinkedIn URL"
                    value={form.professional_links.linkedin}
                    onChange={(v) =>
                      updateNested("professional_links", "linkedin", v)
                    }
                    placeholder="https://linkedin.com/in/..."
                  />

                  <Field
                    label="GitHub URL"
                    value={form.professional_links.github}
                    onChange={(v) =>
                      updateNested("professional_links", "github", v)
                    }
                    placeholder="https://github.com/..."
                  />

                  <Field
                    label="Portfolio URL"
                    value={form.professional_links.portfolio}
                    onChange={(v) =>
                      updateNested("professional_links", "portfolio", v)
                    }
                    placeholder="https://..."
                  />
                </div>
              </Section>

              <Section
                icon={Target}
                title="Job preferences"
                description="Tell recruiters what opportunities you are looking for."
              >
                <div className="grid gap-4 md:grid-cols-2">
                  <Field
                    label="Preferred job roles"
                    value={form.job_preferences.preferred_roles}
                    onChange={(v) =>
                      updateNested("job_preferences", "preferred_roles", v)
                    }
                    placeholder="Java Developer, AI/ML Engineer"
                  />

                  <Field
                    label="Preferred locations"
                    value={form.job_preferences.preferred_locations}
                    onChange={(v) =>
                      updateNested("job_preferences", "preferred_locations", v)
                    }
                    placeholder="Hyderabad, Bengaluru, Remote"
                  />

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Work mode
                    </span>
                    <select
                      value={form.job_preferences.work_mode}
                      onChange={(e) =>
                        updateNested("job_preferences", "work_mode", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                    >
                      {["Any", "On-site", "Hybrid", "Remote"].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Employment type
                    </span>
                    <select
                      value={form.job_preferences.employment_type}
                      onChange={(e) =>
                        updateNested("job_preferences", "employment_type", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                    >
                      {["Any", "Full-time", "Part-time", "Internship", "Contract"].map(
                        (x) => (
                          <option key={x}>{x}</option>
                        )
                      )}
                    </select>
                  </label>

                  <Field
                    label="Expected salary (optional)"
                    value={form.job_preferences.expected_salary}
                    onChange={(v) =>
                      updateNested("job_preferences", "expected_salary", v)
                    }
                    placeholder="e.g. Negotiable"
                  />
                </div>
              </Section>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-6 py-3 font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                >
                  <Save size={18} />
                  {saving ? "Saving..." : "Save Profile"}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
