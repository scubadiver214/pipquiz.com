"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { AuthApiError, verifyEmail } from "./api";
import AuthFormShell from "./AuthFormShell";
import FormAlert from "./FormAlert";

type State =
  | { step: "ready" }
  | { step: "sending" }
  | { step: "confirmed" }
  /** `dead` is a link the API refused: used, expired, or unknown. Pressing again cannot help. */
  | { step: "failed"; message: string; dead: boolean };

/**
 * The card on `/verify`, where the emailed link lands.
 *
 * The page does nothing by itself. The parent presses the button, and the button posts
 * the token. A mail scanner that follows the link, or even runs the page, confirms
 * nothing, so nobody's address is confirmed by their company's mail filter.
 *
 * After the post the token is taken out of the address bar, so it is not left in the
 * browser history or copied along with the URL.
 */
export default function VerifyEmailCard({ token }: { token: string | null }) {
  const [state, setState] = useState<State>({ step: "ready" });

  async function handleClick() {
    if (!token || state.step === "sending") return;
    setState({ step: "sending" });
    try {
      await verifyEmail({ token });
      setState({ step: "confirmed" });
    } catch (caught) {
      const known = caught instanceof AuthApiError;
      setState({
        step: "failed",
        message: known ? caught.message : "Could not confirm the email. Try again.",
        dead: known && caught.status === 400,
      });
    } finally {
      window.history.replaceState(null, "", "/verify");
    }
  }

  if (token === null) {
    return (
      <AuthFormShell
        title="Confirm your email"
        intro="This link is incomplete. Open the whole link from your email, or log in and send yourself a new one."
      >
        <AccountLink />
      </AuthFormShell>
    );
  }

  if (state.step === "confirmed") {
    return (
      <AuthFormShell title="Confirm your email" intro="Thank you. That is everything.">
        <Box role="status" sx={{ color: "secondary.main", fontWeight: 700 }}>
          Your email is confirmed.
        </Box>
        <AccountLink />
      </AuthFormShell>
    );
  }

  const dead = state.step === "failed" && state.dead;

  return (
    <AuthFormShell
      title="Confirm your email"
      intro={
        dead
          ? "This link has been used or has run out."
          : "Press the button to confirm the email address for your PipQuiz account."
      }
    >
      {dead ? null : (
        <Button
          onClick={handleClick}
          variant="contained"
          color="primary"
          fullWidth
          disabled={state.step === "sending"}
        >
          {state.step === "sending" ? "Confirming…" : "Confirm my email"}
        </Button>
      )}
      <FormAlert message={state.step === "failed" ? state.message : null} />
      {dead ? <AccountLink /> : null}
    </AuthFormShell>
  );
}

/** A signed-out parent who follows this is sent on to the login page. */
function AccountLink() {
  return (
    <Typography sx={{ mt: 2 }}>
      <Link href="/account">Go to your account</Link>
    </Typography>
  );
}
