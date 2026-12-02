import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./global.css";
import App from "./App.tsx";

import { renderApplication } from "./bootstrap";
const root = createRoot(document.getElementById("root")!);
void renderApplication(node => root.render(node),
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);
