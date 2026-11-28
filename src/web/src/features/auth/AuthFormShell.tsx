"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";

/**
 * Shared chrome for the login and register cards. Keeps a narrow centred column so
 * the form reads top-to-bottom at 390px and does not stretch at 1280px.
 */
export default function AuthFormShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <Box sx={{ display: "flex", justifyContent: "center", py: { xs: 4, md: 8 } }}>
      <Paper
        elevation={0}
        sx={{
          width: "100%",
          maxWidth: 480,
          p: { xs: 3, md: 4 },
          borderRadius: "var(--pq-radius-card)",
          border: "1px solid rgba(22, 22, 31, 0.08)",
          boxShadow: "0 24px 48px rgba(22, 22, 31, 0.08)",
        }}
      >
        {/* Smaller than the marketing h2, so "Create your account" stays on one line in this card. */}
        <Typography
          variant="h2"
          component="h1"
          sx={{ mb: 1, fontSize: "clamp(1.75rem, 1.4rem + 1.2vw, 2.25rem)", lineHeight: 1.25 }}
        >
          {title}
        </Typography>
        <Typography sx={{ color: "text.secondary", mb: 3 }}>{intro}</Typography>
        {children}
      </Paper>
    </Box>
  );
}
