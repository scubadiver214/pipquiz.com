"use client";

import Box from "@mui/material/Box";

/**
 * Where a form says what went wrong. The element stays mounted while empty, so a screen
 * reader announces the first message when it appears. The message is words, with a mark
 * and a tint beside it, so it never depends on colour alone.
 */
export default function FormAlert({ message }: { message: string | null }) {
  return (
    <Box
      role="alert"
      sx={
        message
          ? {
              mt: 2,
              p: 1.5,
              borderRadius: 2,
              border: "1px solid rgba(153, 27, 27, 0.35)",
              bgcolor: "rgba(153, 27, 27, 0.05)",
              color: "#7F1D1D",
              display: "flex",
              gap: 1.25,
              alignItems: "flex-start",
              fontSize: "0.9375rem",
              lineHeight: 1.5,
            }
          : undefined
      }
    >
      {message ? (
        <>
          <Box
            component="span"
            aria-hidden="true"
            sx={{
              flex: "none",
              width: 22,
              height: 22,
              borderRadius: "50%",
              bgcolor: "#991B1B",
              color: "#FFFFFF",
              fontWeight: 700,
              fontSize: "0.875rem",
              lineHeight: "22px",
              textAlign: "center",
            }}
          >
            !
          </Box>
          <span>{message}</span>
        </>
      ) : null}
    </Box>
  );
}
