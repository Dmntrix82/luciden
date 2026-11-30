import Link from "next/link";
import { FondoAuth } from "@/components/auth/FondoAuth";
import { Logo } from "@/components/ui/Logo";

export default function LayoutAuth({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center px-4 py-6 sm:py-10">
      <FondoAuth />
      <Link href="/login" className="relative mb-4 rounded-2xl bg-white/90 px-4 py-2 shadow-lg">
        <Logo tamano="md" conSlogan />
      </Link>
      <div className="relative w-full max-w-md">{children}</div>
    </div>
  );
}
