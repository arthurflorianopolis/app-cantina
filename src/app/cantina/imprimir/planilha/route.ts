import { exigirSessao } from "@/lib/auth";
import { csvReservas, listasImpressao } from "@/lib/lista-impressao";

export const dynamic = "force-dynamic";

export async function GET() {
  await exigirSessao("CANTINA", "ADMIN");
  const { hoje, amanha } = await listasImpressao();
  const csv = csvReservas([amanha, hoje]);
  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="reservas-${amanha.data}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
