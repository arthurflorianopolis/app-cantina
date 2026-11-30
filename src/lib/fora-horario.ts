import { prisma } from "@/lib/prisma";
import { LIMITE_RESERVAS_FORA_DO_HORARIO } from "@/lib/regras";

export function reservasForaDoHorarioNoPeriodo<T extends { createdAt: Date }>(
  reservas: T[],
  desbloqueadoEm: Date | null,
) {
  if (!desbloqueadoEm) return reservas;
  return reservas.filter((reserva) => reserva.createdAt > desbloqueadoEm);
}

export async function contarReservasForaDoHorario(
  matriculaId: string,
  desbloqueadoEm: Date | null,
) {
  return prisma.reserva.count({
    where: {
      matriculaId,
      foraDoHorario: true,
      status: { in: ["RESERVADA", "CONSUMIDA"] },
      ...(desbloqueadoEm ? { createdAt: { gt: desbloqueadoEm } } : {}),
    },
  });
}

export async function bloquearSeEstourou(matriculaId: string, desbloqueadoEm: Date | null) {
  const total = await contarReservasForaDoHorario(matriculaId, desbloqueadoEm);
  if (total >= LIMITE_RESERVAS_FORA_DO_HORARIO) {
    await prisma.matricula.update({
      where: { id: matriculaId },
      data: { bloqueado: true },
    });
  }
  return total;
}
