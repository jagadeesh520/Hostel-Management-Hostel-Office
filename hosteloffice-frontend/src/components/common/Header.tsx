import React from "react";
import { useNavigate } from "react-router-dom";
import { FaHome } from "react-icons/fa";

interface HeaderProps {
  title: string;        // page title (e.g., "Attendance Report")
  icon?: React.ReactNode; // optional left icon
  showHomeButton?: boolean; // toggle home button
}

const Header: React.FC<HeaderProps> = ({ title, icon, showHomeButton = true }) => {
  const navigate = useNavigate();

  return (
    <header
      className="py-3"
      style={{
        background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
        boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
      }}
    >
      <div className="container-fluid d-flex justify-content-between align-items-center">
        <div className="d-flex align-items-center text-white">
          {icon && <span className="me-2">{icon}</span>}
          <h1 className="h5 mb-0 fw-bold">{title}</h1>
        </div>

        {showHomeButton && (
          <button
            className="btn btn-light btn-sm d-flex align-items-center"
            onClick={() => navigate("/hostel/dashboard")}
          >
            <FaHome className="me-2" /> Home
          </button>
        )}
      </div>
    </header>
  );
};

export default Header;
