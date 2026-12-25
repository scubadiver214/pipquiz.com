"use client";

import { useState, type FormEvent } from "react";
import PasswordField from "./PasswordField";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { AuthApiError, loginParent } from "./api";
import AuthFormShell from "./AuthFormShell";
import FormAlert from "./FormAlert";
import { leaveTo } from "./leaveTo";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      await loginParent({ email: email.trim(), password });
      // A full page navigation is intentional: the (auth) layout cached the signed-out
      // Shell, and a client-side router.push() would reuse it after login.
      const thread=new URLSearchParams(window.location.search).get("support");
      leaveTo(thread && /^[a-f0-9-]{36}$/i.test(thread) ? `/account/support/${thread}` : "/account");
    } catch (caught) {
      setError(caught instanceof AuthApiError ? caught.message : "Could not log in. Try again.");
      setPending(false);
    }
  }

  return (
    <AuthFormShell title="Log in" intro="Welcome back. Your child's stars are waiting.">
      {/* method="post" and no action: a submit before the page is interactive posts back
          to this page, so the password is never put in a URL. */}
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
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          required
          fullWidth
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          margin="normal"
          disabled={pending}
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
          {pending ? "Logging in…" : "Log in"}
        </Button>

        <Typography variant="body2" sx={{ mt: 2, textAlign: "center" }}>
          <Link href="/recover">Forgot your password?</Link>
        </Typography>
        <Typography variant="body2" sx={{ mt: 1, textAlign: "center" }}>
          New here? <Link href="/register">Create an account</Link>
        </Typography>
      </Box>
    </AuthFormShell>
  );
}
