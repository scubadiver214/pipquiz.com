"use client";

import { useState } from "react";
import Button from "@mui/material/Button";
import { AuthApiError } from "../auth/api";
import { leaveTo } from "../auth/leaveTo";
import FormAlert from "../auth/FormAlert";
import { selectChild, type Child } from "./api";

export default function PlayAs({ child }: { child: Child }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function play() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await selectChild(child.id);
      leaveTo("/hub");
    } catch (caught) {
      setError(caught instanceof AuthApiError ? caught.message : "Could not switch who is playing.");
      setPending(false);
    }
  }
  return (
    <div>
      <Button variant="contained" onClick={play} disabled={pending}
        sx={{ borderRadius: "var(--pq-radius-pill)", minHeight: 44 }}>
        {pending ? "Switching…" : `Play as ${child.displayName}`}
      </Button>
      <FormAlert message={error} />
    </div>
  );
}
