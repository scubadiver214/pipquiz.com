"use client";

import { useState, type FormEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { AuthApiError } from "../auth/api";
import FormAlert from "../auth/FormAlert";
import { addChild, type Child } from "./api";
import AgeBandPicker from "./AgeBandPicker";
import { type AgeBand, describeChildNameError, normalizeChildName } from "./validation";

/**
 * Add-a-child form. Renders only when the parent's email is confirmed and the household
 * has fewer than six children (`ChildrenSection` gates on both). It sends a name and an
 * age band in one request. A new profile starts with calm mode off and sound on; the
 * parent changes those with Edit.
 */
export default function AddChildForm({ onAdded }: { onAdded: (child: Child) => Promise<void> | void }) {
  const [displayName, setDisplayName] = useState("");
  const [ageBand, setAgeBand] = useState<AgeBand | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);

    const nameError = describeChildNameError(displayName);
    if (nameError) {
      setError(nameError);
      return;
    }
    if (ageBand === null) {
      setError("Pick an age band: Sprout or Scout.");
      return;
    }

    setPending(true);
    try {
      const saved = await addChild({
        displayName: normalizeChildName(displayName),
        ageBand,
      });
      setDisplayName("");
      setAgeBand(null);
      await onAdded(saved);
    } catch (caught) {
      setError(
        caught instanceof AuthApiError ? caught.message : "Could not add the child profile.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Box
      component="form"
      method="post"
      onSubmit={handleSubmit}
      noValidate
      sx={{
        p: 2.5,
        borderRadius: "var(--pq-radius-card)",
        border: "1px solid rgba(22, 22, 31, 0.08)",
        bgcolor: "background.paper",
        boxShadow: "0 8px 20px rgb(56 84 105 / 6%)",
      }}
    >
      <Typography variant="h4" component="h3" sx={{ mb: 1 }}>
        Add a child
      </Typography>
      <TextField
        label="Name they go by"
        name="displayName"
        autoComplete="off"
        required
        fullWidth
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        margin="normal"
        disabled={pending}
        helperText="1 to 20 letters, numbers, spaces, ' or -."
      />

      <AgeBandPicker
        value={ageBand}
        onChange={setAgeBand}
        disabled={pending}
        legend="Age band"
      />

      <Typography sx={{ color: "text.secondary", fontSize: "0.875rem", mt: 2 }}>
        Sound starts on and calm mode starts off. Change them with Edit.
      </Typography>

      <FormAlert message={error} />

      <Button
        type="submit"
        variant="contained"
        color="primary"
        disabled={pending}
        sx={{ mt: 2 }}
      >
        {pending ? "Adding…" : "Add child"}
      </Button>
    </Box>
  );
}
