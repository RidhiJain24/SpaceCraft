import { Suspense, lazy, useEffect } from "react";
import { createBrowserRouter, Outlet, RouterProvider, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { RealtimeProvider } from "./context/RealtimeContext";
import ProtectedRoute, { PublicOnlyRoute } from "./components/routing/RouteGuards";
import PageLoader from "./components/ui/PageLoader";
import LandingPage from "./pages/LandingPage";
import RegisterPage from "./pages/RegisterPage";
import LoginPage from "./pages/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";

// Keep the landing and auth pages in the initial bundle; heavier workspace
// routes (floor-plan canvas, 3D models, design editor) load on demand.
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const DesignPage = lazy(() => import("./pages/DesignPage"));
const MyModelsPage = lazy(() => import("./pages/MyModelsPage"));
const FloorPlansPage = lazy(() => import("./pages/FloorPlansPage"));
const FloorPlanWorkspace = lazy(() => import("./floorplan/FloorPlanWorkspace"));
const PlanRoomEditor = lazy(() => import("./floorplan/PlanRoomEditor"));

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }
  }, [pathname, hash]);

  return null;
}

function RootLayout() {
  return (
    <AuthProvider>
      <RealtimeProvider>
        <ScrollToTop />
        <Suspense fallback={<PageLoader label="Opening your studio…" />}>
          <Outlet />
        </Suspense>
      </RealtimeProvider>
    </AuthProvider>
  );
}

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: "/", element: <LandingPage /> },
      {
        path: "/register",
        element: (
          <PublicOnlyRoute>
            <RegisterPage />
          </PublicOnlyRoute>
        ),
      },
      {
        path: "/login",
        element: (
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        ),
      },
      {
        path: "/dashboard",
        element: (
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/designs/:id",
        element: (
          <ProtectedRoute>
            <DesignPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/floor-plans",
        element: (
          <ProtectedRoute>
            <FloorPlansPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/floor-plans/:id",
        element: (
          <ProtectedRoute>
            <FloorPlanWorkspace />
          </ProtectedRoute>
        ),
      },
      {
        path: "/floor-plans/:id/rooms/:roomId",
        element: (
          <ProtectedRoute>
            <PlanRoomEditor />
          </ProtectedRoute>
        ),
      },
      {
        path: "/models",
        element: (
          <ProtectedRoute>
            <MyModelsPage />
          </ProtectedRoute>
        ),
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
