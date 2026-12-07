import type { ReactNode } from "react";

import PlayGMGameShell from "./PlayGMGameShell";

import "./play-gm-game.css";

export default function PlayGMLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <PlayGMGameShell>
      {children}
    </PlayGMGameShell>
  );
}
