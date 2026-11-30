"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirSessao } from "@/lib/auth";
import { amanhaISO, definirDataSimulada, modoTeste } from "@/lib/regras";

function destino(formData?: FormData) {
  const pagina = String(formData?.get("voltarPara") ?? "/cantina");
  if (pagina === "/admin" || pagina.startsWith("/cantina")) return pagina;
  return "/cantina";
}

export async function avancarDiaTesteAction(formData: FormData) {
  await exigirSessao("CANTINA", "ADMIN");
  if (modoTeste()) definirDataSimulada(amanhaISO());
  redirect(destino(formData));
}

export async function voltarDiaRealAction(formData: FormData) {
  await exigirSessao("CANTINA", "ADMIN");
  if (modoTeste()) definirDataSimulada(null);
  redirect(destino(formData));
}

export async function reiniciarTesteAction(formData: FormData) {
  await exigirSessao("CANTINA", "ADMIN");
  if (!modoTeste()) redirect(destino(formData));
  definirDataSimulada(null);
  await prisma.liberacao.deleteMany();
  await prisma.reserva.deleteMany();
  await prisma.cardapio.deleteMany();
  redirect(destino(formData));
}
