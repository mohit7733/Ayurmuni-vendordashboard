import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { Suspense, lazy, useEffect, useState } from "react";
import { Toaster } from "react-hot-toast";
import "./App.css";
import "./Vendor_dashboard/components/shared/design-system.css";

// Shared Components
import Sidebar from "./Vendor_dashboard/Sidebar/sidebar";
import Header from "./Vendor_dashboard/Header/Header";
import { VendorHeaderActionsProvider } from "./Vendor_dashboard/providers/VendorHeaderActionsContext";
import ProtectedRoute from "./Vendor_dashboard/Auth/ProtectedRoute";
import { rememberReturnPath } from "./services/authSession";
import { allowPageLeave } from "./utils/pageLeave";
import RefreshWarning from "./common/RefreshWarning";
import DoctorSidebar from "./Doctor_dashboard/Sidebar/sidebar";
import DoctorAvailabilityCalendar2 from "./Doctor_dashboard/components/availability/DoctorAvailabilityCalendar/index";
import DoctorVideoCall from "./Doctor_dashboard/components/videocall/DoctorVideoCall";
import PatientVideoCallWeb from "./Doctor_dashboard/components/videocall/PatientVideoCallWeb";
import InventoryVault from "./Vendor_dashboard/Pages/Inventory/Inventory";
import AddProduct from "./Vendor_dashboard/Pages/Inventory/AddProduct";
import EditProduct from "./Vendor_dashboard/Pages/Inventory/editproduct";
import Messenger from "./Doctor_dashboard/components/messenger/messanger";
import DietPlanList from "./Doctor_dashboard/components/Diets/Diets";
import FloatingVideoWindow from "./Doctor_dashboard/components/videocall/FloatingVideoWindow";

const PrivacyPolicyPage = lazy(() => import("./policy/privacy"));
const TermsOfUsePage = lazy(() => import("./policy/termsofuse"));

// Doctor Pages
const DoctorDashboard = lazy(() => import("./Doctor_dashboard/components/dashboard/Dashboard"));
const DietPlanManager = lazy(() => import("./Doctor_dashboard/components/Diets/Editdiet"));
const BulkUploadDietPlans = lazy(() => import("./Doctor_dashboard/components/Diets/bulkupload"));
const DoDontsPage = lazy(() => import("./Doctor_dashboard/components/DoDonts/dodonts"));
const EditDoDonts = lazy(() => import("./Doctor_dashboard/components/DoDonts/EditDoDonts"));
const DoctorOnboarding = lazy(() => import("./Doctor_dashboard/components/onboarding/Onboarding"));
const AppointmentsPage = lazy(() => import("./Doctor_dashboard/components/Appointment/Appointment"));
const PatientManagement = lazy(() => import("./Doctor_dashboard/components/Patients/Patients"));
// const PatientDetailPage = lazy(() => import("./Doctor_dashboard/components/Patients/PatientDetailPage"));
const FinanceDashboard = lazy(() => import("./Doctor_dashboard/components/Finance/FinanceManagement"));
const DoctorReviewInsights = lazy(() => import("./Doctor_dashboard/components/Reviews/DoctorReviewInsights"));
const HelpSupport = lazy(() => import("./Doctor_dashboard/components/HelpSupport/HelpSupport"));
const DoctorProfile = lazy(() => import("./Doctor_dashboard/components/Profile/Profile"));
const AppointmentDetail = lazy(() => import("./Doctor_dashboard/components/Appointment/AppointmentDetails"));
const PanelDiscussionPage = lazy(() => import("./Doctor_dashboard/components/PanelDiscussion/PanelDiscussion"));
const PanelDiscussionDetails = lazy(() => import("./Doctor_dashboard/components/PanelDiscussion/PanelDiscussionDetails"));

