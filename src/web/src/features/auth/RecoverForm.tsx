"use client";

import { useState, type FormEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { AuthApiError, requestPasswordReset } from "./api";
import AuthFormShell from "./AuthFormShell";
import FormAlert from "./FormAlert";

export default function RecoverForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (caught) {
      setError(
        caught instanceof AuthApiError ? caught.message : "Could not send the email. Try again.",
      );
      setPending(false);
    }
  }

  if (sent) {
    return (
      <AuthFormShell
        title="Check your email"
        intro="If an account uses that address, a reset link is on the way. It works for one hour."
      >
        <Typography>
          <Link href="/login">Back to log in</Link>
        </Typography>
      </AuthFormShell>
    );
  }

  return (
    <AuthFormShell title="Reset your password" intro="We will email you a link to choose a new one.">
      <Box component="form" method="post" onSubmit={handleSubmit} noValidate>
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          fullWidth
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          margin="normal"
          disabled={pending}
        />
        <FormAlert message={error} />
        <Button type="submit" variant="contained" color="primary" fullWidth disabled={pending} sx={{ mt: 3 }}>
          {pending ? "Sending…" : "Send reset link"}
        </Button>
        <Typography variant="body2" sx={{ mt: 2, textAlign: "center" }}>
          <Link href="/login">Back to log in</Link>
        </Typography>
      </Box>
    </AuthFormShell>
  );
}
