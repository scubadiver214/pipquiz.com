import Image from "next/image";

const SRC = "/brand/PipQuiz-NoOutline.svg";
const FILE_WIDTH = 1860;
const FILE_HEIGHT = 740;

type LogoProps = {
  /** Display widths from the plan: 160 header, 280 home hero, 64 compact mark. */
  width?: 64 | 160 | 280;
  className?: string;
};

export default function Logo({ width = 160, className }: LogoProps) {
  const height = Math.round((width * FILE_HEIGHT) / FILE_WIDTH);
  return (
    <Image
      src={SRC}
      unoptimized
      alt="PipQuiz"
      width={width}
      height={height}
      loading="eager"
      className={className}
      style={{ display: "block", width, height: "auto", maxWidth: "100%" }}
    />
  );
}
