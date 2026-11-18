import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { PageShell } from "@/components/ui";
import { LeitorQr } from "@/components/cantina/leitor-qr";

export default async function EscanearPage() {
  await exigirSessao("CANTINA", "ADMIN");
  return (
    <PageShell
      titulo="Escanear QR"
      descricao="Aponte para o QR. Servidor paga na hora. Aluno já pagou. Se o aluno pediu duas carnes, cobre só a segunda."
    >
      <div className="mx-auto max-w-lg">
        <LeitorQr />
        <p className="mt-4 text-center text-sm text-zinc-600">
          O código não abriu?{" "}
          <Link href="/cantina/buscar" className="font-semibold text-ifsc">
            Atender sem QR
          </Link>
        </p>
      </div>
    </PageShell>
  );
}
