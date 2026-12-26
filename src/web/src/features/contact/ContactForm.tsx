"use client";

import { useRef, useState, type FormEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import AuthFormShell from "@/features/auth/AuthFormShell";
import FormAlert from "@/features/auth/FormAlert";
import { readProblemMessage } from "@/features/auth/problemDetails";

const FALLBACK = "Could not send that. Try again.";
const SERVER_TROUBLE = "Something went wrong on our side. Try again in a minute.";

export default function ContactForm({ feedback }: { feedback?: "Nori" }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [experience, setExperience] = useState("");
  const prefix = feedback ? `Design feedback · ${feedback}\n${experience ? experience + "\n" : ""}\n` : "";
  const [copyToSelf, setCopyToSelf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const request = useRef<{ payload: string; id: string } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (feedback && !message.trim()) {
      setError("Please tell us what you tried and how it went.");
      return;
    }
    setError(null);
    setPending(true);
    try {
      const payload = JSON.stringify({ name: name.trim(), email: email.trim(), message: prefix + message.trim(), copyToSelf });
      if (!request.current || request.current.payload !== payload) request.current = { payload, id: crypto.randomUUID() };
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          message: prefix + message.trim(),
          copyToSelf,
          requestId: request.current.id,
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
        <Typography>
          {copyToSelf
            ? `A copy of that message is on its way to ${email.trim()}.`
            : feedback ? "Thanks for helping us improve PipQuiz." : "Thank you for getting in touch."}
        </Typography>
      </AuthFormShell>
    );
  }

  return (
    <AuthFormShell
      title={feedback ? feedback + " design feedback" : "Contact"}
      intro={feedback
        ? "What did you try? What worked well or got in the way? Please leave out children’s names and personal details."
        : "A question about an account or the site. We read every note."}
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
        {feedback && (
          <TextField
            select
            label="Ease of use (optional)"
            fullWidth
            margin="normal"
            disabled={pending}
            value={experience}
            onChange={(event) => setExperience(event.target.value)}
          >
            {["", "Easy", "Somewhere in between", "Difficult"].map((value) => (
              <MenuItem key={value} value={value}>{value || "Skip this question"}</MenuItem>
            ))}
          </TextField>
        )}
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
          slotProps={{ htmlInput: { maxLength: feedback ? 1900 : 2000 } }}
        />

        <FormControlLabel
          sx={{
            mt: 1,
            ml: 0,
            alignItems: "center",
            "& .MuiFormControlLabel-label": { lineHeight: 1 },
          }}
          control={
            <Checkbox
              name="copyToSelf"
              checked={copyToSelf}
              onChange={(event) => setCopyToSelf(event.target.checked)}
              disabled={pending}
              sx={{ p: "4px", mr: "4px" }}
            />
          }
          label="Send a copy of this message to me"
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
