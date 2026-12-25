"use client";

import {useContext} from "react";
import {PilotContext} from "./PilotContext";
import Box from "@mui/material/Box";
import FormHelperText from "@mui/material/FormHelperText";
import FormLabel from "@mui/material/FormLabel";
import { AGE_BANDS, ageBandLabel, type AgeBand } from "./validation";

/**
 * Two large choices for the age band, the only control the parent sets at add time.
 * Plain radio inputs so keyboards (Tab, Space, arrow keys) and screen readers see them,
 * with the visible chrome painted by the surrounding `<label>`. The copy under the group
 * matches the plan's wording.
 */
export default function AgeBandPicker({
  value,
  onChange,
  disabled = false,
  legend,
  name = "ageBand",
}: {
  value: AgeBand | null;
  onChange: (next: AgeBand) => void;
  disabled?: boolean;
  legend: string;
  name?: string;
}) {
  const pilot = useContext(PilotContext);
  const bands: readonly AgeBand[] = pilot || value==="seedling" ? ["seedling", ...AGE_BANDS] : AGE_BANDS;
  return (
    <Box component="fieldset" sx={{ border: 0, minWidth: 0, p: 0, m: 0, mt: 2 }}>
      <FormLabel component="legend" sx={{ mb: 1, fontWeight: 700, color: "text.primary" }}>
        {legend}
      </FormLabel>
      <Box
        role="radiogroup"
        aria-label={legend}
        sx={{
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 12rem), 1fr))",
        }}
      >
        {bands.map((band) => {
          const selected = value === band;
          return (
            <Box
              key={band}
              component="label"
              sx={{
                cursor: disabled ? "not-allowed" : "pointer",
                p: 2,
                minHeight: "var(--pq-touch)",
                borderRadius: 2,
                border: selected
                  ? "2px solid var(--pq-orange)"
                  : "2px solid rgba(22, 22, 31, 0.12)",
                bgcolor: selected ? "rgba(241, 95, 37, 0.08)" : "background.paper",
                display: "flex",
                alignItems: "center",
                gap: 1.25,
                fontWeight: 700,
                opacity: disabled ? 0.6 : 1,
                transition: "border-color .15s var(--pq-ease), background-color .15s var(--pq-ease)",
                "&:focus-within": { outline: "3px solid var(--pq-ink)", outlineOffset: 3 },
              }}
            >
              <Box
                component="input"
                type="radio"
                name={name}
                value={band}
                checked={selected}
                disabled={disabled}
                onChange={() => onChange(band)}
                sx={{
                  // Keep the input focusable but visually simple; the surrounding label
                  // paints the "big choice". Not sr-only: parents who prefer the native
                  // affordance can still see and click the dot.
                  m: 0,
                  width: 20,
                  height: 20,
                  accentColor: "var(--pq-orange)",
                }}
              />
              {ageBandLabel(band)}
            </Box>
          );
        })}
      </Box>
      <FormHelperText sx={{ mt: 1 }}>
        This sets the starting challenge for games. You can change it later.
      </FormHelperText>
    </Box>
  );
}
