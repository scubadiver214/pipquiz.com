import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

type SectionHeadingProps = {
  id: string;
  tag: string;
  title: string;
  intro?: string;
};

/** Purple tag pill over a Quicksand heading, as on the template's section openers. */
export default function SectionHeading({ id, tag, title, intro }: SectionHeadingProps) {
  return (
    <Box sx={{ textAlign: "center", maxWidth: 680, mx: "auto", mb: { xs: 4.5, md: 7 } }}>
      <Box
        component="p"
        className="pq-reveal"
        sx={{
          display: "inline-block",
          m: 0,
          mb: 2.25,
          px: 2.5,
          py: 0.85,
          borderRadius: "var(--pq-radius-pill)",
          bgcolor: "secondary.main",
          color: "#FFFFFF",
          fontSize: "0.875rem",
          fontWeight: 600,
          letterSpacing: "0.01em",
          boxShadow: "0 10px 22px rgba(103, 84, 233, 0.22)",
        }}
      >
        {tag}
      </Box>
      <Typography
        id={id}
        variant="h2"
        component="h2"
        className="pq-reveal"
        sx={{ fontSize: { xs: "2rem", md: "2.75rem" } }}
      >
        {title}
      </Typography>
      {intro ? (
        <Typography
          sx={{ color: "text.secondary", mt: 2.25, fontSize: { xs: "1.0625rem", md: "1.125rem" } }}
          className="pq-reveal"
        >
          {intro}
        </Typography>
      ) : null}
    </Box>
  );
}
