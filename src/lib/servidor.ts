import { prisma } from "@/lib/prisma";

async function identificadorLivre(email: string) {
  const local = email.split("@")[0] || email;
  for (const candidato of [local, email]) {
    const ocupado = await prisma.matricula.findUnique({ where: { matricula: candidato } });
    if (!ocupado) return candidato;
  }
  return `srv-${crypto.randomUUID().slice(0, 8)}`;
}

export async function garantirMatriculaServidor(email: string, nome: string) {
  const endereco = email.trim().toLowerCase();
  const existente = await prisma.matricula.findFirst({ where: { email: endereco } });
  if (existente) {
    return prisma.matricula.update({
      where: { id: existente.id },
      data: {
        ativa: true,
        vinculo: "SERVIDOR",
        nome: existente.nome || nome || endereco,
      },
    });
  }

  return prisma.matricula.create({
    data: {
      matricula: await identificadorLivre(endereco),
      email: endereco,
      nome: nome || endereco,
      vinculo: "SERVIDOR",
      ativa: true,
    },
  });
}