// Lazy Loaded Vendor Pages
const Login = lazy(() => import("./Vendor_dashboard/Auth/Login"));
const Dashboard = lazy(() => import("./Vendor_dashboard/Pages/Dashboard/Dashboard"));
const Order = lazy(() => import("./Vendor_dashboard/Pages/Order/Order"));
const OrderDetail = lazy(() => import("./Vendor_dashboard/Pages/OrderDetail/OrderDetail"));
const Notification = lazy(() => import("./Vendor_dashboard/Pages/Notification/Notification"));
const VendorNotification = lazy(() => import("./Vendor_dashboard/Pages/Notification/VendorNotification"));
const VendorOnboarding = lazy(() => import("./Vendor_dashboard/Pages/onboarding/Onboarding"));
const VendorProfile = lazy(() => import("./Vendor_dashboard/Pages/Profile/Profile"));
const VendorStock = lazy(() => import("./Vendor_dashboard/Pages/Stock/Stock"));
const VendorBanners = lazy(() => import("./Vendor_dashboard/Pages/Banners/Banners"));
const VendorCatalog = lazy(() => import("./Vendor_dashboard/Pages/Catalog/Catalog"));
const VendorCategories = lazy(() => import("./Vendor_dashboard/Pages/Categories/Categories"));
const VendorBrands = lazy(() => import("./Vendor_dashboard/Pages/Brands/Brands"));
const VendorAnalytics = lazy(() => import("./Vendor_dashboard/Pages/Analytics/Analytics"));
const VendorHelpSupport = lazy(() => import("./Vendor_dashboard/Pages/HelpSupport/HelpSupport"));
const VendorRatings = lazy(() => import("./Vendor_dashboard/Pages/Ratings/Ratings"));
const ForgotPassword = lazy(() => import("./Vendor_dashboard/Auth/ForgotPassword"));
const ResetPassword = lazy(() => import("./Vendor_dashboard/Auth/ResetPassword"));
const Unauthorized = lazy(() => import("./Vendor_dashboard/Pages/Unauthorized/Unauthorized"));
const ProductDetail = lazy(() => import("./Vendor_dashboard/Pages/Inventory/ProductDetail/ProductDetail"));
const BulkUploadProducts = lazy(() => import("./Vendor_dashboard/Pages/Inventory/bulkUpdate"));
const UnavailableFeature = lazy(() => import("./Vendor_dashboard/Pages/Unavailable/UnavailableFeature"));
const CustomerDetail = lazy(() => import("./Vendor_dashboard/Pages/Customers/CustomerDetail"));
const VendorSettings = lazy(() => import("./Vendor_dashboard/Pages/Settings/Settings"));
const VendorImagesGeneration = lazy(() => import("./common/imagegeneration"));


const ComingSoonFinance = () => (
  <UnavailableFeature
    title="Finance"

    description="Earnings, settlements, and payouts will be available here."
    backendNote="Finance is coming soon. We'll enable this section once payout APIs are ready."
  />
);

const ComingSoonCoupons = () => (
  <UnavailableFeature
    title="Coupons"
    description="Create and manage discount codes for your store."
    backendNote="Coupons is coming soon. We'll enable this section once coupon APIs are ready."
  />
);

// Loader
const LoadingFallback = () => (
  <div className="loading-container">
    <div className="loading-spinner"></div>
    <p>Loading...</p>
  </div>
);

/** Logged-out visit to a dashboard URL: remember it, then send them to login. */
function RedirectToLogin() {
  const location = useLocation();
  rememberReturnPath(location.pathname, location.search);
  return <Navigate to="/login" replace />;
}

/** Redirects users who already completed onboarding away from onboarding pages */
function OnboardingRedirect() {
  useEffect(() => {
    try {
      const onboarding = JSON.parse(sessionStorage.getItem("profile") || "null");
      const role = sessionStorage.getItem("role");
      const hasCompletedProfile = Boolean(onboarding?.email?.trim());
      const path = window.location.pathname;

      if (hasCompletedProfile && (path === "/vendor/onboarding" || path === "/doctor/onboarding")) {
        allowPageLeave();
        window.location.replace(role === "doctor" ? "/doctor/dashboard" : "/vendor/dashboard");
      }
    } catch {
      // ignore malformed session storage
    }
  }, []);
  return null;
}

