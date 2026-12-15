import Box from "@mui/material/Box";
import Link from "next/link";
import Icon from "@/components/Icon";

const links = [
  { href: "/privacy", label: "Privacy", icon: "checkCircle" },
  { href: "/about", label: "About Us", icon: "doubleUser" },
  { href: "/blog", label: "Blog", icon: "list" },
  { href: "/contact", label: "Contact", icon: "envelope" },
] as const;

export default function FooterLinks() {
  return (
    <Box
      component="ul"
      sx={{
        listStyle: "none",
        m: 0,
        p: 0,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        flexShrink: 0,
        maxWidth: "100%",
        columnGap: { xs: 1.5, sm: 3 },
        fontSize: "1rem",
        fontWeight: 700,
        "& a": {
          display: "inline-flex",
          alignItems: "center",
          gap: 0.75,
          minHeight: 44,
          textDecoration: "none",
        },
        "& a span:last-child": { textDecoration: "underline", textUnderlineOffset: "0.2em" },
        "& a[href='/privacy'], & a:hover": { color: "#4e38c1" },
      }}
    >
      {links.map(({ href, label, icon }) => (
        <li key={href}>
          <Link href={href}>
            <Icon name={icon} size={16} />
            <span>{label}</span>
          </Link>
        </li>
      ))}
    </Box>
  );
}
