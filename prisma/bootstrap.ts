import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function vinculoDoEmail(email: string): "ALUNO" | "SERVIDOR" | null {
  const endereco = email.toLowerCase();
  if (endereco.endsWith("@aluno.ifsc.edu.br")) return "ALUNO";
  if (endereco.endsWith("@ifsc.edu.br")) return "SERVIDOR";
  return null;
}

export async function alinharVinculos() {
  const matriculas = await prisma.matricula.findMany({
    select: { id: true, email: true, vinculo: true },
  });
  for (const item of matriculas) {
    const vinculo = vinculoDoEmail(item.email);
    if (vinculo && item.vinculo !== vinculo) {
      await prisma.matricula.update({ where: { id: item.id }, data: { vinculo } });
    }
  }

  const usuarios = await prisma.usuario.findMany({
    where: { papel: "ALUNO" },
    select: { id: true, email: true, vinculo: true },
  });
  for (const item of usuarios) {
    const vinculo = vinculoDoEmail(item.email);
    if (vinculo && item.vinculo !== vinculo) {
      await prisma.usuario.update({ where: { id: item.id }, data: { vinculo } });
    }
  }
}

export async function garantirAdmin() {
  const existe = await prisma.usuario.findFirst({ where: { papel: "ADMIN" } });
  if (existe) return;

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const senha = process.env.ADMIN_SENHA_INICIAL ?? "";
  if (!email || senha.length < 8) {
    console.log(
      "Nenhum administrador. Defina ADMIN_EMAIL e ADMIN_SENHA_INICIAL (8 ou mais caracteres) para criar o primeiro.",
    );
    return;
  }

  await prisma.usuario.create({
    data: {
      email,
      senhaHash: await bcrypt.hash(senha, 10),
      nome: "Administrador",
      papel: "ADMIN",
      precisaTrocarSenha: true,
    },
  });
  console.log(`Administrador criado: ${email}. A senha será trocada no primeiro acesso.`);
}

export async function encerrarBootstrap() {
  await prisma.$disconnect();
}

async function main() {
  await alinharVinculos();
  await garantirAdmin();
}

const direto = process.argv.some((arg) => /(^|\/)bootstrap\.ts$/.test(arg));
if (direto) {
  main()
    .then(async () => {
      await encerrarBootstrap();
    })
    .catch(async (erro) => {
      console.error(erro);
      await prisma.$disconnect();
      process.exit(1);
    });
}
