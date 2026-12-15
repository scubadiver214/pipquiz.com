"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { AuthApiError, resendVerificationEmail } from "./api";
import FormAlert from "./FormAlert";

const cardSx = {
  justifySelf: "center",
  width: "min(100%, 38rem)",
  textAlign: "center",
  p: { xs: 3, md: 4 },
  borderRadius: "var(--pq-radius-card)",
  border: "1px solid rgba(241, 95, 37, 0.35)",
  bgcolor: "rgba(241, 95, 37, 0.06)",
  boxShadow: "0 24px 48px rgba(22, 22, 31, 0.06)",
} as const;

/**
 * Shown on the account page until the parent has confirmed the address. `AccountSecurity`
 * renders it while `emailVerified` is false, so it is gone on the next load after the
 * parent confirms, in this tab or another.
 *
 * The result of "Send it again" is always words: a status line when the mail went out,
 * and the API's sentence when it did not, such as being asked to wait a minute.
 */
export default function VerifyEmailNotice({ email }: { email: string }) {
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleClick() {
    if (pending) return;
    setError(null);
    setNotice(null);
    setPending(true);
    try {
      await resendVerificationEmail();
      setNotice("A new confirmation email is on the way.");
    } catch (caught) {
      setError(
        caught instanceof AuthApiError ? caught.message : "Could not send the email. Try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Paper elevation={0} sx={cardSx}>
      <Typography variant="h3" component="h2" sx={{ mb: 1 }}>
        Confirm your email
      </Typography>
      <Typography sx={{ color: "text.secondary", mb: 1 }}>
        We sent a link to <strong>{email}</strong>. Open it and press the button to confirm.
      </Typography>
      <Typography sx={{ color: "text.secondary", mb: 2 }}>
        You will not be able to add a child profile until your email is confirmed.
      </Typography>
      <Button
        onClick={handleClick}
        variant="contained"
        color="primary"
        disabled={pending}
        sx={{ borderRadius: "var(--pq-radius-pill)" }}
      >
        {pending ? "Sending…" : "Send it again"}
      </Button>
      {notice ? (
        <Box
          role="status"
          aria-live="polite"
          sx={{ mt: 2, color: "secondary.main", fontSize: "0.9375rem" }}
        >
          {notice}
        </Box>
      ) : null}
      <FormAlert message={error} />
    </Paper>
  );
}
