import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import Landing from "./pages/Landing.jsx";
import AppShell from "./components/AppShell.jsx";
import Copilot from "./pages/Copilot.jsx";
import KnowledgeGraph from "./pages/KnowledgeGraph.jsx";
import Compliance from "./pages/Compliance.jsx";
import Ingestion from "./pages/Ingestion.jsx";
import { getToken } from "./api/client.js";

function PageTransition({ children }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
      {children}
    </motion.div>
  );
}

function RequireAuth({ children }) {
  const hasToken = Boolean(getToken());
  if (!hasToken) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PageTransition><Landing /></PageTransition>} />
        <Route
          path="/app"
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="copilot" replace />} />
          <Route path="copilot" element={<PageTransition><Copilot /></PageTransition>} />
          <Route path="graph" element={<PageTransition><KnowledgeGraph /></PageTransition>} />
          <Route path="compliance" element={<PageTransition><Compliance /></PageTransition>} />
          <Route path="ingestion" element={<PageTransition><Ingestion /></PageTransition>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}
