import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { alunosComLogin, alunosPrimeiroAcesso } from "./demo";

const prisma = new PrismaClient();
const senhasDeTeste = ["admin123", "cantina123", "aluno123", "funcionario123"];

function matriculaDeTeste(matricula: string, email: string) {
  return (
    matricula.startsWith("srv.teste") ||
    matricula === "srv-funcionario" ||
    email === "funcionario@ifsc.edu.br" ||
    matricula.startsWith("visita-") ||
    email.endsWith("@cantina.local")
  );
}

async function main() {
  if (process.env.CONFIRMAR_LIMPEZA !== "sim") {
    console.error("Defina CONFIRMAR_LIMPEZA=sim para apagar cardápios, reservas e contas de teste.");
    process.exit(1);
  }

  const emailsDemo = new Set(
    [...alunosComLogin, ...alunosPrimeiroAcesso].map((aluno) => aluno.email),
  );
  const numerosDemo = new Set(
    [...alunosComLogin, ...alunosPrimeiroAcesso].map((aluno) => aluno.matricula),
  );

  const matriculas = await prisma.matricula.findMany({
    select: { id: true, matricula: true, email: true },
  });
  const remover = matriculas.filter(
    (item) =>
      emailsDemo.has(item.email) ||
      numerosDemo.has(item.matricula) ||
      matriculaDeTeste(item.matricula, item.email),
  );
  const ids = remover.map((item) => item.id);

  const liberacoes = await prisma.liberacao.deleteMany();
  const reservas = await prisma.reserva.deleteMany();
  const cardapios = await prisma.cardapio.deleteMany();
  const usuarios = await prisma.usuario.deleteMany({
    where: {
      papel: "ALUNO",
      OR: [{ email: { in: [...emailsDemo] } }, { matriculaId: { in: ids } }],
    },
  });
  const listas = ids.length
    ? await prisma.matricula.deleteMany({ where: { id: { in: ids } } })
    : { count: 0 };

  const operadores = await prisma.usuario.findMany({
    where: { papel: { in: ["ADMIN", "CANTINA"] } },
    select: { id: true, email: true, senhaHash: true },
  });
  const trocarSenha: string[] = [];
  for (const operador of operadores) {
    for (const senha of senhasDeTeste) {
      if (await bcrypt.compare(senha, operador.senhaHash)) {
        await prisma.usuario.update({
          where: { id: operador.id },
          data: { precisaTrocarSenha: true },
        });
        trocarSenha.push(operador.email);
        break;
      }
    }
  }

  console.log(
    JSON.stringify({
      liberacoesApagadas: liberacoes.count,
      reservasApagadas: reservas.count,
      cardapiosApagados: cardapios.count,
      alunosDeTesteApagados: usuarios.count,
      matriculasDeTesteApagadas: listas.count,
      operadoresQuePrecisamTrocarSenha: trocarSenha,
    }),
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (erro) => {
    console.error(erro);
    await prisma.$disconnect();
    process.exit(1);
  });
