import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Icon, { type IconName } from "@/components/Icon";
import { ornament } from "./ornament";
import PillButton from "@/components/PillButton";
import SectionHeading from "./SectionHeading";

const STEPS: readonly { icon: IconName; title: string; text: string }[] = [
  { icon: "user", title: "Set up the family", text: "A parent creates an account and confirms their email using the link we send." },
  { icon: "boy", title: "Choose a player", text: "In Account, add a child’s name and age band. Open Choose a player and pick their name." },
  { icon: "time", title: "Try one level", text: "Go to the hub. Pick a game from today’s pair or find Shape Shop under All activities. Use Hint or Break whenever you need it." },
  { icon: "star", title: "See what clicked", text: "The hub keeps the best stars for each level. In Account, choose View progress to see skills practiced and set up weekly emails." },
];

export default function Steps({ start }: { start: string }) {
  return (
    <Box
      component="section"
      id="how-it-works"
      aria-labelledby="how-it-works-title"
      sx={{ pt: { xs: 9, md: 13 }, pb: { xs: 2, md: 4 } }}
    >
      <SectionHeading
        id="how-it-works-title"
        tag="How it works"
        title="From your first game to your first report"
      />
      <Box
        component="ol"
        sx={{
          listStyle: "none",
          m: 0,
          p: 0,
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(4, 1fr)" },
          gap: { xs: 4, md: 3 },
        }}
      >
        {STEPS.map((step, index) => (
          <Box
            component="li"
            key={step.title}
            className="pq-reveal"
            sx={{ textAlign: "center", px: { md: 1 } }}
          >
            <Box sx={{ position: "relative", width: 104, height: 104, mx: "auto", mb: 2.5 }}>
              <Box
                aria-hidden="true"
                sx={{
                  width: "100%",
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundImage: `url(${ornament.badge})`,
                  backgroundSize: "contain",
                  color: "text.primary",
                  transition: "transform .4s var(--pq-ease)",
                  "li:hover &": { transform: "rotate(-12deg) scale(1.05)" },
                }}
              >
                <Icon name={step.icon} size={38} />
              </Box>
              <Box
                component="span"
                sx={{
                  position: "absolute",
                  top: -2,
                  right: -6,
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  bgcolor: "secondary.main",
                  color: "#FFFFFF",
                  fontWeight: 700,
                  fontSize: "1rem",
                  border: "3px solid var(--pq-bg)",
                }}
              >
                <Box component="span" sx={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  Step{" "}
                </Box>
                {index + 1}
              </Box>
            </Box>
            <Typography variant="h3" component="h3" sx={{ mb: 1 }}>
              {step.title}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary", maxWidth: 260, mx: "auto" }}>
              {step.text}
            </Typography>
          </Box>
        ))}
      </Box>
      <Box sx={{ display: "flex", justifyContent: "center", mt: 4 }}>
        <PillButton href={start}>
          {start === "/register" ? "Create a parent account" : start === "/hub" ? "Open the hub" : start === "/account" ? "Finish setup" : "Choose a player"}
        </PillButton>
      </Box>
    </Box>
  );
}
