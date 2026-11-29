"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

export default function PageBackground() {
  const pathname = usePathname();

  useEffect(() => {
    let background = "/bg_pattern.png";

    if (pathname.startsWith("/marketplace")) {
      background = "/bg_pattern.png";
    } else if (pathname.startsWith("/cards-and-combos")) {
      background = "/bg_pattern2.png";
    } else if (pathname.startsWith("/training-planner")) {
      background = "/bg_pattern3.png";
    } else if (pathname.startsWith("/match-manager")) {
      background = "/bg_pattern4.png";
    } else if (pathname.startsWith("/blueprint")) {
      background = "/bg_pattern5.png";
    }

    document.body.style.backgroundImage = `url("${background}")`;

    return () => {
      document.body.style.removeProperty("background-image");
    };
  }, [pathname]);

  return null;
}
