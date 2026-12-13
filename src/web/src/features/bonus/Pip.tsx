import Image from "next/image";

export function Pip({ size = 100 }: { size?: number }) {
  return <Image src="/brand/pip-mascot.svg" width={size} height={size} alt="" loading="eager" />;
}
