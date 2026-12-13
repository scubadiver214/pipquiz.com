"use client";

import NextLink from "next/link";
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Icon from "@/components/Icon";

type PillButtonProps = {
  href: string;
  children: ReactNode;
  className?: string;
  /** Only from client components. */
  onClick?: () => void;
  fullWidthBelowMd?: boolean;
};

/** The template's orange pill link: turns purple on hover while the arrow slides through. */
export default function PillButton({
  href,
  children,
  className,
  onClick,
  fullWidthBelowMd = false,
}: PillButtonProps) {
  return (
    <Button
      component={NextLink}
      href={href}
      onClick={onClick}
      variant="contained"
      color="primary"
      className={className}
      endIcon={
        <Box
          component="span"
          aria-hidden="true"
          sx={{
            position: "relative",
            display: "inline-flex",
            width: 36,
            height: 36,
            borderRadius: "50%",
            bgcolor: "rgba(255, 255, 255, 0.22)",
            overflow: "hidden",
            boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.15)",
            "& .pq-arrow": {
              position: "absolute",
              inset: 0,
              transition: "transform .5s var(--pq-ease)",
            },
            "& .pq-arrow-in": { transform: "translateX(-160%)" },
          }}
        >
          <Icon name="longArrowRight" size={18} className="pq-arrow" />
          <Icon name="longArrowRight" size={18} className="pq-arrow pq-arrow-in" />
        </Box>
      }
      sx={{
        pl: 3.75,
        pr: 1.25,
        minHeight: 56,
        fontSize: "1.1875rem",
        boxShadow: "0 14px 28px rgba(241, 95, 37, 0.28)",
        width: fullWidthBelowMd ? { xs: "100%", md: "auto" } : undefined,
        whiteSpace: "nowrap",
        "& .MuiButton-endIcon": { ml: 1.75, mr: 0 },
        "&:hover, &.Mui-focusVisible": {
          boxShadow: "0 16px 32px rgba(103, 84, 233, 0.32)",
        },
        "&:hover .pq-arrow, &.Mui-focusVisible .pq-arrow": { transform: "translateX(160%)" },
        "&:hover .pq-arrow-in, &.Mui-focusVisible .pq-arrow-in": { transform: "translateX(0)" },
      }}
    >
      {children}
    </Button>
  );
}
