import type { CSSProperties } from "react";
import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import CloudWave from "@/components/CloudWave";
import Icon from "@/components/Icon";
import Logo from "@/components/Logo";
import PillButton from "@/components/PillButton";
import { ornament, starSx } from "./ornament";

const delay = (ms: number) => ({ "--pq-delay": `${ms}ms` }) as CSSProperties;

export default function Hero() {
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
            For ages 4 to 10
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
            Short games that help kids practice focus
          </Typography>
          <Typography
            className="pq-enter-left"
            style={delay(200)}
            sx={{ color: "text.secondary", mt: 2.75, maxWidth: 500, fontSize: { xs: "1.0625rem", md: "1.1875rem" } }}
          >
            Ten small activities, about ten minutes a day. A parent signs in, picks a child, and each
            finished level colors in a star.
          </Typography>
          <Box
            className="pq-enter-up"
            style={delay(320)}
            sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2.5, mt: 4 }}
          >
            <PillButton href="/register">Start playing</PillButton>
            <Link
              href="#how-it-works"
              underline="none"
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 1.75,
                minHeight: 56,
                color: "text.primary",
                fontWeight: 700,
                fontSize: "1.0625rem",
                "&:hover .pq-hero-ring, &:focus-visible .pq-hero-ring": {
                  transform: "scale(1.05)",
                },
              }}
            >
              <Box
                component="span"
                className="pq-hero-ring"
                aria-hidden="true"
                sx={{
                  position: "relative",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 52,
                  height: 52,
                  borderRadius: "50%",
                  bgcolor: "secondary.main",
                  color: "#FFFFFF",
                  boxShadow: "0 10px 24px rgba(103, 84, 233, 0.3)",
                  transition: "transform .25s var(--pq-ease)",
                  "&::after": {
                    content: '""',
                    position: "absolute",
                    inset: 0,
                    borderRadius: "50%",
                    border: "1px solid",
                    borderColor: "secondary.main",
                    animation: "pq-pulse-border 2.5s ease-out infinite",
                    zIndex: -1,
                  },
                }}
              >
                <Icon name="arrowRight" size={16} style={{ transform: "rotate(90deg)" }} />
              </Box>
              How it works
            </Link>
          </Box>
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
