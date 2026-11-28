import Image from "next/image";

const SRC = "/brand/pipquiz-main.png";
const FILE_WIDTH = 2048;
const FILE_HEIGHT = 682;

type LogoProps = {
  /** Display widths from the plan: 160 header, 280 home hero, 64 compact mark. */
  width?: 64 | 160 | 280;
  className?: string;
};

/**
 * The PipQuiz logo. The file is opaque off-white, so place it on a white surface only.
 * `overrideSrc` keeps the `src` attribute on the original file while `srcSet` serves resized copies.
 */
export default function Logo({ width = 160, className }: LogoProps) {
  const height = Math.round((width * FILE_HEIGHT) / FILE_WIDTH);
  return (
    <Image
      src={SRC}
      overrideSrc={SRC}
      alt="PipQuiz"
      width={width}
      height={height}
      loading="eager"
      className={className}
      style={{ display: "block", width, height: "auto", maxWidth: "100%" }}
    />
  );
}
