import type { SVGAttributes } from "react";
import Image from "next/image";

export type NexMindLogoProps = SVGAttributes<SVGSVGElement>;

export default function NexMindLogo(props: NexMindLogoProps) {
  return (
    <Image src="/nexmind-logo.svg" alt="NexMind" width={50} height={50} unoptimized />
  );
}
