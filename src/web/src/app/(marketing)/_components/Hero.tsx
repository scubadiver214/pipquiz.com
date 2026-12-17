import type { CSSProperties } from "react";
import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import TourButton from "@/features/tour/TourButton";
import type { Audience } from "@/features/tour/Tour";
import CloudWave from "@/components/CloudWave";
import Icon from "@/components/Icon";
import Logo from "@/components/Logo";
import PillButton from "@/components/PillButton";
import { ornament, starSx } from "./ornament";

const delay = (ms: number) => ({ "--pq-delay": `${ms}ms` }) as CSSProperties;

export default function Hero({ audience, playing }: { audience: Audience; playing: boolean }) {
  const guest = audience === "guest";
  const href = guest ? "/bonus/pattern-lab" : playing ? "/hub" : audience === "setup" ? "/hub?choose=1" : "/account";
  const action = guest ? "Try Pattern Lab" : playing ? "Play today’s games" : audience === "setup" ? "Choose a player" : "Finish setup";
  return (
    <Box
      component="section"
      aria-labelledby="hero-title"
      sx={{
        position: "relative",
        mx: { xs: -2, sm: -3 },
        px: { xs: 2, sm: 3 },
        pt: { xs: 5, md: 8 },
        // 72px cloud plus a short clearance so the lobes sit just under the buttons.
        pb: 11,
        // Soft wash behind the hero, then a cloud wave into the page cream.
        background:
          "radial-gradient(120% 90% at 80% 10%, rgba(103, 84, 233, 0.08) 0%, transparent 55%), radial-gradient(90% 70% at 10% 90%, rgba(241, 95, 37, 0.07) 0%, transparent 50%)",
      }}
    >
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "1.05fr 1fr" },
          alignItems: "center",
          gap: { xs: 5, md: 4 },
          width: "100%",
          maxWidth: "var(--pq-column)",
          mx: "auto",
        }}
      >
        <Box sx={{ position: "relative", zIndex: 2 }}>
          <Box
            component="p"
            className="pq-enter-zoom"
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 1,
              m: 0,
              mb: 2.5,
              px: 2.25,
              py: 0.85,
              borderRadius: "var(--pq-radius-pill)",
              bgcolor: "secondary.main",
              color: "#FFFFFF",
              fontSize: "0.875rem",
              fontWeight: 600,
              boxShadow: "0 10px 24px rgba(103, 84, 233, 0.28)",
            }}
          >
            <Icon name="star" size={13} />
            For ages 7 to 12
          </Box>
          <Typography
            id="hero-title"
            variant="h1"
            component="h1"
            className="pq-enter-left"
            style={delay(80)}
            sx={{
              fontSize: { xs: "2.5rem", sm: "3.25rem", md: "3.75rem", lg: "4.25rem" },
              maxWidth: 620,
            }}
          >
            Practice focus, one game at a time
          </Typography>
          <Typography
            className="pq-enter-left"
            style={delay(200)}
            sx={{ color: "text.secondary", mt: 2.75, maxWidth: 500, fontSize: { xs: "1.0625rem", md: "1.1875rem" } }}
          >
            Spot a change, remember a pattern or count coins with Pip. Short games give kids
            time to try again and help parents see what to practice next.
          </Typography>
          <Box
            className="pq-enter-up"
            style={delay(320)}
            sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2.5, mt: 4 }}
          >
            <PillButton href={href}>{action}</PillButton>
            <TourButton audience={audience} />
          </Box>
          <Typography sx={{ mt: 2.5, maxWidth: 490, color: "text.secondary" }}>
            {guest ? (
              <>
                Try a puzzle without signing up. To save stars and see progress,{" "}
                <Link href="/register" sx={{ color: "#4e38c1", fontWeight: 700 }}>create a parent account</Link>.
              </>
            ) : playing ? (
              <>
                Pick a game in the hub or{" "}
                <Link href="/account/reports" sx={{ color: "#4e38c1", fontWeight: 700 }}>view progress</Link>
                {" "}in parent mode.
              </>
            ) : audience === "parent" ? (
              "Confirm your email, then add a child in Account to start saving stars."
            ) : (
              "Add a child in Account, then open Choose a player to start saving stars."
            )}
          </Typography>
        </Box>

        <HeroArt />
      </Box>

      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: -1,
          lineHeight: 0,
          pointerEvents: "none",
          zIndex: 0,
        }}
      >
        <CloudWave height={72} />
      </Box>
    </Box>
  );
}

