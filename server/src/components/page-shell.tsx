import type { ReactNode } from "react";

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto max-w-[520px] px-2.5 pb-2 pc:max-w-[1000px] pc:px-7 pc:pt-4 pc:pb-8">
      {children}
    </main>
  );
}
