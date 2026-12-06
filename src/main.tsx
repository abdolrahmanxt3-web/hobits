import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/el-messiri/500.css";
import "@fontsource/el-messiri/700.css";
import "@fontsource/tajawal/400.css";
import "@fontsource/tajawal/500.css";
import "@fontsource/tajawal/700.css";
import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/400-italic.css";
import "@fontsource/playfair-display/700.css";
import "./styles.css";
import App from "./App";

// Ask the browser to keep this app's data permanently (not cleared when disk space runs low).
navigator.storage?.persist?.();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
