
import { useEffect, useState } from "react";
import {
  Bell,
  RefreshCw,
  Search,
  Eye,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
} from "lucide-react";

import api from "../services/api";
import Sidebar from "../components/Sidebar";

export default function Notifications() {
  const [logs, setLogs] = useState([]);
  const [status, setStatus] = useState("");
  const [interviewId, setInterviewId] = useState("");
  const [selectedLog, setSelectedLog] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    setLoading(true);
    setError("");

    try {
      const params = {};

      if (status) {
        params.notification_status = status;
      }

      if (interviewId.trim()) {
        params.interview_id = Number(interviewId);
      }

      const response = await api.get("/notification-logs/", {
        params,
      });

      setLogs(Array.isArray(response.data) ? response.data : []);
      setSelectedLog(null);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Failed to load notification history."
      );
    } finally {
      setLoading(false);
    }
  };

  const viewDetails = async (id) => {
    setError("");

    try {
      const response = await api.get(`/notification-logs/${id}`);
      setSelectedLog(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Failed to load notification details."
      );
    }
  };

  const getStatusStyle = (value) => {
    switch (value) {
      case "sent":
        return "bg-emerald-100 text-emerald-700";
      case "failed":
        return "bg-red-100 text-red-700";
      case "pending":
        return "bg-amber-100 text-amber-700";
      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  const getStatusIcon = (value) => {
    switch (value) {
      case "sent":
        return <CheckCircle size={16} />;
      case "failed":
        return <XCircle size={16} />;
      case "pending":
        return <Clock size={16} />;
      default:
        return <AlertCircle size={16} />;
    }
  };

  const formatDate = (value) => {
    if (!value) return "N/A";

    return new Date(value).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const sentCount = logs.filter(
    (item) => item.notification_status === "sent"
  ).length;

  const failedCount = logs.filter(
    (item) => item.notification_status === "failed"
  ).length;

  const pendingCount = logs.filter(
    (item) => item.notification_status === "pending"
  ).length;

  return (
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar />

      <main className="flex-1 p-8">
        <div className="flex justify-between items-center flex-wrap gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              Notification History
            </h1>
            <p className="text-slate-500 mt-2">
              Monitor interview notification delivery and automation events.
            </p>
          </div>

          <Bell size={38} className="text-indigo-600" />
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-6">
            {error}
          </div>
        )}

        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <div className="flex justify-between items-center">
              <p className="text-slate-500">Sent</p>
              <CheckCircle className="text-emerald-600" />
            </div>
            <h2 className="text-3xl font-bold mt-3 text-emerald-600">
              {sentCount}
            </h2>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <div className="flex justify-between items-center">
              <p className="text-slate-500">Pending</p>
              <Clock className="text-amber-600" />
            </div>
            <h2 className="text-3xl font-bold mt-3 text-amber-600">
              {pendingCount}
            </h2>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <div className="flex justify-between items-center">
              <p className="text-slate-500">Failed</p>
              <XCircle className="text-red-600" />
            </div>
            <h2 className="text-3xl font-bold mt-3 text-red-600">
              {failedCount}
            </h2>
          </div>
        </div>

        {/* Filters */}
        <section className="bg-white rounded-2xl shadow-sm p-6 mb-8">
          <h2 className="text-lg font-semibold mb-4">
            Filter Notifications
          </h2>

          <div className="flex flex-wrap gap-3">
            <input
              type="number"
              min="1"
              placeholder="Interview ID"
              value={interviewId}
              onChange={(e) => setInterviewId(e.target.value)}
              className="border rounded-xl px-4 py-3 flex-1 min-w-40"
            />

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="border rounded-xl px-4 py-3 flex-1 min-w-40"
            >
              <option value="">All statuses</option>
              <option value="sent">Sent</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>

            <button
              onClick={loadLogs}
              disabled={loading}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-xl flex items-center gap-2 disabled:opacity-50"
            >
              <Search size={18} />
              Apply Filters
            </button>

            <button
              onClick={() => {
                setStatus("");
                setInterviewId("");
                setTimeout(() => {
                  setStatus("");
                  setInterviewId("");
                  api.get("/notification-logs/")
                    .then((response) => {
                      setLogs(response.data);
                      setSelectedLog(null);
                    })
                    .catch(() => setError("Failed to refresh notifications."));
                }, 0);
              }}
              className="bg-slate-800 hover:bg-slate-900 text-white px-5 py-3 rounded-xl flex items-center gap-2"
            >
              <RefreshCw size={18} />
              Reset
            </button>
          </div>
        </section>

        {/* Notification Table */}
        <section className="bg-white rounded-2xl shadow-sm p-6 mb-8">
          <div className="flex justify-between items-center mb-5">
            <h2 className="text-xl font-bold">
              Notification Logs ({logs.length})
            </h2>

            <button
              onClick={loadLogs}
              disabled={loading}
              className="text-indigo-600 flex items-center gap-2"
            >
              <RefreshCw size={17} />
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="text-center text-slate-500 py-10">
              Loading notifications...
            </p>
          ) : logs.length === 0 ? (
            <p className="text-center text-slate-500 py-10">
              No notification records found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b text-slate-500 text-sm">
                    <th className="p-3">ID</th>
                    <th className="p-3">Interview</th>
                    <th className="p-3">Event</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Attempts</th>
                    <th className="p-3">Created At</th>
                    <th className="p-3">Details</th>
                  </tr>
                </thead>

                <tbody>
                  {logs.map((log) => (
                    <tr
                      key={log.id}
                      className="border-b hover:bg-slate-50"
                    >
                      <td className="p-3 font-medium">{log.id}</td>

                      <td className="p-3">
                        #{log.interview_id}
                      </td>

                      <td className="p-3">
                        {log.event_type}
                      </td>

                      <td className="p-3">
                        <span
                          className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold ${getStatusStyle(
                            log.notification_status
                          )}`}
                        >
                          {getStatusIcon(log.notification_status)}
                          {log.notification_status}
                        </span>
                      </td>

                      <td className="p-3">{log.attempts}</td>

                      <td className="p-3 text-sm">
                        {formatDate(log.created_at)}
                      </td>

                      <td className="p-3">
                        <button
                          onClick={() => viewDetails(log.id)}
                          className="text-indigo-600 hover:text-indigo-800 flex items-center gap-2"
                        >
                          <Eye size={17} />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Individual Notification Details */}
        {selectedLog && (
          <section className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-bold mb-5">
              Notification #{selectedLog.id} Details
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {Object.entries(selectedLog).map(([key, value]) => (
                <div
                  key={key}
                  className="bg-slate-50 rounded-xl p-4"
                >
                  <p className="text-sm text-slate-500 mb-2">
                    {key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                  </p>

                  <pre className="whitespace-pre-wrap break-words text-sm text-slate-800">
                    {value === null || value === undefined
                      ? "N/A"
                      : String(value)}
                  </pre>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
