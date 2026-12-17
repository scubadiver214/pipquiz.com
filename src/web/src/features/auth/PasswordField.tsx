"use client";

import { useId, useState } from "react";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import SvgIcon from "@mui/material/SvgIcon";
import TextField, { type OutlinedTextFieldProps } from "@mui/material/TextField";

type Props = Omit<OutlinedTextFieldProps, "variant" | "type" | "slotProps" | "label"> & {
  label: string;
  maxLength?: number;
};

export default function PasswordField({ label, maxLength, ...props }: Props) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  const action = visible ? "Hide" : "Show";
  return (
    <TextField
      {...props}
      label={label}
      id={props.id ?? id}
      type={visible ? "text" : "password"}
      slotProps={{
        htmlInput: { maxLength, spellCheck: false, autoCapitalize: "none", autoCorrect: "off" },
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                type="button"
                edge="end"
                aria-label={action + " " + label.toLowerCase()}
                aria-controls={props.id ?? id}
                disabled={props.disabled}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setVisible(!visible)}
              >
                <SvgIcon sx={{ fontSize: 22 }} fill="none">
                  <g stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                    {!visible && <path d="m3 3 18 18" />}
                  </g>
                </SvgIcon>
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}
