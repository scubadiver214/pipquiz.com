"use client";

import { useState, type FormEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import AuthFormShell from "@/features/auth/AuthFormShell";
import FormAlert from "@/features/auth/FormAlert";
import { readProblemMessage } from "@/features/auth/problemDetails";

const FALLBACK = "Could not send that. Try again.";
const SERVER_TROUBLE = "Something went wrong on our side. Try again in a minute.";

export default function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
        }),
      });
      if (!response.ok) {
        const showDetail = response.status < 500 || response.status === 503;
        const detail = showDetail ? await readProblemMessage(response, FALLBACK) : SERVER_TROUBLE;
        setError(detail);
        setPending(false);
        return;
      }
      setSent(true);
    } catch {
      setError("Could not reach PipQuiz. Check your connection and try again.");
      setPending(false);
    }
  }

  if (sent) {
    return (
      <AuthFormShell title="Message sent" intro="We got your note and will write back at the address you gave.">
        <Typography>Check that inbox, including spam, if you were testing delivery.</Typography>
      </AuthFormShell>
    );
  }

  return (
    <AuthFormShell
      title="Contact"
      intro="A question about an account or the site. We read every note."
    >
      <Box component="form" method="post" onSubmit={handleSubmit} noValidate>
        <TextField
          label="Your name"
          name="name"
          autoComplete="name"
          fullWidth
          value={name}
          onChange={(event) => setName(event.target.value)}
          margin="normal"
          disabled={pending}
          slotProps={{ htmlInput: { maxLength: 80 } }}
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
        <TextField
          label="Message"
          name="message"
          required
          fullWidth
          multiline
          minRows={4}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          margin="normal"
          disabled={pending}
          slotProps={{ htmlInput: { maxLength: 2000 } }}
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
          {pending ? "Sending…" : "Send"}
        </Button>
      </Box>
    </AuthFormShell>
  );
}