function App() {
  const token = sessionStorage.getItem("accessToken");
  const role = sessionStorage.getItem("role");
  const isdietitian = sessionStorage.getItem("profile") ? JSON.parse(sessionStorage.getItem("profile")).is_dietitian : false;

  const isAuthenticated = !!token;
  const [videodetails, setvideodetails] = useState({
    appointment: null,
    patient: null,
    showCall: false
  });
  const closeVideoCall = () => setvideodetails((current) => ({ ...current, showCall: false }));

  return (
    <>
      <RefreshWarning />
      <Toaster
        position="top-right"
        gutter={12}
        containerStyle={{ top: 16, right: 16 }}
        toastOptions={{
          style: {
            padding: "14px 16px",
            gap: "12px",
            borderRadius: "12px",
            background: "#ffffff",
            color: "#1f2937",
            fontSize: "14px",
            fontWeight: 500,
            lineHeight: 1.4,
            maxWidth: "380px",
            boxShadow: "0 10px 30px rgba(15, 23, 42, 0.12)",
          },
          success: {
            iconTheme: {
              primary: "#0D614E",
              secondary: "#ffffff",
            },
          },
        }}
      />
      <BrowserRouter>
        <OnboardingRedirect />
        {videodetails?.showCall && videodetails?.appointment && videodetails?.patient && (
          <FloatingVideoWindow onClose={closeVideoCall}>
            <DoctorVideoCall
              key={videodetails.appointment.id}
              embedded
              consultationId={videodetails.appointment.id}
              patientDetails={videodetails.patient}
              onCallEnd={closeVideoCall}
            />
          </FloatingVideoWindow>
        )}
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            {/* Reference route only — patient app integration is a separate repository */}
            <Route path="patvideocall/:token/:consultationId" element={<PatientVideoCallWeb />} />
            {/* PUBLIC ROUTES */}
            <Route path="/login" element={<Login />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms-conditions" element={<TermsOfUsePage />} />
            {/* Password reset is OTP-login only for now — keep these pages unrouted.
          <Route path="/login/forgot-password" element={<ForgotPassword />} />
          <Route path="/login/reset-password/:token?" element={<ResetPassword />} />
          */}
            <Route path="/unauthorized" element={<Unauthorized />} />

            {/* DOCTOR ROUTES */}
            {isAuthenticated && role === "doctor" && (
              <>
                <Route path="/doctor/onboarding" element={<DoctorOnboarding />} />
                <Route
                  path="/doctor"
                  element={
                    <ProtectedRoute>
                      <DoctorLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<DoctorDashboard />} />
                  <Route path="availability" element={<DoctorAvailabilityCalendar2 />} />
                  <Route path="appointments" element={<AppointmentsPage />} />
                  <Route path="appointments/:type/:appointmentId" element={<AppointmentDetail videodetails={setvideodetails} />} />
                  <Route path="patients" element={<PatientManagement />} />
                  {/* <Route path="patients/detail/:patientId" element={<PatientDetailPage />} /> */}
                  <Route path="patients/:type/:appointmentId" element={<AppointmentDetail videodetails={setvideodetails} />} />
                  <Route path="videocall/:consultationId" element={<DoctorVideoCall />} />
                  <Route path="messenger" element={<Messenger />} />
                  <Route path="messenger/:patientId" element={<Messenger />} />
                  <Route path="panel-discussion" element={<PanelDiscussionPage />} />
                  <Route path="panel-discussion/:discussionId" element={<PanelDiscussionDetails />} />

                  {
                    isdietitian && (
                      <>
                        <Route path="diets" element={<DietPlanList />} />
                        <Route path="add-diet" element={<DietPlanManager />} />
                        <Route path="edit-diet/:id" element={<DietPlanManager />} />
                        <Route path="bulk-upload-diets" element={<BulkUploadDietPlans />} />
                      </>
                    )
                  }
                  <Route path="do-donts" element={<DoDontsPage />} />
                  <Route path="do-donts/:id" element={<DoDontsPage />} />
                  <Route path="add-do-donts" element={<EditDoDonts />} />
                  <Route path="edit-do-donts/:id" element={<EditDoDonts />} />
                  <Route path="assessments" element={<Navigate to="/doctor/appointments" replace />} />
                  <Route path="earnings" element={<FinanceDashboard />} />
                  <Route path="reviews" element={<DoctorReviewInsights />} />
                  <Route path="help-support" element={<HelpSupport />} />
                  <Route path="Help-support" element={<Navigate to="/doctor/help-support" replace />} />
                  <Route path="notifications" element={<Notification />} />
                  <Route path="profile" element={<DoctorProfile />} />
                  <Route path="settings" element={<Navigate to="/doctor/profile" replace />} />
                </Route>
              </>
            )}

            {/* VENDOR ROUTES */}
            {isAuthenticated && role === "vendor" && (
              <>
                <Route path="/vendor/onboarding" element={<VendorOnboarding />} />
                <Route
                  path="/vendor"
                  element={
                    <ProtectedRoute>
                      <VendorLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<Dashboard />} />
                  <Route path="products" element={<InventoryVault />} />
                  <Route path="products/:id" element={<ProductDetail />} />
                  <Route path="stock" element={<VendorStock />} />
                  <Route path="banners" element={<VendorBanners />} />
                  <Route path="catalog" element={<VendorCatalog />} />
                  <Route path="categories" element={<VendorCategories />} />
                  <Route path="brands" element={<VendorBrands />} />
                  <Route path="new-product" element={<AddProduct />} />
                  <Route path="bulk-upload-products" element={<BulkUploadProducts />} />
                  <Route path="image-links" element={<VendorImagesGeneration />} />
                  <Route path="edit-product/:id" element={<EditProduct />} />
                  <Route path="orders" element={<Order />} />
                  <Route path="orders/:id" element={<OrderDetail />} />
                  <Route path="finance" element={<ComingSoonFinance />} />
                  <Route path="finance/wallet" element={<ComingSoonFinance />} />
                  <Route path="finance/settlements" element={<ComingSoonFinance />} />
                  <Route path="finance/withdrawals" element={<ComingSoonFinance />} />
                  <Route path="analytics" element={<VendorAnalytics />} />
                  <Route path="customers" element={<Navigate to="/vendor/orders?view=customers" replace />} />
                  <Route path="customers/:id" element={<CustomerDetail />} />
                  <Route path="coupons" element={<ComingSoonCoupons />} />
                  <Route path="ratings" element={<VendorRatings />} />
                  <Route path="help-support" element={<VendorHelpSupport />} />
                  <Route path="settings" element={<VendorSettings />} />
                  <Route path="profile" element={<VendorProfile />} />
                  <Route path="notifications" element={<VendorNotification />} />
                </Route>
              </>
            )}

            {/* REDIRECTS */}
            <Route
              path="/"
              element={
                isAuthenticated
                  ? <Navigate to={role === "vendor" ? "/vendor/dashboard" : "/doctor/dashboard"} replace />
                  : <Navigate to="/login" replace />
              }
            />

            <Route
              path="*"
              element={
                isAuthenticated
                  ? <Navigate to={"/" + role + "/dashboard"} replace />
                  : <RedirectToLogin />
              }
            />

          </Routes>
        </Suspense>
      </BrowserRouter>
    </>
  );
}

export default App;

function DoctorLayout() {
  return (
    <div className="doctor-layout">
      <DoctorSidebar />
      <div className="main-content">
        <Header />
        <div className="page-content">
          <Suspense fallback={<LoadingFallback />}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

function VendorLayout() {
  return (
    <VendorHeaderActionsProvider>
      <div className="vendor-layout">
        <Sidebar />
        <div className="main-content">
          <Header />
          <div className="page-content">
            <Suspense fallback={<LoadingFallback />}>
              <Outlet />
            </Suspense>
          </div>
        </div>
      </div>
    </VendorHeaderActionsProvider>
  );
}
