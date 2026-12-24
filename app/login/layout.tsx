import type { ReactNode } from "react";
import { Stage } from "@/components/login/stage";
import "./login.css";

export default function LoginLayout({ children }: { children: ReactNode }) {
  return <Stage>{children}</Stage>;
}
