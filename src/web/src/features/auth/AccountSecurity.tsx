"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import PasswordField from "./PasswordField";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Link from "next/link";
import Icon from "@/components/Icon";
import AccountRow from "./AccountRow";
import styles from "./account.module.css";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import {
  AuthApiError,
  changeParentPassword,
  deleteParentAccount,
  fetchMe,
  logoutParent,
  type Parent,
} from "./api";
import FormAlert from "./FormAlert";
import { leaveTo } from "./leaveTo";
import { describePasswordError } from "./validation";
import VerifyEmailNotice from "./VerifyEmailNotice";

const cardSx = {
  p: { xs: 2, sm: 3 },
  borderRadius: "var(--pq-radius-card)",
  border: "1px solid rgba(22, 22, 31, 0.08)",
  boxShadow: "0 8px 20px rgb(56 84 105 / 6%)",
} as const;

/** Parent account controls and the family sections shown after switching to parent. */
export default function AccountSecurity({
  initialParent,
  nori,
  children,
  progress,
}: {
  initialParent: Parent;
  nori: boolean;
  children: ReactNode;
  progress: ReactNode;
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

  // A Help link can open the password prompt before its target exists on the page.
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <div className={styles.account}>
      <header className={styles.welcome}>
        <span className={styles.avatar}><Icon name="user" size={28} /></span>
        <div>
          <Typography variant="h2" component="h1">
            Parent account
          </Typography>
          <Typography sx={{ color: "text.secondary" }}>{parent.displayName}</Typography>
          <Typography sx={{ color: "text.secondary" }}>{parent.email}</Typography>
        </div>
        {parent.emailVerified && (
          <Link className={nori ? "n-action" : undefined} data-variant="secondary" href="/hub?choose=1">
            Choose a player <Icon name="arrowRight" />
          </Link>
        )}
      </header>
      <nav className={styles.shortcuts} aria-label="Account sections">
        <a href="#children"><Icon name="doubleUser" /> Children</a>
        <a href="#password"><Icon name="user" /> Password</a>
        <a href="#pip-settings"><Icon name="comment" /> Pip settings</a>
        <a href="#pip-history"><Icon name="clock" /> Pip history</a>
        <a href="#session"><Icon name="user" /> Log out</a>
        <a href="#delete-account">Delete account</a>
      </nav>

      {/* The unconfirmed notice sits under the greeting until /me says the address is
          confirmed. When the parent opens the link in another tab and reloads here, the
          seeded query is treated as stale and the refetch returns emailVerified: true,
          so this disappears. */}
      {!parent.emailVerified ? <VerifyEmailNotice email={parent.email} /> : null}

      {children}

      <AccountRow title="Account security">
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
          <ChangePasswordSection />
        </Paper>

        <Paper
          id="delete-account"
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
      </AccountRow>
      {progress}
    </div>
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
        This browser stays signed in for two weeks and renews as you play. Choose Play as before handing it to a child. Log out to forget this browser.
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

function ChangePasswordSection() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setNotice(null);

    if (newPassword !== confirmPassword) {
      setError("Those passwords do not match.");
      return;
    }
    const shapeError = describePasswordError(newPassword);
    if (shapeError) {
      setError(shapeError);
      return;
    }

    setPending(true);
    try {
      await changeParentPassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice("Password updated.");
    } catch (caught) {
      const message =
        caught instanceof AuthApiError ? caught.message : "Could not change the password.";
      setError(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Typography sx={{ color: "text.secondary", mb: 2 }}>
        Enter your current password, then choose a new one. Other browsers that are logged in will be logged out.
      </Typography>
      <Box component="form" method="post" onSubmit={handleChange} noValidate>
        <PasswordField
          label="Current password"
          name="currentPassword"
          autoComplete="current-password"
          required
          fullWidth
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          margin="normal"
          disabled={pending}
        />
        <PasswordField
          label="New password"
          name="newPassword"
          autoComplete="new-password"
          required
          fullWidth
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          helperText="10 to 72 characters."
          margin="normal"
          disabled={pending}
        />
        <PasswordField
          label="Confirm new password"
          name="confirmPassword"
          autoComplete="new-password"
          required
          fullWidth
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          margin="normal"
          disabled={pending}
        />
        <FormAlert message={error} />
        {notice && <Typography role="status">{notice}</Typography>}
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
      <PasswordField
        label="Parent password"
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
        variant="outlined"
        color="inherit"
        disabled={pending || password.length === 0}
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
