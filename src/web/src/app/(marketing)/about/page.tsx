import type { Metadata } from "next";
import Link from "next/link";
import Box from "@mui/material/Box";
import Icon from "@/components/Icon";
import { Pip } from "@/features/bonus/Pip";
import InfoPage from "../_components/InfoPage";
import { starSx } from "../_components/ornament";

export const metadata: Metadata = {
  title: "About Us · PipQuiz",
  description:
    "Meet Jessica and Matt and learn why they made short, playful activities for kids ages 4 to 10, including children with ADHD.",
};

export default function AboutPage() {
  return (
    <InfoPage>
      <Box
        aria-hidden="true"
        sx={{
          float: "right",
          position: "relative",
          ml: 2,
          width: { xs: 68, sm: 112 },
          "& img": { display: "block", width: "100%", height: "auto", transform: "rotate(10deg)" },
          "&::before": {
            content: '""', position: "absolute", left: -8, top: 0,
            ...starSx("var(--pq-purple)", 18),
          },
          "&::after": {
            content: '""', position: "absolute", right: 0, bottom: 4,
            ...starSx("var(--pq-orange)", 14),
          },
        }}
      >
        <Pip size={112} />
      </Box>
      <h1>About Us</h1>
      <Box
        component="p"
        sx={{
          typography: "h3",
          color: "secondary.main",
          clear: { xs: "right", sm: "none" },
          fontSize: { xs: "1.25rem", sm: "1.4375rem" },
        }}
      >
        Hi, we’re Jessica and Matt.
      </Box>
      <p>
        We love the moment a child leans in and says, “Wait, I see it!” Sometimes it comes on
        the first try. Sometimes it takes a snack, a lap around the room and another look.
      </p>
      <p>
        We’re passionate about helping children enjoy learning. We design our games with
        kids who have ADHD or other attention challenges in mind.
      </p>
      <p>
        A child can be full of questions about a game and still lose track halfway through
        the directions. We wanted to get that child to the fun part sooner.
      </p>

      {/* Add the personal story that brought Jessica and Matt to this work here. */}
      <h2>Why we made PipQuiz</h2>
      <p>
        PipQuiz gives kids ages 4 to 10 a place to practice focus and memory at their own
        pace. Each game starts with one small task, like spotting what changed in a picture.
        Kids can ask for a hint, take a break or finish a short level and call it a day.
      </p>
      <p>
        In Memory Garden, for example, the flowers usually appear one at a time. Turn on
        Calm mode and the whole pattern stays still until your child taps Ready. They can
        point to each flower, whisper the colors or make up a little song to remember them.
      </p>

      <h2>What we hope you’ll notice</h2>
      <p>
        Maybe today your child asks for a hint and tries again. Maybe tomorrow they
        teach you their flower song. Those are the moments we hope you’ll celebrate together.
      </p>
      <p>
        We’d love to hear what makes learning click in your home.{" "}
        <Link href="/contact">Write to us</Link>.
      </p>
      <Box component="p" sx={{ typography: "h3", display: "flex", alignItems: "center", gap: 1 }}>
        <Icon name="heart" size={20} style={{ color: "var(--pq-orange)" }} />
        Jessica and Matt
      </Box>
    </InfoPage>
  );
}
