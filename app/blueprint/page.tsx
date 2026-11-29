import type { Metadata } from "next";
import BlueprintClient from "./BlueprintClient";

export const metadata: Metadata = {
  title: "How NPFC Works | NPFC Manual",
  description: "The essential verified mechanics of Nintendo Pocket Football Club, explained with short formulas and lookup tables.",
};

export default function BlueprintPage() {
  return <BlueprintClient />;
}
