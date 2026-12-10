import React, { useEffect, useState } from "react";
import "./sidebar.css";
import "../components/shared/vendor-shared.css";
import logo from "../../Assests/logo/logo.svg";
import shortLogo from "../../Assests/logo/short_logo.svg";
import { useNavigate, useLocation } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Clock3,
  Menu,
  X,
  XCircle,
  Layers,
  Image,
  BookOpen,
  Package,
  LayoutDashboard,
  ShoppingCart,
  Wallet,
  Star,
  LifeBuoy,
  Settings,
  BarChart3,
  Tag,
} from "lucide-react";

const MENU_ITEMS = [
  { name: "Dashboard", icon: LayoutDashboard, path: "/vendor/dashboard" },
  {
    name: "Products",
    icon: Package,
    path: "/vendor/products",
    match: ["/vendor/products", "/vendor/new-product", "/vendor/edit-product"],
  },
  // { name: "Image Links", icon: Image, path: "/vendor/image-links" },
  { name: "Stock Management", icon: Layers, path: "/vendor/stock" },
  // { name: "Banners", icon: Image, path: "/vendor/banners" }, 
  { name: "Catalog", icon: BookOpen, path: "/vendor/catalog" },
  { name: "Orders", icon: ShoppingCart, path: "/vendor/orders", match: ["/vendor/orders", "/vendor/customers"] },
  { name: "Finance", icon: Wallet, path: "/vendor/finance", match: ["/vendor/finance"], soon: true },
  { name: "Ratings", icon: Star, path: "/vendor/ratings" },
  { name: "Analytics", icon: BarChart3, path: "/vendor/analytics" },
  { name: "Coupons", icon: Tag, path: "/vendor/coupons", soon: true },
];

const GENERAL_ITEMS = [
  { name: "Help & Support", icon: LifeBuoy, path: "/vendor/help-support" },
  { name: "Settings", icon: Settings, path: "/vendor/settings" },
];

function isItemActive(location, item) {
  if (item.match) {
    return item.match.some((prefix) => location.pathname.startsWith(prefix));
  }
  return location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
}

function getInitialSidebarCollapsed() {
  try {
    return localStorage.getItem("vendor:sidebar:collapsed") === "1";
  } catch {
    return false;
  }
}

if (typeof document !== "undefined") {
  document.documentElement.style.setProperty(
    "--sidebar-width",
    getInitialSidebarCollapsed() ? "72px" : "260px"
  );
}

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [itsverify, setitsverify] = useState(false);
  const [approvalStatus, setApprovalStatus] = useState("pending");
  const [rejectionReason, setRejectionReason] = useState("");
  const [collapsed, setCollapsed] = useState(getInitialSidebarCollapsed);
  const [menuOpen, setMenuOpen] = useState(false);

  const syncVerifyStatus = () => {
    try {
      const profile = JSON.parse(sessionStorage.getItem("profile") || "null");
      const status = String(profile?.approval_status || (profile?.verify ? "approved" : "pending")).toLowerCase();
      setitsverify(Boolean(profile?.verify) || status === "approved");
      setApprovalStatus(status);
      setRejectionReason(profile?.rejection_reason || "");
    } catch {
      setitsverify(false);
      setApprovalStatus("pending");
      setRejectionReason("");
    }
  };

  useEffect(() => {
    syncVerifyStatus();
    const onStorage = (event) => {
      if (!event.key || event.key === "profile") syncVerifyStatus();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("doctor-profile-updated", syncVerifyStatus);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("doctor-profile-updated", syncVerifyStatus);
    };
  }, [location.pathname]);

  useEffect(() => {
    // Size from commit 800a03c (HEAD~1): 260px / 72px
    const width = collapsed ? "72px" : "260px";
    document.documentElement.style.setProperty("--sidebar-width", width);
    try {
      localStorage.setItem("vendor:sidebar:collapsed", collapsed ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const goTo = (path) => {
    if (!path) return;
    setMenuOpen(false);
    navigate(path);
  };

  const renderMenu = (items) =>
    items.map((item) => {
      const isActive = isItemActive(location, item);
      const Icon = item.icon;

      return (
        <button
          key={item.name}
          type="button"
          className={`sidebar-item ${isActive ? "sidebar-item--active" : ""}`}
          onClick={() => goTo(item.path)}
          title={collapsed ? item.name : undefined}
          aria-current={isActive ? "page" : undefined}
        >
          <span className="sidebar-item__icon">
            <Icon size={18} strokeWidth={isActive ? 2.25 : 2} />
          </span>
          {(!collapsed || menuOpen) && (
            <span className="sidebar-item__label">
              {item.name}
              {item.soon && <span className="sidebar-item__soon">Soon</span>}
            </span>
          )}
        </button>
      );
    });

  return (
    <>
    <button
      type="button"
      className="nav-hamburger"
      aria-label={menuOpen ? "Close menu" : "Open menu"}
      aria-expanded={menuOpen}
      onClick={() => setMenuOpen((open) => !open)}
    >
      {menuOpen ? <X size={20} /> : <Menu size={20} />}
    </button>
    {menuOpen && (
      <button
        type="button"
        className="nav-backdrop"
        aria-label="Close menu"
        onClick={() => setMenuOpen(false)}
      />
    )}
    <aside className={`vendor-sidebar ${collapsed ? "vendor-sidebar--collapsed" : ""} ${menuOpen ? "vendor-sidebar--open" : ""}`} aria-label="Vendor navigation">
      <div className="vendor-sidebar__logo">
        <img src={collapsed && !menuOpen ? shortLogo : logo} alt="Ayurmuni" className="vendor-sidebar__logo-img" />
        <button
          type="button"
          className="vendor-sidebar__toggle ds-focus"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {itsverify ? (
        <nav className="vendor-sidebar__nav">
          <p className="vendor-sidebar__section">{(!collapsed || menuOpen) && "Menu"}</p>
          <div className="vendor-sidebar__group">{renderMenu(MENU_ITEMS)}</div>

          <p className="vendor-sidebar__section">{(!collapsed || menuOpen) && "General"}</p>
          <div className="vendor-sidebar__group">{renderMenu(GENERAL_ITEMS)}</div>
        </nav>
      ) : (
        <div className={`vendor-sidebar__pending ${approvalStatus === "rejected" || approvalStatus === "suspended" ? "vendor-sidebar__pending--blocked" : ""}`}>
          <div className="vendor-sidebar__pending-icon">
            {approvalStatus === "rejected" || approvalStatus === "suspended"
              ? <XCircle size={collapsed ? 24 : 32} />
              : <Clock3 size={collapsed ? 24 : 32} />}
          </div>
          {(!collapsed || menuOpen) && (
            <>
              <h3>
                {approvalStatus === "rejected"
                  ? "Rejected"
                  : approvalStatus === "suspended"
                    ? "Suspended"
                    : "Verification Pending"}
              </h3>
              <p>
                {approvalStatus === "rejected" || approvalStatus === "suspended"
                  ? (rejectionReason
                    ? `Your profile was ${approvalStatus}. Reason: ${rejectionReason}`
                    : approvalStatus === "suspended"
                      ? "Your profile is suspended."
                      : "Your profile was rejected by the AyurMuni verification team.")
                  : "Your profile is under review."}
              </p>
              <button type="button" onClick={() => goTo("/vendor/help-support")}>
                Contact Support
              </button>
            </>
          )}
        </div>
      )}
    </aside>
    </>
  );
};

export default Sidebar;
