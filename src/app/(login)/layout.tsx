import { FondoAuth } from "@/components/auth/FondoAuth";
import { Logo } from "@/components/ui/Logo";

/**
 * Login a pantalla completa. En celular o con el teclado abierto el contenido se compacta
 * (el oso se achica y se ocultan textos secundarios); si aun así no cabe, se puede desplazar.
 */
export default function LayoutLogin({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative h-[100dvh] overflow-y-auto overflow-x-hidden">
      <div className="fixed inset-0">
        <FondoAuth />
      </div>
      <div className="relative z-10 flex min-h-full flex-col items-center justify-center gap-3 px-4 py-3">
        <div className="hidden items-center rounded-full bg-white/95 px-4 py-1.5 shadow-lg ring-1 ring-white/60 [@media(min-height:620px)]:flex">
          <Logo tamano="md" conSlogan />
        </div>
        {children}
      </div>
    </div>
  );
}
