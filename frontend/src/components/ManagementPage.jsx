
import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, X, RefreshCw } from "lucide-react";

import api from "../services/api";
import Sidebar from "./Sidebar";

function getErrorMessage(err) {
  const detail = err.response?.data?.detail;

  if (!detail) {
    return err.message || "Something went wrong. Please try again.";
  }

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail.map(item => {
      const location = Array.isArray(item.loc)
        ? item.loc.join(" → ")
        : "Field";

      return `${location}: ${item.msg || "Invalid value"}`;
    }).join("\n");
  }

  return JSON.stringify(detail, null, 2);
}

export default function ManagementPage({ config }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({});
  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get(config.endpoint);

      const data = response.data;

      setItems(
        Array.isArray(data)
          ? data
          : data.items || data.results || []
      );

    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [config.endpoint]);

  const openCreate = () => {
    setEditingId(null);

    const initialValues = {};

    config.fields.forEach(field => {
      initialValues[field.name] = field.defaultValue ?? "";
    });

    setForm(initialValues);
    setError("");
    setShowForm(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);

    const values = {};

    config.fields.forEach(field => {
      const value = item[field.name];

      values[field.name] = Array.isArray(value)
        ? value.join(", ")
        : value ?? "";
    });

    setForm(values);
    setError("");
    setShowForm(true);
  };

  const handleChange = (name, value) => {
    setForm(previous => ({
      ...previous,
      [name]: value
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError("");

    try {
      const payload = {};

      config.fields.forEach(field => {
        let value = form[field.name];

        if (field.type === "number") {
          value = value === "" ? null : Number(value);
        }

        if (field.type === "skills") {
          value = value
            ? value.split(",").map(skill => skill.trim()).filter(Boolean)
            : [];
        }

        payload[field.name] = value;
      });

      // Include recruiter ID when creating or updating a job.
      if (config.recruiterId) {
        payload.recruiter_id = config.recruiterId;
      }

      if (editingId !== null) {
        await api.put(
          `${config.endpoint}${editingId}`,
          payload
        );
      } else {
        await api.post(
          config.endpoint,
          payload
        );
      }

      setShowForm(false);
      setEditingId(null);

      await loadData();

    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    const confirmed = window.confirm(
      `Delete/withdraw this ${config.singular}?`
    );

    if (!confirmed) return;

    setError("");

    try {
      await api.delete(`${config.endpoint}${item.id}`);

      await loadData();

    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const displayValue = (value) => {
    if (value === null || value === undefined) {
      return "—";
    }

    if (Array.isArray(value)) {
      return value.join(", ");
    }

    if (typeof value === "object") {
      return JSON.stringify(value);
    }

    return String(value);
  };

  return (
    <div className="min-h-screen flex bg-slate-100">

      <Sidebar />

      <main className="flex-1 p-8 min-w-0">

        {/* Page heading */}
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">

          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              {config.title}
            </h1>

            <p className="text-slate-500 mt-2">
              Manage your HireFlow {config.title.toLowerCase()}.
            </p>
          </div>

          <div className="flex gap-2">

            <button
              onClick={loadData}
              className="bg-white border p-3 rounded-xl hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw size={18} />
            </button>

            <button
              onClick={openCreate}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-3 rounded-xl hover:bg-indigo-700"
            >
              <Plus size={18} />
              Add {config.singular}
            </button>

          </div>
        </div>

        {/* Error display */}
        {error && (
          <pre className="bg-red-50 text-red-700 p-4 rounded-xl mb-5 text-sm whitespace-pre-wrap overflow-x-auto">
            {error}
          </pre>
        )}

        {/* Records table */}
        <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">

          {loading ? (
            <p className="p-8 text-slate-500">
              Loading records...
            </p>
          ) : (

            <table className="w-full text-left min-w-[650px]">

              <thead className="bg-slate-50">
                <tr>

                  {config.columns.map(column => (
                    <th
                      key={column.name}
                      className="p-4 text-sm text-slate-500"
                    >
                      {column.label}
                    </th>
                  ))}

                  <th className="p-4 text-sm text-slate-500">
                    Actions
                  </th>

                </tr>
              </thead>

              <tbody>

                {items.map(item => (
                  <tr
                    key={item.id}
                    className="border-t hover:bg-slate-50"
                  >

                    {config.columns.map(column => (
                      <td
                        key={column.name}
                        className="p-4 text-sm"
                      >
                        {displayValue(item[column.name])}
                      </td>
                    ))}

                    <td className="p-4">

                      <div className="flex gap-3">

                        <button
                          onClick={() => openEdit(item)}
                          className="text-indigo-600"
                          title="Edit"
                        >
                          <Pencil size={18} />
                        </button>

                        <button
                          onClick={() => handleDelete(item)}
                          className="text-red-500"
                          title="Delete or withdraw"
                        >
                          <Trash2 size={18} />
                        </button>

                      </div>

                    </td>
                  </tr>
                ))}

                {items.length === 0 && (
                  <tr>
                    <td
                      colSpan={config.columns.length + 1}
                      className="p-10 text-center text-slate-400"
                    >
                      No {config.title.toLowerCase()} found.
                    </td>
                  </tr>
                )}

              </tbody>

            </table>

          )}

        </div>

        {/* Create / Edit modal */}
        {showForm && (

          <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">

            <div className="bg-white rounded-2xl p-7 w-full max-w-xl max-h-[90vh] overflow-y-auto">

              <div className="flex justify-between items-center mb-6">

                <h2 className="text-xl font-bold">
                  {editingId !== null ? "Edit" : "Add"} {config.singular}
                </h2>

                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                >
                  <X />
                </button>

              </div>

              <form
                onSubmit={handleSave}
                className="space-y-4"
              >

                {config.fields.map(field => (

                  <div key={field.name}>

                    <label className="block text-sm font-medium mb-2">
                      {field.label}
                    </label>

                    {field.type === "select" ? (

                      <select
                        required={field.required !== false}
                        value={form[field.name] ?? ""}
                        onChange={e =>
                          handleChange(field.name, e.target.value)
                        }
                        className="w-full border rounded-xl px-4 py-3"
                      >

                        <option value="">
                          Select {field.label}
                        </option>

                        {(field.options || []).map(option => (
                          <option
                            key={option.value}
                            value={option.value}
                          >
                            {option.label}
                          </option>
                        ))}

                      </select>

                    ) : field.type === "textarea" ? (

                      <textarea
                        required={field.required !== false}
                        value={form[field.name] ?? ""}
                        onChange={e =>
                          handleChange(field.name, e.target.value)
                        }
                        className="w-full border rounded-xl px-4 py-3 min-h-28"
                      />

                    ) : (

                      <input
                        type={
                          field.type === "skills"
                            ? "text"
                            : field.type
                        }
                        required={field.required !== false}
                        step={
                          field.type === "number"
                            ? "0.1"
                            : undefined
                        }
                        value={form[field.name] ?? ""}
                        onChange={e =>
                          handleChange(field.name, e.target.value)
                        }
                        placeholder={
                          field.type === "skills"
                            ? "Python, Java, SQL"
                            : ""
                        }
                        className="w-full border rounded-xl px-4 py-3"
                      />

                    )}

                  </div>

                ))}

                {error && (
                  <pre className="text-red-600 text-sm whitespace-pre-wrap bg-red-50 p-3 rounded-lg overflow-x-auto">
                    {error}
                  </pre>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId !== null
                      ? "Update"
                      : "Create"
                  }
                </button>

              </form>

            </div>

          </div>

        )}

      </main>

    </div>
  );
}
