import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Root } from "./Root.tsx";
import "./styles/global.css";

const root = document.getElementById("app");
if (!root) throw new Error("The page has no place for the app");
createRoot(root).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
