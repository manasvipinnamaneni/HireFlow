
import { useEffect, useMemo, useState } from "react";

import {
  Search,
  RefreshCw,
  Eye,
  Ban,
  CheckCircle,
  Trash2,
  X,
  Users,
  UserCheck,
  UserX,
  MapPin,
  Mail,
  Phone
} from "lucide-react";

import api from "../services/api";
import Sidebar from "../components/Sidebar";


function getErrorMessage(err) {
  const detail = err.response?.data?.detail;

  if (!detail) {
    return err.message || "Something went wrong.";
  }

  if (typeof detail === "string") {
    return detail;
  }

  return JSON.stringify(detail, null, 2);
}


export default function Candidates() {

  const [candidates, setCandidates] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [processingId, setProcessingId] = useState(null);


  const loadCandidates = async () => {

    setLoading(true);
    setError("");

    try {

      const response = await api.get("/admin/candidates");

      setCandidates(
        Array.isArray(response.data) ? response.data : []
      );

    } catch (err) {

      setError(getErrorMessage(err));

    } finally {

      setLoading(false);

    }
  };


  useEffect(() => {
    loadCandidates();
  }, []);


  const filteredCandidates = useMemo(() => {

    const keyword = search.toLowerCase().trim();

    return candidates.filter(candidate => {

      const matchesSearch =
        !keyword ||
        candidate.full_name?.toLowerCase().includes(keyword) ||
        candidate.email?.toLowerCase().includes(keyword) ||
        candidate.location?.toLowerCase().includes(keyword);

      const matchesStatus =
        filter === "all" ||
        (filter === "active" && !candidate.is_blocked) ||
        (filter === "blocked" && candidate.is_blocked);

      return matchesSearch && matchesStatus;

    });

  }, [candidates, search, filter]);


  const activeCount = candidates.filter(
    candidate => !candidate.is_blocked
  ).length;

  const blockedCount = candidates.filter(
    candidate => candidate.is_blocked
  ).length;


  const handleBlockToggle = async (candidate) => {

    const action = candidate.is_blocked ? "unblock" : "block";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${candidate.full_name}?`
    );

    if (!confirmed) return;

    setProcessingId(candidate.id);
    setError("");

    try {

      await api.patch(
        `/admin/candidates/${candidate.id}/status`,
        {
          is_blocked: !candidate.is_blocked
        }
      );

      await loadCandidates();

      if (selectedCandidate?.id === candidate.id) {
        setSelectedCandidate(previous => ({
          ...previous,
          is_blocked: !previous.is_blocked
        }));
      }

    } catch (err) {

      setError(getErrorMessage(err));

    } finally {

      setProcessingId(null);

    }
  };


  const handleDelete = async (candidate) => {

    const confirmed = window.confirm(
      `Permanently delete ${candidate.full_name}? This action cannot be undone.`
    );

    if (!confirmed) return;

    setProcessingId(candidate.id);
    setError("");

    try {

      await api.delete(`/candidates/${candidate.id}`);

      setSelectedCandidate(null);

      await loadCandidates();

    } catch (err) {

      setError(getErrorMessage(err));

    } finally {

      setProcessingId(null);

    }
  };


  const formatDate = (value) => {

    if (!value) return "—";

    return new Date(value).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });

  };


  return (

    <div className="min-h-screen flex bg-slate-100">

      <Sidebar />

      <main className="flex-1 min-w-0 p-5 md:p-8">

        {/* Header */}

        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">

          <div>

            <h1 className="text-3xl font-bold text-slate-900">
              Candidate Management
            </h1>

            <p className="text-slate-500 mt-2">
              View, manage and monitor registered candidates.
            </p>

          </div>

          <button
            onClick={loadCandidates}
            disabled={loading}
            className="flex items-center gap-2 bg-white border px-4 py-3 rounded-xl hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={18} />
            Refresh
          </button>

        </div>


        {/* Statistics */}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">

          <StatCard
            title="Total Candidates"
            value={candidates.length}
            icon={<Users size={23} />}
            color="indigo"
          />

          <StatCard
            title="Active Candidates"
            value={activeCount}
            icon={<UserCheck size={23} />}
            color="emerald"
          />

          <StatCard
            title="Blocked Candidates"
            value={blockedCount}
            icon={<UserX size={23} />}
            color="red"
          />

        </div>


        {/* Error */}

        {error && (

          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6 whitespace-pre-wrap">
            {error}
          </div>

        )}


        {/* Search and filters */}

        <div className="bg-white p-5 rounded-2xl shadow-sm mb-6">

          <div className="flex flex-col lg:flex-row gap-4">

            <div className="relative flex-1">

              <Search
                size={19}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search by name, email or location..."
                className="w-full border rounded-xl pl-11 pr-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500"
              />

            </div>


            <div className="flex gap-2 flex-wrap">

              {["all", "active", "blocked"].map(status => (

                <button
                  key={status}
                  onClick={() => setFilter(status)}
                  className={`px-5 py-3 rounded-xl font-medium capitalize ${
                    filter === status
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {status}
                </button>

              ))}

            </div>

          </div>

        </div>


        {/* Candidate table */}

        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">

          <div className="p-5 border-b flex justify-between items-center">

            <h2 className="font-bold text-lg">
              Candidates ({filteredCandidates.length})
            </h2>

          </div>


          {loading ? (

            <div className="p-10 text-center text-slate-500">
              Loading candidates...
            </div>

          ) : (

            <div className="overflow-x-auto">

              <table className="w-full min-w-[850px] text-left">

                <thead className="bg-slate-50">

                  <tr>

                    <th className="p-4 text-sm text-slate-500">Candidate</th>
                    <th className="p-4 text-sm text-slate-500">Contact</th>
                    <th className="p-4 text-sm text-slate-500">Location</th>
                    <th className="p-4 text-sm text-slate-500">Registered</th>
                    <th className="p-4 text-sm text-slate-500">Status</th>
                    <th className="p-4 text-sm text-slate-500">Actions</th>

                  </tr>

                </thead>


                <tbody>

                  {filteredCandidates.map(candidate => (

                    <tr
                      key={candidate.id}
                      className="border-t hover:bg-slate-50"
                    >

                      <td className="p-4">

                        <div className="flex items-center gap-3">

                          <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                            {candidate.full_name?.charAt(0)?.toUpperCase() || "C"}
                          </div>

                          <div>

                            <p className="font-semibold text-slate-800">
                              {candidate.full_name}
                            </p>

                            <p className="text-xs text-slate-400">
                              ID: {candidate.id}
                            </p>

                          </div>

                        </div>

                      </td>


                      <td className="p-4 text-sm">

                        <p>{candidate.email}</p>

                        <p className="text-slate-400 mt-1">
                          {candidate.phone || "No phone"}
                        </p>

                      </td>


                      <td className="p-4 text-sm text-slate-600">
                        {candidate.location || "—"}
                      </td>


                      <td className="p-4 text-sm text-slate-600">
                        {formatDate(candidate.created_at)}
                      </td>


                      <td className="p-4">

                        <StatusBadge blocked={candidate.is_blocked} />

                      </td>


                      <td className="p-4">

                        <div className="flex items-center gap-3">

                          <button
                            onClick={() => setSelectedCandidate(candidate)}
                            className="text-indigo-600 hover:text-indigo-800"
                            title="View profile"
                          >
                            <Eye size={19} />
                          </button>


                          <button
                            onClick={() => handleBlockToggle(candidate)}
                            disabled={processingId === candidate.id}
                            className={
                              candidate.is_blocked
                                ? "text-emerald-600"
                                : "text-orange-500"
                            }
                            title={candidate.is_blocked ? "Unblock" : "Block"}
                          >

                            {candidate.is_blocked
                              ? <CheckCircle size={19} />
                              : <Ban size={19} />
                            }

                          </button>


                          <button
                            onClick={() => handleDelete(candidate)}
                            disabled={processingId === candidate.id}
                            className="text-red-500 hover:text-red-700"
                            title="Delete candidate"
                          >
                            <Trash2 size={19} />
                          </button>

                        </div>

                      </td>

                    </tr>

                  ))}


                  {filteredCandidates.length === 0 && (

                    <tr>

                      <td
                        colSpan="6"
                        className="p-12 text-center text-slate-400"
                      >
                        No candidates found.
                      </td>

                    </tr>

                  )}

                </tbody>

              </table>

            </div>

          )}

        </div>


        {/* Candidate profile modal */}

        {selectedCandidate && (

          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">

            <div className="bg-white rounded-2xl w-full max-w-lg p-7 max-h-[90vh] overflow-y-auto">

              <div className="flex justify-between items-center mb-6">

                <h2 className="text-xl font-bold">
                  Candidate Profile
                </h2>

                <button
                  onClick={() => setSelectedCandidate(null)}
                  className="text-slate-500 hover:text-slate-900"
                >
                  <X size={22} />
                </button>

              </div>


              <div className="flex items-center gap-4 mb-6">

                <div className="w-16 h-16 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-2xl font-bold">
                  {selectedCandidate.full_name?.charAt(0)?.toUpperCase() || "C"}
                </div>

                <div>

                  <h3 className="text-lg font-bold">
                    {selectedCandidate.full_name}
                  </h3>

                  <p className="text-sm text-slate-500">
                    Candidate ID: {selectedCandidate.id}
                  </p>

                  <StatusBadge blocked={selectedCandidate.is_blocked} />

                </div>

              </div>


              <div className="space-y-4">

                <ProfileItem
                  icon={<Mail size={18} />}
                  label="Email"
                  value={selectedCandidate.email}
                />

                <ProfileItem
                  icon={<Phone size={18} />}
                  label="Phone"
                  value={selectedCandidate.phone}
                />

                <ProfileItem
                  icon={<MapPin size={18} />}
                  label="Location"
                  value={selectedCandidate.location}
                />

                <ProfileItem
                  icon={<Users size={18} />}
                  label="Registration Date"
                  value={formatDate(selectedCandidate.created_at)}
                />

              </div>


              <div className="mt-6 space-y-5 border-t pt-5">
                <AdminProfileSection title="Professional headline" value={selectedCandidate.headline} />
                <AdminProfileSection title="Professional summary" value={selectedCandidate.professional_summary} />
                <AdminProfileSection title="Skills" value={selectedCandidate.skills} />
                <AdminProfileSection title="Education" value={selectedCandidate.education} />
                <AdminProfileSection title="Experience" value={selectedCandidate.experience} />
                <AdminProfileSection title="Projects" value={selectedCandidate.projects} />
                <AdminProfileSection title="Certifications" value={selectedCandidate.certifications} />
                <AdminProfileSection title="Languages" value={selectedCandidate.languages} />
                <AdminProfileSection title="Professional links" value={selectedCandidate.professional_links} />
                <AdminProfileSection title="Job preferences" value={selectedCandidate.job_preferences} />
              </div>

              <div className="flex flex-wrap gap-3 mt-8">

                <button
                  onClick={() => handleBlockToggle(selectedCandidate)}
                  disabled={processingId === selectedCandidate.id}
                  className={`flex-1 py-3 rounded-xl font-semibold text-white ${
                    selectedCandidate.is_blocked
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-orange-500 hover:bg-orange-600"
                  }`}
                >
                  {selectedCandidate.is_blocked ? "Unblock Candidate" : "Block Candidate"}
                </button>

                <button
                  onClick={() => setSelectedCandidate(null)}
                  className="px-6 py-3 rounded-xl border font-semibold"
                >
                  Close
                </button>

              </div>

            </div>

          </div>

        )}

      </main>

    </div>

  );

}


