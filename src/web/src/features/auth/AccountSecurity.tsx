"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import {
  AuthApiError,
  changeParentPassword,
  deleteParentAccount,
  fetchMe,
  loginParent,
  logoutParent,
  type Parent,
} from "./api";
import FormAlert from "./FormAlert";
import { leaveTo } from "./leaveTo";
import { describePasswordError } from "./validation";
import VerifyEmailNotice from "./VerifyEmailNotice";

const cardSx = {
  p: { xs: 3, md: 4 },
  borderRadius: "var(--pq-radius-card)",
  border: "1px solid rgba(22, 22, 31, 0.08)",
  boxShadow: "0 24px 48px rgba(22, 22, 31, 0.06)",
} as const;

/**
 * Holds the display name (from `GET /api/auth/me`, seeded by the server fetch), log out,
 * change password, and delete account.
 *
 * Slice 04 adds the optional <paramref name="children"/> prop so the account page can
 * slot the children section into the single scroll column, between the verify-email
 * notice and the Session card. No other change: the forms, the queries, and the shape
 * of this file stay as slice 03 left them.
 */
export default function AccountSecurity({
  initialParent,
  children,
}: {
  initialParent: Parent;
  children?: ReactNode;
}) {
  const query = useQuery<Parent>({
    queryKey: ["auth", "me"],
    queryFn: fetchMe,
    // Seeded from the server-rendered parent so the first paint has the display name.
    initialData: initialParent,
    // Treat the seed as stale on mount so the browser does one refetch through the
    // same-origin proxy. That round-trip is what renews the sliding cookie expiry.
    initialDataUpdatedAt: 0,
  });

  const parent = query.data;

  return (
    <Stack spacing={3} sx={{ py: { xs: 3, md: 5 }, maxWidth: 640, mx: "auto" }}>
      <Paper elevation={0} sx={cardSx}>
        <Typography variant="h2" component="h1" sx={{ mb: 1 }}>
          Hi, {parent.displayName}
        </Typography>
        <Typography sx={{ color: "text.secondary" }}>{parent.email}</Typography>
      </Paper>

      {/* The unconfirmed notice sits under the greeting until /me says the address is
          confirmed. When the parent opens the link in another tab and reloads here, the
          seeded query is treated as stale and the refetch returns emailVerified: true,
          so this disappears. */}
      {!parent.emailVerified ? <VerifyEmailNotice email={parent.email} /> : null}

      {children}

      <Paper id="session" elevation={0} sx={cardSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 2 }}>
          Session
        </Typography>
        <LogOutSection />
      </Paper>

      <Paper id="password" elevation={0} sx={cardSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 2 }}>
          Change your password
        </Typography>
        <ChangePasswordSection email={parent.email} />
      </Paper>

      <Paper
        elevation={0}
        sx={{
          ...cardSx,
          borderColor: "rgba(193, 60, 30, 0.35)",
          bgcolor: "rgba(241, 95, 37, 0.04)",
        }}
      >
        <Typography variant="h3" component="h2" sx={{ mb: 1 }}>
          Delete this account
        </Typography>
        <Typography sx={{ color: "text.secondary", mb: 2 }}>
          This removes your account and every child profile and star, for good. There is no undo.
        </Typography>
        <DeleteAccountSection />
      </Paper>
    </Stack>
  );
}

function LogOutSection() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleClick() {
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      await logoutParent();
      // A full page navigation drops the signed-in Shell and the cached TanStack Query
      // data. A client-side router.push() would keep both.
      leaveTo("/login");
    } catch (caught) {
      setError(caught instanceof AuthApiError ? caught.message : "Could not log out.");
      setPending(false);
    }
  }

  return (
    <>
      <Typography sx={{ color: "text.secondary", mb: 2 }}>
        Logs you out of this browser.
      </Typography>
      <Button
        onClick={handleClick}
        variant="outlined"
        color="secondary"
        disabled={pending}
        sx={{ borderRadius: "var(--pq-radius-pill)" }}
      >
        {pending ? "Logging out…" : "Log out"}
      </Button>
      <FormAlert message={error} />
    </>
  );
}

function ChangePasswordSection({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  // Held only in memory after a successful login on this card, so the change call can
  // still send the current password. Cleared when the new password is saved.
  const [confirmedPassword, setConfirmedPassword] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setNotice(null);
    setPending(true);
    try {
      await loginParent({ email, password });
      setConfirmedPassword(password);
      setPassword("");
    } catch (caught) {
      setError(caught instanceof AuthApiError ? caught.message : "Could not log in. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function handleChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || confirmedPassword === null) return;
    setError(null);
    setNotice(null);

    const shapeError = describePasswordError(newPassword);
    if (shapeError) {
      setError(shapeError);
      return;
    }

    setPending(true);
    try {
      await changeParentPassword({ currentPassword: confirmedPassword, newPassword });
      setConfirmedPassword(null);
      setNewPassword("");
      setNotice("Password updated.");
    } catch (caught) {
      const message =
        caught instanceof AuthApiError ? caught.message : "Could not change the password.";
      // A 401 means the password just used to log in no longer matches. Ask again.
      if (caught instanceof AuthApiError && caught.status === 401) {
        setConfirmedPassword(null);
      }
      setError(message);
    } finally {
      setPending(false);
    }
  }

  if (confirmedPassword === null) {
    return (
      <>
        <Typography sx={{ color: "text.secondary", mb: 2 }}>
          Log in with your password before you choose a new one.
        </Typography>
        <Box component="form" method="post" onSubmit={handleLogin} noValidate>
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            fullWidth
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            margin="normal"
            disabled={pending}
          />
          <FormAlert message={error} />
          {notice ? (
            <Box
              role="status"
              aria-live="polite"
              sx={{ mt: 1, color: "secondary.main", fontSize: "0.9375rem" }}
            >
              {notice}
            </Box>
          ) : null}
          <Button type="submit" variant="contained" color="primary" disabled={pending} sx={{ mt: 3 }}>
            {pending ? "Logging in…" : "Log in"}
          </Button>
        </Box>
      </>
    );
  }

  return (
    <>
      <Typography sx={{ color: "text.secondary", mb: 2 }}>
        Choose a new password. Other browsers that are logged in will be logged out.
      </Typography>
      <Box component="form" method="post" onSubmit={handleChange} noValidate>
        <TextField
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          fullWidth
          autoFocus
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          helperText="10 to 72 characters."
          margin="normal"
          disabled={pending}
        />
        <FormAlert message={error} />
        <Button type="submit" variant="contained" color="primary" disabled={pending} sx={{ mt: 3 }}>
          {pending ? "Saving…" : "Change password"}
        </Button>
      </Box>
    </>
  );
}

function DeleteAccountSection() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      await deleteParentAccount({ password });
      // A full page navigation after a destructive action clears every cached view.
      leaveTo("/");
    } catch (caught) {
      setError(
        caught instanceof AuthApiError ? caught.message : "Could not delete the account.",
      );
      setPending(false);
    }
  }

  return (
    <Box component="form" method="post" onSubmit={handleSubmit} noValidate>
      <TextField
        label="Confirm with your password"
        name="password"
        type="password"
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
        variant="outlined"
        color="inherit"
        disabled={pending}
        sx={{
          mt: 2,
          color: "#991B1B",
          borderColor: "rgba(153, 27, 27, 0.6)",
          borderRadius: "var(--pq-radius-pill)",
          "&:hover": { bgcolor: "rgba(153, 27, 27, 0.06)", borderColor: "#991B1B" },
        }}
      >
        {pending ? "Deleting…" : "Delete account and everything in it"}
      </Button>
    </Box>
  );
}
