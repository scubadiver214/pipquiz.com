import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import theme from "@/theme";
import "@/components/nori/design.css";
import AngleLesson from "./AngleLesson";
import styles from "./preview.module.css";

function Preview() {
  const [reset, setReset] = useState(0);
  return (
    <main className={styles.preview}>
      <header>
        <span>PipQuiz</span> <strong>Shape Studio</strong>
        <button onClick={() => setReset(reset + 1)}>Start over</button>
      </header>
      <AngleLesson key={reset} />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Preview />
    </ThemeProvider>
  </StrictMode>,
);