function HeroArt() {
  return (
    <Box
      className="pq-enter-right"
      style={delay(160)}
      sx={{
        position: "relative",
        zIndex: 2,
        justifySelf: "center",
        width: "100%",
        maxWidth: 500,
        px: { xs: 1, sm: 2 },
        py: { xs: 5, sm: 6 },
      }}
    >
      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          top: { xs: 8, sm: 0 },
          right: { xs: 0, sm: 8 },
          width: { xs: 140, sm: 200 },
          aspectRatio: "218 / 189",
          backgroundImage: `url(${ornament.dots})`,
          backgroundSize: "contain",
          backgroundRepeat: "no-repeat",
          opacity: 0.85,
        }}
      />
      <Box
        aria-hidden="true"
        className="pq-float"
        sx={{
          position: "absolute",
          top: { xs: 0, sm: 12 },
          left: { xs: 8, sm: 20 },
          width: { xs: 42, sm: 52 },
          height: { xs: 42, sm: 52 },
          backgroundImage: `url(${ornament.sun})`,
          backgroundSize: "contain",
          backgroundRepeat: "no-repeat",
        }}
      />
      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          bottom: { xs: 72, sm: 88 },
          left: { xs: 0, sm: 4 },
          width: 48,
          height: 48,
          backgroundImage: `url(${ornament.cookie})`,
          backgroundSize: "contain",
          backgroundRepeat: "no-repeat",
          transform: "rotate(-12deg)",
        }}
      />
      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          top: { xs: 96, sm: 120 },
          right: { xs: 4, sm: 0 },
          width: 56,
          height: 34,
          backgroundImage: `url(${ornament.rings})`,
          backgroundSize: "contain",
          backgroundRepeat: "no-repeat",
          opacity: 0.9,
        }}
      />

      <Box sx={{ position: "relative" }}>
        <Box
          aria-hidden="true"
          sx={{
            position: "absolute",
            inset: 0,
            transform: "translate(16px, 18px) rotate(-3deg)",
            backgroundImage: `url(${ornament.blob})`,
            backgroundSize: "100% 100%",
          }}
        />
        <Box
          sx={{
            position: "relative",
            aspectRatio: "576 / 272",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundImage: `url(${ornament.panel})`,
            backgroundSize: "100% 100%",
            filter: "drop-shadow(0 22px 34px rgba(56, 84, 105, 0.16))",
          }}
        >
          <Box sx={{ width: "min(280px, 76%)" }}>
            <Logo width={280} />
          </Box>
        </Box>
      </Box>

      <Box
        aria-hidden="true"
        className="pq-float"
        sx={{ position: "absolute", top: { xs: 28, sm: 40 }, left: { xs: 56, sm: 72 }, ...starSx("var(--pq-purple)", 30) }}
      />
      <Box
        aria-hidden="true"
        sx={{ position: "absolute", top: { xs: 64, sm: 78 }, left: { xs: 96, sm: 120 }, ...starSx("var(--pq-orange)", 16) }}
      />
      <Box
        aria-hidden="true"
        sx={{ position: "absolute", bottom: { xs: 36, sm: 48 }, right: { xs: 72, sm: 104 }, ...starSx("var(--pq-navy)", 20) }}
      />

      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          bottom: { xs: 4, sm: 10 },
          left: { xs: 8, sm: 16 },
          width: { xs: 92, sm: 112 },
          aspectRatio: "1",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          backgroundImage: `url(${ornament.badge})`,
          backgroundSize: "contain",
          fontFamily: "var(--font-quicksand)",
          fontWeight: 700,
          fontSize: { xs: "0.9375rem", sm: "1.0625rem" },
          lineHeight: 1.1,
          color: "text.primary",
          transform: "rotate(-8deg)",
          filter: "drop-shadow(0 8px 16px rgba(56, 84, 105, 0.18))",
        }}
      >
        10 min
        <br />a day
      </Box>
      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          top: { xs: 18, sm: 28 },
          right: { xs: 12, sm: 28 },
          display: "inline-flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          width: { xs: 92, sm: 108 },
          height: { xs: 92, sm: 108 },
          borderRadius: "50%",
          bgcolor: "secondary.main",
          color: "#FFFFFF",
          fontWeight: 700,
          fontSize: { xs: "0.8125rem", sm: "0.875rem" },
          lineHeight: 1.15,
          textAlign: "center",
          boxShadow: "0 14px 28px rgba(103, 84, 233, 0.35)",
          transform: "rotate(8deg)",
          border: "4px solid #FFFFFF",
        }}
      >
        <Icon name="star" size={16} />
        Earn
        <br />
        stars
      </Box>
    </Box>
  );
}