function StatCard({ title, value, icon, color }) {

  const colors = {
    indigo: "bg-indigo-100 text-indigo-600",
    emerald: "bg-emerald-100 text-emerald-600",
    red: "bg-red-100 text-red-600"
  };

  return (

    <div className="bg-white p-6 rounded-2xl shadow-sm">

      <div className="flex justify-between items-center">

        <div>

          <p className="text-sm text-slate-500">{title}</p>

          <h3 className="text-3xl font-bold mt-2">
            {value}
          </h3>

        </div>

        <div className={`p-4 rounded-xl ${colors[color]}`}>
          {icon}
        </div>

      </div>

    </div>

  );

}


function StatusBadge({ blocked }) {

  return (

    <span className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${
      blocked
        ? "bg-red-100 text-red-700"
        : "bg-emerald-100 text-emerald-700"
    }`}>
      {blocked ? "Blocked" : "Active"}
    </span>

  );

}


function ProfileItem({ icon, label, value }) {

  return (

    <div className="flex items-center gap-3 border-b pb-3">

      <div className="text-slate-400">
        {icon}
      </div>

      <div>

        <p className="text-xs text-slate-400">
          {label}
        </p>

        <p className="text-sm font-medium text-slate-800">
          {value || "Not provided"}
        </p>

      </div>

    </div>

  );

}


function AdminProfileSection({ title, value }) {
  const isEmpty = value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0) || (typeof value === "object" && !Array.isArray(value) && Object.values(value).every(v => v === null || v === undefined || v === ""));
  const entries = Array.isArray(value) ? value.map(item => typeof item === "string" ? item : item.details || item.description || item.name || item.title || JSON.stringify(item)) : null;
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold text-slate-800">{title}</h3>
      {isEmpty ? <p className="text-sm text-slate-400">Not provided</p> : entries ? <ul className="list-inside list-disc space-y-1 text-sm text-slate-700">{entries.map((entry, index) => <li key={index}>{entry}</li>)}</ul> : typeof value === "object" ? <div className="grid gap-2 sm:grid-cols-2">{Object.entries(value).map(([key, item]) => <div key={key}><p className="text-xs capitalize text-slate-500">{key.replaceAll("_", " ")}</p><p className="break-words text-sm text-slate-700">{item || "Not provided"}</p></div>)}</div> : <p className="whitespace-pre-wrap text-sm text-slate-700">{value}</p>}
    </section>
  );
}
