import styles from "./info.module.css";
import type { ReactNode } from "react";
import Paper from "@mui/material/Paper";

export default function InfoPage({ children }: { children: ReactNode }) {
  return (
    <Paper
      component="article"
      className={styles.article}
      elevation={0}
      sx={{
        maxWidth: 800,
        mx: "auto",
        mt: { xs: 4, md: 7 },
        p: { xs: 3, sm: 5, md: 7 },
        borderRadius: "var(--pq-radius-card)",
        boxShadow: "0 18px 40px rgba(56, 84, 105, 0.08)",
        color: "text.secondary",
        fontSize: { xs: "1.0625rem", sm: "1.125rem" },
        "& h1": { typography: "h1", fontSize: { xs: "2.25rem", sm: "3.25rem" }, m: 0 },
        "& h2": { typography: "h3", fontSize: "1.5rem", mt: 4, mb: 0 },
        "& p": { mt: 2, mb: 0 },
        "& h2 + p": { mt: 1 },
        "& a": { color: "#4e38c1", fontWeight: 700, textUnderlineOffset: "0.2em" },
      }}
    >
      {children}
    </Paper>
  );
}
