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

const mismatchMessage = "Those passwords do not match.";

/**
 * The form on `/reset-password`. Opening the link changes nothing. The parent chooses
 * a password, types it again, and the form posts the token, so a mail scanner cannot
 * reset the account. The second field is checked here; the API still takes one password.
 */
export default function ResetPasswordForm({ token }: { token: string | null }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || pending) return;
    setError(null);
    if (password !== confirmPassword) {
      setError(mismatchMessage);
      return;
    }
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
        <TextField
          label="Confirm password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          fullWidth
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          margin="normal"
          disabled={pending}
          error={error === mismatchMessage}
          helperText="Type the same password again."
        />
        <FormAlert message={error} />
        <Button type="submit" variant="contained" color="primary" fullWidth disabled={pending} sx={{ mt: 3 }}>
          {pending ? "Saving…" : "Save password"}
        </Button>
      </Box>
    </AuthFormShell>
  );
}
