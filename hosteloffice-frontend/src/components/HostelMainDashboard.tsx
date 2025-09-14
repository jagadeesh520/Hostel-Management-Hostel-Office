import React, { useEffect, useState, type JSX } from "react";
import { API_BASE_URL } from "../config";
import { useNavigate } from "react-router-dom";

type Summary = {
  uploadsPending?: number;
  uploadsTotal?: number;
  attendanceTodayPresent?: number;
  attendanceTodayTotal?: number;
  billingDueCount?: number;
  billingTotalDue?: number;
};

export default function HostelMainDashboard(): JSX.Element {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [userData] = useState({
    name: "Hostel Admin",
    role: "Administrator",
  });

  const navigate = useNavigate();

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/api/hostel/summary`);
        if (res.ok) {
          setSummary(await res.json());
        } else {
          setSummary({});
        }
      } catch {
        setSummary({});
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleLogout = () => {
    console.log("User logged out");
  };

  return (
    <div
      className="d-flex flex-column min-vh-100"
      style={{
        background: "linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)",
        fontFamily: "'Inter', 'Segoe UI', sans-serif",
      }}
    >
      {/* Header */}
      <header className="bg-white shadow-sm py-3">
        <div className="container-fluid">
          <div className="d-flex justify-content-between align-items-center">
            <div className="d-flex align-items-center">
              <div
                className="bg-primary rounded-circle d-flex align-items-center justify-content-center me-3"
                style={{ width: "42px", height: "42px" }}
              >
                <svg
                  width="20"
                  height="20"
                  fill="currentColor"
                  viewBox="0 0 16 16"
                >
                  <path d="M14.763.075A.5.5 0 0 1 15 .5v15a.5.5 0 0 1-.5.5h-3a.5.5 0 0 1-.5-.5V14h-1v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V10H.5a.5.5 0 0 1-.5-.5v-3a.5.5 0 0 1 .5-.5H2V.5A.5.5 0 0 1 2.5 0h5.511a.5.5 0 0 1 .488.121l5.512 6.178a.5.5 0 0 1 .152.348V.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v15a.5.5 0 0 1-.5.5h-13a.5.5 0 0 1-.5-.5V10h-.5a.5.5 0 0 1-.5-.5v-3a.5.5 0 0 1 .5-.5H2V.5A.5.5 0 0 1 2.5 0h5.511a.5.5 0 0 1 .488.121l5.512 6.178a.5.5 0 0 1 .152.348V.5a.5.5 0 0 1 .5-.5h1z" />
                </svg>
              </div>
              <div>
                <h4 className="fw-bold mb-0 text-dark">Hostel Management</h4>
                <small className="text-muted">Dashboard</small>
              </div>
            </div>

            <div className="d-flex align-items-center">
              <div className="dropdown">
                <button
                  className="btn btn-link text-dark text-decoration-none dropdown-toggle d-flex align-items-center"
                  type="button"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                >
                  <div
                    className="bg-light rounded-circle d-flex align-items-center justify-content-center me-2"
                    style={{ width: "38px", height: "38px" }}
                  >
                    <svg
                      width="20"
                      height="20"
                      fill="currentColor"
                      viewBox="0 0 16 16"
                    >
                      <path d="M11 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
                      <path
                        fillRule="evenodd"
                        d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8zm8-7a7 7 0 0 0-5.468 11.37C3.242 11.226 4.805 10 8 10s4.757 1.225 5.468 2.37A7 7 0 0 0 8 1z"
                      />
                    </svg>
                  </div>
                  <div className="text-start d-none d-md-block">
                    <div className="fw-medium">{userData.name}</div>
                    <small className="text-muted">{userData.role}</small>
                  </div>
                </button>
                <ul className="dropdown-menu dropdown-menu-end shadow">
                  <li>
                    <a className="dropdown-item" href="#">
                      <svg
                        width="16"
                        height="16"
                        fill="currentColor"
                        viewBox="0 0 16 16"
                        className="me-2"
                      >
                        <path d="M11 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
                        <path
                          fillRule="evenodd"
                          d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8zm8-7a7 7 0 0 0-5.468 11.37C3.242 11.226 4.805 10 8 10s4.757 1.225 5.468 2.37A7 7 0 0 0 8 1z"
                        />
                      </svg>
                      Profile
                    </a>
                  </li>
                  <li>
                    <a className="dropdown-item" href="#">
                      <svg
                        width="16"
                        height="16"
                        fill="currentColor"
                        viewBox="0 0 16 16"
                        className="me-2"
                      >
                        <path d="M8 4.754a3.246 3.246 0 1 0 0 6.492 3.246 3.246 0 0 0 0-6.492zM5.754 8a2.246 2.246 0 1 1 4.492 0 2.246 2.246 0 0 1-4.492 0z" />
                        <path d="M9.796 1.343c-.527-1.79-3.065-1.79-3.592 0l-.094.319a.873.873 0 0 1-1.255.52l-.292-.16c-1.64-.892-3.433.902-2.54 2.541l.159.292a.873.873 0 0 1-.52 1.255l-.319.094c-1.79.527-1.79 3.065 0 3.592l.319.094a.873.873 0 0 1 .52 1.255l-.16.292c-.892 1.64.901 3.434 2.541 2.54l.292-.159a.873.873 0 0 1 1.255.52l.094.319c.527 1.79 3.065 1.79 3.592 0l.094-.319a.873.873 0 0 1 1.255-.52l.292.16c1.64.893 3.434-.902 2.54-2.541l-.159-.292a.873.873 0 0 1 .52-1.255l.319-.094c1.79-.527 1.79-3.065 0-3.592l-.319-.094a.873.873 0 0 1-.52-1.255l.16-.292c.893-1.64-.902-3.433-2.541-2.54l-.292.159a.873.873 0 0 1-1.255-.52l-.094-.319zm-2.633.283c.246-.835 1.428-.835 1.674 0l.094.319a1.873 1.873 0 0 0 2.693 1.115l.291-.16c.764-.415 1.6.42 1.184 1.185l-.159.292a1.873 1.873 0 0 0 1.116 2.692l.318.094c.835.246.835 1.428 0 1.674l-.319.094a1.873 1.873 0 0 0-1.115 2.693l.16.291c.415.764-.42 1.6-1.185 1.184l-.291-.159a1.873 1.873 0 0 0-2.693 1.116l-.094.318c-.246.835-1.428.835-1.674 0l-.094-.319a1.873 1.873 0 0 0-2.692-1.115l-.292.16c-.764.415-1.6-.42-1.184-1.185l.159-.291A1.873 1.873 0 0 0 1.945 8.93l-.319-.094c-.835-.246-.835-1.428 0-1.674l.319-.094A1.873 1.873 0 0 0 3.06 4.377l-.16-.292c-.415-.764.42-1.6 1.185-1.184l.292.159a1.873 1.873 0 0 0 2.692-1.115l.094-.319z" />
                      </svg>
                      Settings
                    </a>
                  </li>
                  <li>
                    <hr className="dropdown-divider" />
                  </li>
                  <li>
                    <button
                      className="dropdown-item text-danger"
                      onClick={handleLogout}
                    >
                      <svg
                        width="16"
                        height="16"
                        fill="currentColor"
                        viewBox="0 0 16 16"
                        className="me-2"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 12.5a.5.5 0 0 1-.5.5h-8a.5.5 0 0 1-.5-.5v-9a.5.5 0 0 1 .5-.5h8a.5.5 0 0 1 .5.5v2a.5.5 0 0 0 1 0v-2A1.5 1.5 0 0 0 9.5 2h-8A1.5 1.5 0 0 0 0 3.5v9A1.5 1.5 0 0 0 1.5 14h8a1.5 1.5 0 0 0 1.5-1.5v-2a.5.5 0 0 0-1 0v2z"
                        />
                        <path
                          fillRule="evenodd"
                          d="M15.854 8.354a.5.5 0 0 0 0-.708l-3-3a.5.5 0 0 0-.708.708L14.293 7.5H5.5a.5.5 0 0 0 0 1h8.793l-2.147 2.146a.5.5 0 0 0 .708.708l3-3z"
                        />
                      </svg>
                      Logout
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container-fluid flex-grow-1 py-4">
        <div className="row">
          <div className="col-12">
            <h3 className="fw-bold text-dark mb-0">Dashboard</h3>
            <p className="text-muted">Manage hostel operations</p>
          </div>
        </div>

        <div className="row g-4 mt-2">
          {/* Student Uploads Card */}
          <div className="col-xl-3 col-lg-4 col-md-6">
            <div
              className="card h-100 border-0 shadow-sm dashboard-card"
              onClick={() => navigate("/hostel/uploads")}
            >
              <div className="card-body text-center p-4">
                <div className="bg-primary bg-opacity-10 p-3 rounded-circle d-inline-flex mb-3">
                  <svg
                    width="32"
                    height="32"
                    fill="currentColor"
                    viewBox="0 0 16 16"
                  >
                    <path d="M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5z" />
                    <path d="M7.646 1.146a.5.5 0 0 1 .708 0l3 3a.5.5 0 0 1-.708.708L8.5 2.707V11.5a.5.5 0 0 1-1 0V2.707L5.354 4.854a.5.5 0 1 1-.708-.708l3-3z" />
                  </svg>
                </div>
                <h5 className="card-title text-primary mb-2">
                  Student Uploads
                </h5>
                <div className="fs-3 fw-bold text-dark mb-1">
                  {loading ? (
                    <div
                      className="spinner-border spinner-border-sm text-primary"
                      role="status"
                    >
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  ) : (
                    summary?.uploadsPending ?? 0
                  )}
                </div>
                <p className="text-muted small mb-0">Pending Approvals</p>
              </div>
            </div>
          </div>

          {/* Attendance Card */}
          <div className="col-xl-3 col-lg-4 col-md-6">
            <div
              className="card h-100 border-0 shadow-sm dashboard-card"
              onClick={() => navigate("/hostel/attendance")}
            >
              <div className="card-body text-center p-4">
                <div className="bg-success bg-opacity-10 p-3 rounded-circle d-inline-flex mb-3">
                  <svg
                    width="32"
                    height="32"
                    fill="currentColor"
                    viewBox="0 0 16 16"
                  >
                    <path d="M3.5 0a.5.5 0 0 1 .5.5V1h8V.5a.5.5 0 0 1 1 0V1h1a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2h1V.5a.5.5 0 0 1 .5-.5zM1 4v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V4H1z" />
                    <path d="M8 7a.5.5 0 0 1 .5.5V9H10a.5.5 0 0 1 0 1H8.5v1.5a.5.5 0 0 1-1 0V10H6a.5.5 0 0 1 0-1h1.5V7.5A.5.5 0 0 1 8 7z" />
                  </svg>
                </div>
                <h5 className="card-title text-success mb-2">Attendance</h5>
                <div className="fs-3 fw-bold text-dark mb-1">
                  {loading ? (
                    <div
                      className="spinner-border spinner-border-sm text-success"
                      role="status"
                    >
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  ) : (
                    summary?.attendanceTodayPresent ?? 0
                  )}
                </div>
                <p className="text-muted small mb-0">Present Today</p>
              </div>
            </div>
          </div>

          {/* Billing Card */}
          <div className="col-xl-3 col-lg-4 col-md-6">
            <div
              className="card h-100 border-0 shadow-sm dashboard-card"
              onClick={() => navigate("/hostel/billing")}
            >
              <div className="card-body text-center p-4">
                <div className="bg-danger bg-opacity-10 p-3 rounded-circle d-inline-flex mb-3">
                  <svg
                    width="32"
                    height="32"
                    fill="currentColor"
                    viewBox="0 0 16 16"
                  >
                    <path d="M0 4a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H1a1 1 0 0 1-1-1V4zm3 0a2 2 0 0 1-2 2v4a2 2 0 0 1 2 2h10a2 2 0 0 1 2-2V6a2 2 0 0 1-2-2H3z" />
                    <path d="M8 8a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm0 1a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" />
                  </svg>
                </div>
                <h5 className="card-title text-danger mb-2">Billing</h5>
                <div className="fs-3 fw-bold text-dark mb-1">
                  {loading ? (
                    <div
                      className="spinner-border spinner-border-sm text-danger"
                      role="status"
                    >
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  ) : (
                    summary?.billingDueCount ?? 0
                  )}
                </div>
                <p className="text-muted small mb-0">Payments Due</p>
              </div>
            </div>
          </div>

          {/* Dues Card */}
          <div className="col-xl-3 col-lg-4 col-md-6">
            <div
              className="card h-100 border-0 shadow-sm dashboard-card"
              onClick={() => navigate("/hostel/dues")}
            >
              <div className="card-body text-center p-4">
                <div className="bg-warning bg-opacity-10 p-3 rounded-circle d-inline-flex mb-3">
                  <svg
                    width="32"
                    height="32"
                    fill="currentColor"
                    viewBox="0 0 16 16"
                  >
                    <path d="M8 3.5a.5.5 0 0 0-1 0V9a.5.5 0 0 0 .252.434l3.5 2a.5.5 0 0 0 .496-.868L8 8.71V3.5z" />
                    <path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16zm7-8A7 7 0 1 1 1 8a7 7 0 0 1 14 0z" />
                  </svg>
                </div>
                <h5 className="card-title text-warning mb-2">Dues</h5>
                <div className="fs-3 fw-bold text-dark mb-1">
                  {loading ? (
                    <div
                      className="spinner-border spinner-border-sm text-warning"
                      role="status"
                    >
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  ) : (
                    summary?.billingDueCount ?? 0
                  )}
                </div>
                <p className="text-muted small mb-0">Pending Dues</p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-dark text-white py-3 mt-auto">
        <div className="container-fluid">
          <div className="row align-items-center">
            <div className="col-md-6">
              <p className="mb-0 small">
                © 2023 Hostel Management System. All rights reserved.
              </p>
            </div>
            <div className="col-md-6 text-md-end">
              <a
                href="#"
                className="text-white text-decoration-none small me-3"
              >
                Privacy
              </a>
              <a
                href="#"
                className="text-white text-decoration-none small me-3"
              >
                Terms
              </a>
              <a href="#" className="text-white text-decoration-none small">
                Support
              </a>
            </div>
          </div>
        </div>
      </footer>

      <style>{`
        .dashboard-card {
          cursor: pointer;
          transition: all 0.2s ease;
          border-radius: 16px;
        }
        .dashboard-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 0.5rem 1.5rem rgba(0,0,0,0.1) !important;
        }
        .dropdown-item:hover {
          background-color: #f8f9fa;
        }
        body {
          font-family: 'Inter', 'Segoe UI', sans-serif;
        }
      `}</style>
    </div>
  );
}
