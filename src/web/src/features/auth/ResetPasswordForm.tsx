"use client";

import { useState, type FormEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { AuthApiError, resetPassword } from "./api";
import AuthFormShell from "./AuthFormShell";
import FormAlert from "./FormAlert";
import { leaveTo } from "./leaveTo";

/**
 * The form on `/reset-password`. Opening the link changes nothing. The parent chooses
 * a password and the form posts the token, so a mail scanner cannot reset the account.
 */
export default function ResetPasswordForm({ token }: { token: string | null }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || pending) return;
    setError(null);
    setPending(true);
    try {
      await resetPassword({ token, newPassword: password });
      window.history.replaceState(null, "", "/reset-password");
      leaveTo("/account");
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : "Could not reset the password. Try again.",
      );
      setPending(false);
    }
  }

  if (token === null) {
    return (
      <AuthFormShell title="Reset your password" intro="This reset link is incomplete.">
        <Typography>
          <Link href="/recover">Request a new one</Link>
        </Typography>
      </AuthFormShell>
    );
  }

  return (
    <AuthFormShell title="Choose a new password" intro="Use at least 10 characters.">
      <Box component="form" method="post" onSubmit={handleSubmit} noValidate>
        <TextField
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          fullWidth
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          margin="normal"
          disabled={pending}
          helperText="10 to 72 characters."
        />
        <FormAlert message={error} />
        <Button type="submit" variant="contained" color="primary" fullWidth disabled={pending} sx={{ mt: 3 }}>
          {pending ? "Saving…" : "Save password"}
        </Button>
      </Box>
    </AuthFormShell>
  );
}
