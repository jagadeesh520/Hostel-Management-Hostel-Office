import React, { useEffect, useState, useRef, type JSX } from "react";
import { API_BASE_URL } from "../config";
import { useNavigate } from "react-router-dom";
import { FaUserCircle, FaUser, FaCog, FaSignOutAlt } from "react-icons/fa";
import {
  FaUpload,
  FaClipboardCheck,
  FaFileInvoiceDollar,
  FaExclamationCircle,
} from "react-icons/fa";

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
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [userData] = useState({
    name: "Hostel Admin",
    role: "Administrator",
  });

  const navigate = useNavigate();

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // helper to read token from storage (localStorage preferred when "Remember me" used)
  const getStoredToken = (): string | null => {
    return localStorage.getItem("token") || sessionStorage.getItem("token");
  };

  // helper to produce Authorization headers when token exists
  const getAuthHeaders = (): Record<string, string> => {
    const token = getStoredToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/api/hostel/summary`, {
          headers: {
            "Content-Type": "application/json",
            ...getAuthHeaders(),
          },
        });
        if (res.ok) {
          setSummary(await res.json());
        } else {
          // If unauthorized, redirect to login
          if (res.status === 401 || res.status === 403) {
            // clear any stale tokens and send user to login
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            sessionStorage.removeItem("token");
            sessionStorage.removeItem("user");
            navigate("/", { replace: true });
            return;
          }
          setSummary({});
        }
      } catch {
        setSummary({});
      } finally {
        setLoading(false);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = async () => {
    try {
      const token = getStoredToken();

      // Optional: call backend logout/revoke endpoint if you have one.
      // This is safe to call even if the endpoint doesn't exist (we ignore non-OK).
      if (token) {
        try {
          await fetch(`${API_BASE_URL}/api/auth/logout`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          });
        } catch (e) {
          // ignore network errors for logout endpoint — we'll still clear client state
          console.warn("Logout request failed (ignored):", e);
        }
      }

      // Remove token and user from both storages (safe idempotent)
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      sessionStorage.removeItem("token");
      sessionStorage.removeItem("user");

      console.log("User logged out");
      // Redirect to login page
      navigate("/", { replace: true });
    } catch (err) {
      console.error("Logout error:", err);
      // still redirect and clear storage as fallback
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      sessionStorage.removeItem("token");
      sessionStorage.removeItem("user");
      navigate("/", { replace: true });
    }
  };

  const toggleDropdown = () => {
    setDropdownOpen(!dropdownOpen);
  };

  return (
    <div
      className="d-flex flex-column min-vh-100"
      style={{
        background: "linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)",
        fontFamily: "'Inter', 'Segoe UI', sans-serif",
      }}
    >
      <header
        className="py-3"
        style={{
          background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
          boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)",
        }}
      >
        <div className="container-fluid">
          <div className="d-flex justify-content-between align-items-center">
            <div className="d-flex align-items-center">
              <div
                className="bg-white rounded-circle d-flex align-items-center justify-content-center me-3"
                style={{
                  width: 42,
                  height: 42,
                  boxShadow: "0 2px 4px rgba(0,0,0,0.08)",
                }}
                aria-hidden
              >
                {/* simple icon for logo */}
                <FaUserCircle size={20} color="#667eea" />
              </div>
              <div>
                <h4 className="fw-bold mb-0 text-white">Hostel Management</h4>
                <small className="text-light opacity-75">Dashboard</small>
              </div>
            </div>

            <div className="d-flex align-items-center">
              <div className="me-3 text-end d-none d-md-block">
                <div className="fw-medium text-white">{userData.name}</div>
                <small className="text-light opacity-75">{userData.role}</small>
              </div>

              <div className="dropdown-container" ref={dropdownRef}>
                <button
                  className="btn btn-link text-white text-decoration-none dropdown-toggle d-flex align-items-center p-0"
                  type="button"
                  onClick={toggleDropdown}
                  aria-expanded={dropdownOpen}
                  style={{ background: "transparent" }}
                >
                  <div
                    className="bg-white bg-opacity-20 rounded-circle d-flex align-items-center justify-content-center me-2 border border-light border-opacity-25"
                    style={{
                      width: 38,
                      height: 38,
                      transition: "all 0.2s ease",
                    }}
                  >
                    {/* avatar icon */}
                    <FaUser size={18} color="white" />
                  </div>
                </button>

                {dropdownOpen && (
                  <div
                    className="dropdown-menu show shadow"
                    style={{
                      border: "none",
                      borderRadius: 12,
                      overflow: "hidden",
                      minWidth: 220,
                    }}
                  >
                    <div className="dropdown-item-text px-3 py-2 bg-light">
                      <div className="fw-medium text-dark">{userData.name}</div>
                      <small className="text-muted">{userData.role}</small>
                    </div>
                    <div className="dropdown-divider my-0" />
                    <button
                      className="dropdown-item d-flex align-items-center"
                      onClick={() => {
                        /* profile */
                      }}
                    >
                      <FaUser className="me-2" />
                      Profile
                    </button>
                    <button
                      className="dropdown-item d-flex align-items-center"
                      onClick={() => {
                        /* settings */
                      }}
                    >
                      <FaCog className="me-2" />
                      Settings
                    </button>
                    <div className="dropdown-divider" />
                    <button
                      className="dropdown-item d-flex align-items-center text-danger"
                      onClick={handleLogout}
                    >
                      <FaSignOutAlt className="me-2" />
                      Logout
                    </button>
                  </div>
                )}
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
              style={{ backgroundColor: "#eef2ff" }} // light indigo
            >
              <div className="card-body text-center p-4">
                <div className="bg-primary p-3 rounded-circle d-inline-flex mb-3 text-white">
                  <FaUpload size={28} />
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
              style={{ backgroundColor: "#ecfdf5" }} // light green
            >
              <div className="card-body text-center p-4">
                <div className="bg-success p-3 rounded-circle d-inline-flex mb-3 text-white">
                  <FaClipboardCheck size={28} />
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
              style={{ backgroundColor: "#fef2f2" }} // light red
            >
              <div className="card-body text-center p-4">
                <div className="bg-danger p-3 rounded-circle d-inline-flex mb-3 text-white">
                  <FaFileInvoiceDollar size={28} />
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
              style={{ backgroundColor: "#fffbeb" }} // light yellow
            >
              <div className="card-body text-center p-4">
                <div className="bg-warning p-3 rounded-circle d-inline-flex mb-3 text-white">
                  <FaExclamationCircle size={28} />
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
        .dropdown-container {
          position: relative;
        }
        .dropdown-menu {
          position: absolute;
          top: 100%;
          right: 0;
          z-index: 1000;
          display: none;
          min-width: 10rem;
          padding: 0.5rem 0;
          margin: 0.125rem 0 0;
          font-size: 1rem;
          color: #212529;
          text-align: left;
          list-style: none;
          background-color: #fff;
          background-clip: padding-box;
          border: 1px solid rgba(0,0,0,.15);
          border-radius: 0.375rem;
          box-shadow: 0 0.5rem 1rem rgba(0,0,0,.175);
        }
        .dropdown-menu.show {
          display: block;
        }
        .dropdown-divider {
          height: 0;
          margin: 0.5rem 0;
          overflow: hidden;
          border-top: 1px solid #e9ecef;
        }
        .dropdown-item {
          display: block;
          width: 100%;
          padding: 0.5rem 1rem;
          clear: both;
          font-weight: 400;
          color: #212529;
          text-align: inherit;
          text-decoration: none;
          white-space: nowrap;
          background-color: transparent;
          border: 0;
          cursor: pointer;
        }
        .dropdown-item-text {
          display: block;
          padding: 0.5rem 1rem;
          color: #212529;
        }
      `}</style>
    </div>
  );
}
