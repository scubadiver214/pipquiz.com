import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import Icon, { type IconName } from "@/components/Icon";
import SectionHeading from "./SectionHeading";

type Activity = { id: string; title: string; text: string; icon: IconName };

// One card per activity id in plan.md section 2.
const ACTIVITIES: readonly Activity[] = [
  { id: "focus", title: "Focus", text: "Scan a grid of similar pictures to find a match or spot a change.", icon: "view" },
  { id: "memory", title: "Memory", text: "Watch the flowers light up, then recall up to seven colors in order.", icon: "refresh" },
  { id: "logic", title: "Logic", text: "Crack a number pattern or chart a route through a rocky maze.", icon: "grid" },
  { id: "math", title: "Math", text: "Solve coin puzzles from addition to multi-step multiplication and division.", icon: "map" },
  { id: "kindness", title: "Manners", text: "Work through a tricky moment with friends and decide what to say.", icon: "heart" },
  { id: "story", title: "Story", text: "Follow clues, share cookies and work out fractions in a branching story.", icon: "comment" },
  { id: "pencil", title: "Pencil control", text: "Follow sharp turns and close a loop with increasing precision.", icon: "drawnArrow" },
  { id: "hands", title: "Both hands", text: "Repeat a left and right pattern, reverse it or switch sides.", icon: "hand" },
  { id: "shapes", title: "Geometry", text: "Study rotated shapes, total their sides or find the only one of its kind.", icon: "bricks" },
  { id: "stopgo", title: "Stop and go", text: "Follow the shape or the word, even when they disagree. Pause on cue.", icon: "clockSolid" },
];

const ACCENTS = [
  { tint: "rgba(241, 95, 37, 0.12)", color: "var(--pq-orange)" },
  { tint: "rgba(103, 84, 233, 0.12)", color: "var(--pq-purple)" },
  { tint: "rgba(56, 84, 105, 0.12)", color: "var(--pq-navy)" },
] as const;

export default function ActivityCards({ start }: { start: string }) {
  return (
    <Box
      component="section"
      id="activities"
      aria-labelledby="activities-title"
      sx={{ pt: { xs: 9, md: 13 } }}
    >
      <SectionHeading
        id="activities-title"
        tag="Activities"
        title="Ten small games, one skill each"
        intro="Each activity gives kids one clear task. Choose a game to practice together."
      />
      <Box
        component="ul"
        sx={{
          listStyle: "none",
          m: 0,
          p: 0,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: { xs: 2.5, md: 3 },
          "& > li": {
            flex: {
              xs: "1 1 100%",
              sm: "0 1 calc((100% - 20px) / 2)",
              md: "0 1 calc((100% - 48px) / 3)",
              lg: "0 1 calc((100% - 72px) / 4)",
            },
            display: "flex",
          },
        }}
      >
        {ACTIVITIES.map((activity, index) => (
          <li key={activity.id} className="pq-reveal">
            <ActivityCard start={start} activity={activity} accent={ACCENTS[index % ACCENTS.length]} />
          </li>
        ))}
      </Box>
    </Box>
  );
}

function ActivityCard({
  start,
  activity,
  accent,
}: {
  start: string;
  activity: Activity;
  accent: (typeof ACCENTS)[number];
}) {
  return (
    <Link
      href={start === "/hub" ? `/play/${activity.id}` : start}
      underline="none"
      data-activity={activity.id}
      sx={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        p: 2,
        borderRadius: "20px",
        border: "1px solid rgba(22, 22, 31, 0.08)",
        bgcolor: "background.paper",
        color: "text.primary",
        boxShadow: "0 8px 24px rgba(56, 84, 105, 0.06)",
        transition: "transform .25s var(--pq-ease), box-shadow .25s var(--pq-ease)",
        "&:hover, &:focus-visible": {
          color: "text.primary",
          transform: "translateY(-4px)",
          boxShadow: "0 16px 36px rgba(56, 84, 105, 0.12)",
        },
        "&:hover .pq-card-icon, &:focus-visible .pq-card-icon": {
          transform: "scale(1.08)",
        },
      }}
    >
      <Box
        aria-hidden="true"
        sx={{
          height: 132,
          borderRadius: "16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: accent.tint,
          color: accent.color,
          overflow: "hidden",
        }}
      >
        <Box className="pq-card-icon" sx={{ transition: "transform .3s var(--pq-ease)", lineHeight: 0 }}>
          <Icon name={activity.icon} size={42} />
        </Box>
      </Box>
      <Box sx={{ display: "flex", flexDirection: "column", flex: 1, px: 1, pt: 2.25, pb: 0.5 }}>
        <Box
          component="span"
          sx={{
            alignSelf: "flex-start",
            mb: 1.5,
            px: 1.75,
            py: 0.45,
            borderRadius: "var(--pq-radius-pill)",
            bgcolor: "secondary.main",
            color: "#FFFFFF",
            fontSize: "0.8125rem",
            fontWeight: 600,
            lineHeight: 1.4,
          }}
        >
          Activity
        </Box>
        <Typography variant="h3" component="h3" sx={{ mb: 1, fontSize: "1.25rem", lineHeight: 1.3 }}>
          {activity.title}
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", flex: 1 }}>
          {activity.text}
        </Typography>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            mt: 2,
            pt: 1.75,
            borderTop: "1px dashed",
            borderColor: "primary.main",
            color: "text.primary",
            fontSize: "0.875rem",
            fontWeight: 600,
          }}
        >
          <Box component="span" sx={{ color: "primary.main", lineHeight: 0 }} aria-hidden="true">
            <Icon name="longArrowRight" size={16} />
          </Box>
          {start === "/hub" ? "Choose a level" : start === "/hub?choose=1" ? "Choose a player" : start === "/account" ? "Finish setup" : "Sign up to try"}
        </Box>
      </Box>
    </Link>
  );
}
