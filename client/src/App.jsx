import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { AppLayout, GuestOnly } from "./components/Guards";
import Landing from "./pages/Landing";
import { Login, Register } from "./pages/Auth";
import NotFound from "./pages/NotFound";

// Signed-in screens load on demand; the landing page stays light.
const Reports = lazy(() => import("./pages/Reports"));
const NewAnalysis = lazy(() => import("./pages/NewAnalysis"));
const ReportView = lazy(() => import("./pages/ReportView"));
const Settings = lazy(() => import("./pages/Settings"));

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="checking" />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route element={<GuestOnly />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>
          <Route element={<AppLayout />}>
            <Route path="/reports" element={<Reports />} />
            <Route path="/reports/new" element={<NewAnalysis />} />
            <Route path="/reports/:id" element={<ReportView />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
