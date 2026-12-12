import Image from "next/image";

interface TopRideLogoProps {
  size: number;
}

export default function TopRideLogo({ size }: TopRideLogoProps) {
  return (
    <Image
      src="/topride-mark.svg?v=2"
      alt=""
      width={size}
      height={size}
      className="shrink-0 object-contain"
      unoptimized
      priority
    />
  );
}
