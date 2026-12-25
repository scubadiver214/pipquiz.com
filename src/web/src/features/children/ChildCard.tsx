"use client";

import {PilotContext} from "./PilotContext";
import { useContext, useState } from "react";
import Link from "next/link";
import styles from "../auth/account.module.css";
import Icon from "@/components/Icon";
import PencilKid, { starter } from "../avatar/PencilKid";
import type { FocusSummary } from "../star-watch/server";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { AuthApiError } from "../auth/api";
import FormAlert from "../auth/FormAlert";
import { deleteChild, type Child } from "./api";
import EditChildForm from "./EditChildForm";
import { ageBandLabel } from "./validation";

/** Parent controls for managing one profile. */
export default function ChildCard({
  child,
  showProgress,
  focusEnabled,
  focus,
  onChange,
}: {
  child: Child;
  showProgress: boolean;
  focusEnabled?: boolean;
  focus?: FocusSummary;
  onChange: () => Promise<void> | void;
}) {
  const pilot = useContext(PilotContext);
  const [mode, setMode] = useState<"view" | "edit" | "confirmDelete">("view");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleDelete() {
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      await deleteChild(child.id);
      setMode("view");
      await onChange();
    } catch (caught) {
      setError(
        caught instanceof AuthApiError ? caught.message : "Could not delete the child profile.",
      );
      setPending(false);
    }
  }

  return (
    <Paper
      elevation={0}
      sx={{
        p: 2.5,
        alignSelf: "start",
        borderRadius: "var(--pq-radius-card)",
        boxShadow: "0 8px 20px rgb(56 84 105 / 6%)",
        border: "1px solid rgba(22, 22, 31, 0.1)",
        bgcolor: "background.paper",
      }}
    >
      <Box
        className={styles.player}
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
          gap: 2,
        }}
      >
        {focus ? <PencilKid look={focus.avatar ?? starter} size={68} /> : (
          <Box sx={{ bgcolor: "#e8f8f2", color: "#157559", width: 56, height: 56,
            display: "grid", placeItems: "center", borderRadius: "50%" }}>
            <Icon name="boy" size={30} />
          </Box>
        )}
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h4" component="h3" sx={{ mb: 0.25 }}>
            {child.displayName}
          </Typography>
          <Typography sx={{ color: "text.secondary", fontSize: "0.9375rem" }}>
            {ageBandLabel(child.ageBand)}
          </Typography>
          {focus && <Typography variant="body2">{focus.description}</Typography>}
        </Box>

        {pilot && <Link href={"/account/learning-path?child="+child.id}>Learning Path</Link>}
        {showProgress && mode === "view" && (
          <div className={styles.preferences}>
            <span>Calm mode {child.calmMode ? "on" : "off"}</span>
            <span>Sound {child.soundOn ? "on" : "off"}</span>
          </div>
        )}
        {mode === "view" ? (
          <Box className={styles.playerActions} sx={{ display: "flex", flexWrap: "wrap", gap: 1, pt: 2, borderTop: "1px solid #e4e1ee" }}>
            {showProgress && (
              <Link href={"/account/reports?child=" + encodeURIComponent(child.id)}>
                Progress for {child.displayName} <Icon name="arrowRight" />
              </Link>
            )}
            {focusEnabled && <Button href={"/account/focus?child=" + child.id} variant="outlined">
              Focus &amp; Growth{focus && " · " + focus.action}
            </Button>}
            <Button
              type="button"
              variant="outlined"
              color="secondary"
              onClick={() => {
                setError(null);
                setMode("edit");
              }}
              disabled={pending}
              sx={pillSx}
            >
              Edit
            </Button>
            <Button
              type="button"
              variant="outlined"
              color="inherit"
              onClick={() => {
                setError(null);
                setMode("confirmDelete");
              }}
              disabled={pending}
              sx={deleteOutlineSx}
            >
              Delete
            </Button>
          </Box>
        ) : null}
      </Box>

      {mode === "edit" ? (
        <EditChildForm
          child={child}
          onCancel={() => setMode("view")}
          onSaved={async () => {
            setMode("view");
            await onChange();
          }}
        />
      ) : null}

      {mode === "confirmDelete" ? (
        <Box
          role="group"
          aria-label="Confirm delete"
          sx={{
            mt: 2,
            p: 2,
            borderRadius: 2,
            border: "1px solid rgba(153, 27, 27, 0.25)",
            bgcolor: "rgba(153, 27, 27, 0.04)",
          }}
        >
          <Typography sx={{ color: "text.primary", mb: 1.5 }}>
            Delete {child.displayName}&apos;s profile? Their stars and progress are removed too.
          </Typography>
          <Box sx={{ display: "flex", flexDirection: "row", gap: 1, flexWrap: "wrap" }}>
            <Button
              type="button"
              variant="contained"
              color="primary"
              onClick={() => setMode("view")}
              disabled={pending}
              sx={pillSx}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="text"
              color="inherit"
              onClick={handleDelete}
              disabled={pending}
              sx={{
                color: "#991B1B",
                textDecoration: "underline",
                textUnderlineOffset: 4,
                "&:hover": { bgcolor: "rgba(153, 27, 27, 0.04)" },
              }}
            >
              {pending ? "Deleting…" : `Delete ${child.displayName}`}
            </Button>
          </Box>
        </Box>
      ) : null}

      <FormAlert message={error} />
    </Paper>
  );
}

const pillSx = { borderRadius: "var(--pq-radius-pill)", minHeight: 44 } as const;

const deleteOutlineSx = {
  ...pillSx,
  color: "#991B1B",
  borderColor: "rgba(153, 27, 27, 0.6)",
  "&:hover": { bgcolor: "rgba(153, 27, 27, 0.06)", borderColor: "#991B1B" },
} as const;
