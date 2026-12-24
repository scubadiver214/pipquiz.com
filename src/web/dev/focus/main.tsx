import { StrictMode, useEffect, useReducer, useRef } from "react";
import { createRoot } from "react-dom/client";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../../src/theme";
import "../../src/components/nori/design.css";
import SiteNav from "../../src/components/SiteNav";
import { label } from "../../src/features/reports/model";
import { family, initial, resume, type Family } from "./family";
import Parent from "./Parent";
import Child from "./Child";
import styles from "./demo.module.css";

const key = "pipquiz.synthetic.star-watch.v2";
function restore(): Family {
  const saved = sessionStorage.getItem(key);
  return saved ? resume(JSON.parse(saved)) : initial;
}

function Demo() {
  const [state, dispatch] = useReducer(family, undefined, restore);
  const main = useRef<HTMLElement>(null);
  const { screen } = state;
  const running = screen.page === "child" && ["practice", "round", "freePractice"].includes(screen.step);
  const parent = screen.page !== "signup" && screen.page !== "child";
  useEffect(() => {
    sessionStorage.setItem(key, JSON.stringify(state));
  }, [state]);
  useEffect(() => {
    if (!running) main.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [screen, running]);

  return (
    <>
      {!running && <header className={styles.header}>
        <div className={styles.bar}>
          <span>Private demo · Adult testing only</span>
          <span>{label(state.day)}</span>
        </div>
        {parent && <div className={styles.nav} onClickCapture={event => {
          const link = (event.target as Element).closest("a");
          if (link) {
            event.preventDefault();
            dispatch({ type: "parent", page: link.hash === "#focus" ? "focus" : "account" });
          }
        }}>
          <span role="img" aria-label="PipQuiz" className={styles.logo} />
          <SiteNav links={[{ href: "#focus", label: "Focus & Growth" }]}
            cta={{ href: "#account", label: "Account" }} />
        </div>}
      </header>}
      <main className={styles.main} tabIndex={-1} ref={main}>
        {screen.page === "child"
          ? <Child key={screen.id} state={state} screen={screen} dispatch={dispatch} />
          : <Parent state={state} dispatch={dispatch} />}
      </main>
      {parent && <footer className={styles.footer}>
        <span>Only this tab remembers the demo. No account or email is created.</span>
        <button onClick={() => dispatch({ type: "reset" })}>Reset fictional family</button>
      </footer>}
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode><ThemeProvider theme={theme}><CssBaseline /><Demo /></ThemeProvider></StrictMode>,
);
