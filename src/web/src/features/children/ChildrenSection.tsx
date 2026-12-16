"use client";

import { useRouter } from "next/navigation";
import AccountRow from "../auth/AccountRow";
import Typography from "@mui/material/Typography";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchMe, type Parent } from "../auth/api";
import { fetchChildrenFromBrowser, type ChildrenList, type Child } from "./api";
import AddChildForm from "./AddChildForm";
import type { FocusSummary } from "../star-watch/server";
import ChildCard from "./ChildCard";

/**
 * Reads `emailVerified` from the same TanStack Query key `["auth", "me"]` that
 * `AccountSecurity` uses, so the two always agree: when verify flips to true the add
 * form appears here without a reload.
 */
export default function ChildrenSection({
  initialChildren,
  nori,
  focus,
  invite = false,
  parentEmailVerified,
}: {
  initialChildren: ChildrenList;
  nori: boolean;
  focus?: Record<string, FocusSummary | undefined>;
  invite?: boolean;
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
  const roomForMore = children.length < 6;

  // A refresh after a mutation does two things: invalidates the client cache (so this
  // component refetches) and asks the server to re-render (so the header updates).
  async function refreshAfterMutation() {
    await queryClient.invalidateQueries({ queryKey: ["children"] });
    router.refresh();
  }

  return (
    <section id="children">
      <AccountRow
        title="Children"
        description={children.length
          ? nori
            ? "Choose Play as to start a game and lock parent settings. Each child keeps their own stars and levels."
            : "Use Edit to check the new age groups. Sprout is for ages 7–9 and Scout for 10–12. Stars and levels stay with each child. Choose Play as to start a game and lock parent settings."
          : emailVerified
            ? "Add a child to start playing and saving stars."
            : "Confirm your email before adding a child profile."}
      >
        {children.map((child) => (
          <ChildCard
            key={child.id}
            child={child}
            showProgress={nori && emailVerified}
            onChange={refreshAfterMutation}
            focusEnabled={!!focus}
            focus={focus?.[child.id]}
          />
        ))}
        <AddFormArea
          verified={emailVerified}
          roomForMore={roomForMore}
          totalChildren={children.length}
          onAdded={async child => {
            if (invite && child.ageBand === "sprout") {
              await queryClient.invalidateQueries({ queryKey: ["children"] });
              router.push("/account/focus?new=1&child=" + child.id);
            } else await refreshAfterMutation();
          }}
        />
      </AccountRow>
    </section>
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
  onAdded: (child: Child) => Promise<void> | void;
}) {
  // The section introduction explains the email check for a new family.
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
