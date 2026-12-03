"use client";

import { useState, type FormEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { AuthApiError } from "../auth/api";
import FormAlert from "../auth/FormAlert";
import { patchChild, type Child, type PatchChildInput } from "./api";
import AgeBandPicker from "./AgeBandPicker";
import {
  type AgeBand,
  describeChildNameError,
  normalizeChildName,
} from "./validation";

/**
 * Edit form for one child. Sends only the fields that changed, so the API's PATCH stays
 * minimal and two parents editing side by side do not overwrite each other's switches.
 * Saves on submit, cancels on the cancel button, collapses the parent card either way.
 */
export default function EditChildForm({
  child,
  onCancel,
  onSaved,
}: {
  child: Child;
  onCancel: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const [displayName, setDisplayName] = useState(child.displayName);
  const [ageBand, setAgeBand] = useState<AgeBand>(child.ageBand);
  const [calmMode, setCalmMode] = useState(child.calmMode);
  const [soundOn, setSoundOn] = useState(child.soundOn);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);

    const normalizedName = normalizeChildName(displayName);
    const nameError = describeChildNameError(displayName);
    if (nameError) {
      setError(nameError);
      return;
    }

    // Only send fields that changed, so another browser's edit of a different field is
    // not stomped by this one's no-op.
    const patch: PatchChildInput = {};
    if (normalizedName !== child.displayName) patch.displayName = normalizedName;
    if (ageBand !== child.ageBand) patch.ageBand = ageBand;
    if (calmMode !== child.calmMode) patch.calmMode = calmMode;
    if (soundOn !== child.soundOn) patch.soundOn = soundOn;

    if (Object.keys(patch).length === 0) {
      // Nothing to send. Collapse the form silently; the parent did not change anything.
      await onSaved();
      return;
    }

    setPending(true);
    try {
      await patchChild(child.id, patch);
      await onSaved();
    } catch (caught) {
      setError(
        caught instanceof AuthApiError ? caught.message : "Could not update the child profile.",
      );
      setPending(false);
    }
  }

  return (
    <Box
      component="form"
      method="post"
      onSubmit={handleSubmit}
      noValidate
      sx={{ mt: 2, p: 2, borderRadius: 2, border: "1px solid rgba(22, 22, 31, 0.08)" }}
    >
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
      />

      <AgeBandPicker value={ageBand} onChange={setAgeBand} disabled={pending} legend="Age band" />

      <Box sx={{ mt: 2 }}>
        <FormControlLabel
          control={
            <Switch
              checked={calmMode}
              onChange={(event) => setCalmMode(event.target.checked)}
              name="calmMode"
              disabled={pending}
            />
          }
          label="Calm mode"
        />
        <Typography sx={{ color: "text.secondary", fontSize: "0.875rem", mt: -0.5 }}>
          Turns off motion and confetti.
        </Typography>
      </Box>

      <Box sx={{ mt: 1.5 }}>
        <FormControlLabel
          control={
            <Switch
              checked={soundOn}
              onChange={(event) => setSoundOn(event.target.checked)}
              name="soundOn"
              disabled={pending}
            />
          }
          label={soundOn ? "Sound on" : "Sound off"}
        />
      </Box>

      <FormAlert message={error} />

      <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
        <Button
          type="submit"
          variant="contained"
          color="primary"
          disabled={pending}
          sx={{ borderRadius: "var(--pq-radius-pill)" }}
        >
          {pending ? "Saving…" : "Save changes"}
        </Button>
        <Button
          type="button"
          variant="outlined"
          color="secondary"
          onClick={onCancel}
          disabled={pending}
          sx={{ borderRadius: "var(--pq-radius-pill)" }}
        >
          Cancel
        </Button>
      </Stack>
    </Box>
  );
}
