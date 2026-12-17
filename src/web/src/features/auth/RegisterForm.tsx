"use client";

import { useState, type FormEvent } from "react";
import PasswordField from "./PasswordField";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Link from "@mui/material/Link";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { AuthApiError, registerParent } from "./api";
import AuthFormShell from "./AuthFormShell";
import FormAlert from "./FormAlert";
import { leaveTo } from "./leaveTo";
import {
  describeDisplayNameError,
  describeEmailError,
  describePasswordError,
  normalizeDisplayName,
} from "./validation";

export default function RegisterForm() {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [parentConfirmed, setParentConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);

    // Client-side checks are a convenience; the API re-checks every field.
    const nameError = describeDisplayNameError(displayName);
    if (nameError) {
      setError(nameError);
      return;
    }
    const emailError = describeEmailError(email);
    if (emailError) {
      setError(emailError);
      return;
    }
    const passwordError = describePasswordError(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (!parentConfirmed) {
      setError("Check the box that says you are the parent or guardian.");
      return;
    }

    setPending(true);
    try {
      await registerParent({
        displayName: normalizeDisplayName(displayName),
        email: email.trim(),
        password,
        parentConfirmed: true,
      });
      // A full page navigation is intentional: the (auth) layout cached the signed-out
      // Shell, and a client-side router.push() would reuse it after registration.
      leaveTo("/account");
    } catch (caught) {
      const message =
        caught instanceof AuthApiError
          ? caught.message
          : "Could not create the account. Try again.";
      setError(message);
      setPending(false);
    }
  }

  return (
    <AuthFormShell
      setup
      title="Create your account"
      intro="One parent account for the whole family. You will add a child next."
    >
      {/* method="post" and no action: a submit before the page is interactive posts back
          to this page, so the password is never put in a URL. */}
      <Box component="form" method="post" onSubmit={handleSubmit} noValidate>
        <TextField
          label="Your name"
          name="displayName"
          autoComplete="name"
          required
          fullWidth
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          margin="normal"
          disabled={pending}
        />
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
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          required
          fullWidth
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          helperText="10 to 72 characters."
          margin="normal"
          disabled={pending}
        />
        <FormControlLabel
          sx={{ mt: 1 }}
          control={
            <Checkbox
              name="parentConfirmed"
              checked={parentConfirmed}
              onChange={(event) => setParentConfirmed(event.target.checked)}
              required
              disabled={pending}
            />
          }
          label="I am the parent or guardian"
        />

        <FormAlert message={error} />

        <Button
          type="submit"
          variant="contained"
          color="primary"
          fullWidth
          disabled={pending}
          sx={{ mt: 3 }}
        >
          {pending ? "Creating…" : "Create account"}
        </Button>

        <Typography variant="body2" sx={{ mt: 2, textAlign: "center" }}>
          Already have an account? <Link href="/login">Log in</Link>
        </Typography>
      </Box>
    </AuthFormShell>
  );
}
