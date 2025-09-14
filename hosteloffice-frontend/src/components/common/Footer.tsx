import React from "react";

const Footer: React.FC = () => {
  return (
    <footer className="bg-dark text-light mt-auto py-3">
      <div className="container-fluid text-center small">
        © {new Date().getFullYear()} Hostel Management System. All rights reserved.
      </div>
    </footer>
  );
};

export default Footer;
