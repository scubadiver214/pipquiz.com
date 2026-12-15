import type { CSSProperties } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Icon, { type IconName } from "@/components/Icon";
import { ornament } from "./ornament";

const FACTS: readonly { icon: IconName; title: string; text: string; tint: string; color: string }[] = [
  {
    icon: "clock",
    title: "About 10 minutes",
    text: "Short levels with a clear place to stop.",
    tint: "rgba(241, 95, 37, 0.14)",
    color: "var(--pq-orange)",
  },
  {
    icon: "doubleUser",
    title: "Two age bands",
    text: "Sprout for ages 7 to 9. Scout for ages 10 to 12.",
    tint: "rgba(103, 84, 233, 0.14)",
    color: "var(--pq-purple)",
  },
  {
    icon: "star",
    title: "Stars stay in the family",
    text: "Progress is only seen inside your household.",
    tint: "rgba(56, 84, 105, 0.12)",
    color: "var(--pq-navy)",
  },
];

export default function Facts() {
  return (
    <Box
      component="section"
      aria-label="At a glance"
      sx={{
        // Full-bleed white band so the hero cloud wave lands on paper, like the template.
        position: "relative",
        zIndex: 1,
        mx: { xs: -2, sm: -3 },
        px: { xs: 2, sm: 3 },
        pt: { xs: 1, md: 2 },
        pb: { xs: 5, md: 7 },
        bgcolor: "background.paper",
      }}
    >
    <Box
      className="pq-enter-up"
      style={{ "--pq-delay": "420ms" } as CSSProperties}
      sx={{
        position: "relative",
        width: "100%",
        maxWidth: "var(--pq-column)",
        mx: "auto",
        bgcolor: "background.paper",
        borderRadius: "32px",
        px: { xs: 3, md: 5 },
        py: { xs: 3.5, md: 5 },
        boxShadow: "0 18px 40px rgba(56, 84, 105, 0.08)",
        "&::before": {
          content: '""',
          display: { xs: "none", md: "block" },
          position: "absolute",
          inset: -12,
          backgroundImage: `url(${ornament.border})`,
          backgroundSize: "100% 100%",
          pointerEvents: "none",
        },
      }}
    >
      <Box
        component="ul"
        sx={{
          listStyle: "none",
          m: 0,
          p: 0,
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
          gap: { xs: 3.5, md: 4 },
        }}
      >
        {FACTS.map((fact) => (
          <Box component="li" key={fact.title} sx={{ display: "flex", alignItems: "center", gap: 2.25 }}>
            <Box
              aria-hidden="true"
              sx={{
                flex: "none",
                width: 72,
                height: 72,
                borderRadius: "22px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                bgcolor: fact.tint,
                color: fact.color,
                boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.65)",
              }}
            >
              <Icon name={fact.icon} size={30} />
            </Box>
            <Box>
              <Typography
                component="p"
                sx={{ fontFamily: "var(--font-quicksand)", fontWeight: 700, fontSize: "1.3125rem", lineHeight: 1.25, letterSpacing: "-0.04em" }}
              >
                {fact.title}
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
                {fact.text}
              </Typography>
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
    </Box>
  );
}
