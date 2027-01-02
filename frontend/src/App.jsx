
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import { AuthProvider, useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import AdminDashboard from "./pages/AdminDashboard";
import CandidateDashboard from "./pages/CandidateDashboard";
import CandidateResumes from "./pages/CandidateResumes";
import Settings from "./pages/Settings";
import Candidates from "./pages/Candidates";
import Jobs from "./pages/jobs";
import Applications from "./pages/Applications";
import Interviews from "./pages/Interviews";
import Notifications from "./pages/Notifications";
import Recruiters from "./pages/Recruiters";
import MyProfile from "./pages/MyProfile";
import ResumeRanking from "./pages/ResumeRanking";
import ApplicantDetails from "./pages/ApplicantDetails";
import CompanyProfile from "./pages/CompanyProfile";
import JobRecommendations from "./pages/JobRecommendations";

function ComingSoon({ title }) {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2">This module is being implemented.</p>
    </div>
  );
}

function RoleDashboard() {
  const { user } = useAuth();
  const role = user?.role?.toLowerCase();

  if (role === "recruiter") return <Dashboard />;
  if (role === "admin") return <AdminDashboard />;
  if (role === "candidate") return <CandidateDashboard />;

  return <Navigate to="/login" replace />;
}

function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="p-8">Loading HireFlow...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to="/dashboard" replace />;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Common Protected Routes */}
      <Route
        element={
          <ProtectedRoute
            allowedRoles={["admin", "recruiter", "candidate"]}
          />
        }
      >
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/dashboard" element={<RoleDashboard />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/applications" element={<Applications />} />
        <Route path="/interviews" element={<Interviews />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/settings" element={<Settings />} />
      </Route>

      {/* Admin Routes */}
      <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
        <Route path="/recruiters" element={<Recruiters />} />
        <Route path="/candidates" element={<Candidates />} />
        <Route
          path="/email-logs"
          element={<ComingSoon title="Email Logs" />}
        />
      </Route>

      {/* Recruiter Routes */}
      <Route element={<ProtectedRoute allowedRoles={["recruiter"]} />}>
        <Route path="/company-profile" element={<CompanyProfile />} />
        <Route path="/resume-ranking" element={<ResumeRanking />} />
        <Route
          path="/applicants/:applicationId"
          element={<ApplicantDetails />}
        />
      </Route>

      {/* Candidate Routes */}
      <Route element={<ProtectedRoute allowedRoles={["candidate"]} />}>
        <Route path="/profile" element={<MyProfile />} />
        <Route path="/resumes" element={<CandidateResumes />} />

        {/* AI Job Recommendations */}
        <Route
          path="/job-recommendations"
          element={<JobRecommendations />}
        />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
