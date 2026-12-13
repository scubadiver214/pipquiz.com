"use client";

import { useState } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { AuthApiError } from "../auth/api";
import FormAlert from "../auth/FormAlert";
import { deleteChild, selectChild, type Child } from "./api";
import EditChildForm from "./EditChildForm";
import { ageBandLabel } from "./validation";

/**
 * One child in the list on the account page. Shows name, age band label, "Playing now"
 * when active, and a row of actions: Play as (select), Edit, Delete. Delete opens a
 * confirm step that names the child; the delete button in the confirm is deliberately
 * not styled as the primary action.
 */
export default function ChildCard({
  child,
  onChange,
}: {
  child: Child;
  onChange: () => Promise<void> | void;
}) {
  const [mode, setMode] = useState<"view" | "edit" | "confirmDelete">("view");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSelect() {
    if (pending || child.active) return;
    setError(null);
    setPending(true);
    try {
      await selectChild(child.id);
      await onChange();
    } catch (caught) {
      setError(
        caught instanceof AuthApiError ? caught.message : "Could not switch who is playing.",
      );
    } finally {
      setPending(false);
    }
  }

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
        borderRadius: 2,
        border: child.active
          ? "2px solid var(--pq-orange)"
          : "1px solid rgba(22, 22, 31, 0.1)",
        bgcolor: child.active ? "rgba(241, 95, 37, 0.04)" : "background.paper",
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { sm: "center" },
          gap: 2,
        }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h4" component="h3" sx={{ mb: 0.25 }}>
            {child.displayName}
          </Typography>
          <Typography sx={{ color: "text.secondary", fontSize: "0.9375rem" }}>
            {ageBandLabel(child.ageBand)}
            {child.active ? " · Playing now" : ""}
          </Typography>
        </Box>

        {mode === "view" ? (
          <Box sx={{ display: "flex", flexDirection: "row", flexWrap: "wrap", gap: 1 }}>
            {child.active ? (
              <Button component={Link} href="/hub" variant="contained" color="primary" sx={pillSx}>
                Go to hub
              </Button>
            ) : (
              <Button
                type="button"
                variant="contained"
                color="primary"
                onClick={handleSelect}
                disabled={pending}
                sx={pillSx}
              >
                {pending ? "Switching…" : `Play as ${child.displayName}`}
              </Button>
            )}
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
