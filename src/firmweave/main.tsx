import "../configure-validation";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import Firmweave from "./Firmweave";
import "./firmweave.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Firmweave />
  </StrictMode>,
);
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/sw.js").catch(() => {});
}
