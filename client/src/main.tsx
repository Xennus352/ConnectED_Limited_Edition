import { createRoot } from "react-dom/client";

import "./styles/main.css";
import AppRouter from "./router";
import AppProviders from "./providers";

createRoot(document.getElementById("root")!).render(
  <AppProviders>
    <AppRouter />
  </AppProviders>
);
