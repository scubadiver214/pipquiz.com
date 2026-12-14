"use client";

import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchMe, type Parent } from "../auth/api";
import { fetchChildrenFromBrowser, type ChildrenList } from "./api";
import AddChildForm from "./AddChildForm";
import ChildCard from "./ChildCard";

/**
 * The children area on the account page. Lists each child, renders the add form when
 * there is room and the parent is verified, and shows "Playing as {name}" at the top so
 * the account page agrees with the signed-in header.
 *
 * Reads `emailVerified` from the same TanStack Query key `["auth", "me"]` that
 * `AccountSecurity` uses, so the two always agree: when verify flips to true the add
 * form appears here without a reload.
 */
export default function ChildrenSection({
  initialChildren,
  parentEmailVerified,
}: {
  initialChildren: ChildrenList;
  parentEmailVerified: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const query = useQuery<ChildrenList>({
    queryKey: ["children"],
    queryFn: fetchChildrenFromBrowser,
    initialData: initialChildren,
    // Treat the seed as stale on mount so the first client paint reconciles with the
    // server. Avoids a disagreement if the parent opened another tab.
    initialDataUpdatedAt: 0,
  });

  // Same key AccountSecurity uses. React mounts AccountSecurity first (this section is
  // rendered as its child prop), so by the time this hook runs the cache is seeded with
  // initialData. TanStack Query deduplicates concurrent fetches by key, so this does not
  // fire a second request. If the key is somehow empty, the server-rendered prop is the
  // fallback for the first paint.
  const meQuery = useQuery<Parent>({
    queryKey: ["auth", "me"],
    queryFn: fetchMe,
  });
  const emailVerified = meQuery.data?.emailVerified ?? parentEmailVerified;

  const children = query.data?.children ?? [];
  const active = children.find((c) => c.active) ?? null;
  const roomForMore = children.length < 6;

  // A refresh after a mutation does two things: invalidates the client cache (so this
  // component refetches) and asks the server to re-render (so the header updates).
  async function refreshAfterMutation() {
    await queryClient.invalidateQueries({ queryKey: ["children"] });
    router.refresh();
  }

  return (
    <Paper id="children" elevation={0} sx={cardSx}>
      <Typography variant="h3" component="h2" sx={{ mb: 1 }}>
        Children
      </Typography>
      {children.length > 0 ? (
        <Typography sx={{ color: "text.secondary", mb: 2 }}>
          {active
            ? `Playing as ${active.displayName}.`
            : "No one is playing. Pick a child below."}
        </Typography>
      ) : null}

      {children.length === 0 ? (
        <EmptyChildrenNotice verified={emailVerified} />
      ) : (
        <Stack spacing={2} sx={{ mb: 3 }}>
          {children.map((child) => (
            <ChildCard
              key={child.id}
              child={child}
              onChange={refreshAfterMutation}
            />
          ))}
        </Stack>
      )}

      <AddFormArea
        verified={emailVerified}
        roomForMore={roomForMore}
        totalChildren={children.length}
        onAdded={refreshAfterMutation}
      />
    </Paper>
  );
}

function EmptyChildrenNotice({ verified }: { verified: boolean }) {
  return (
    <Box
      sx={{
        p: 2,
        mb: 2,
        borderRadius: 2,
        border: "1px dashed rgba(22, 22, 31, 0.18)",
        bgcolor: "rgba(103, 84, 233, 0.04)",
      }}
    >
      <Typography sx={{ color: "text.secondary" }}>
        {verified
          ? "No child profiles yet. Add one below to start playing."
          : "You can add a child profile once your email is confirmed. See the notice above."}
      </Typography>
    </Box>
  );
}

function AddFormArea({
  verified,
  roomForMore,
  totalChildren,
  onAdded,
}: {
  verified: boolean;
  roomForMore: boolean;
  totalChildren: number;
  onAdded: () => Promise<void> | void;
}) {
  // With no children, the empty notice above already says why the form is missing.
  if (!verified) {
    return totalChildren > 0 ? (
      <Typography sx={{ color: "text.secondary", fontSize: "0.9375rem" }}>
        Confirm your email (see the notice above) to add a child profile.
      </Typography>
    ) : null;
  }

  if (!roomForMore) {
    return (
      <Typography sx={{ color: "text.secondary", fontSize: "0.9375rem" }}>
        A family can have up to six child profiles.
        {totalChildren > 0 ? " Delete one if you need room for a new profile." : ""}
      </Typography>
    );
  }

  return <AddChildForm onAdded={onAdded} />;
}

const cardSx = {
  p: { xs: 3, md: 4 },
  borderRadius: "var(--pq-radius-card)",
  border: "1px solid rgba(22, 22, 31, 0.08)",
  boxShadow: "0 24px 48px rgba(22, 22, 31, 0.06)",
} as const;
