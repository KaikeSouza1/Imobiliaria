import { NextResponse, NextRequest } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../../auth/[...nextauth]/route";
import { vincularInquilino, removerVinculo, ErroCliente } from "@/lib/clientes-db";
import { usuarioDaSessao } from "@/lib/sessao";

type Ctx = { params: Promise<{ id: string }> };

const idValido = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

function erro(e: unknown, padrao: string) {
  if (e instanceof ErroCliente) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error(e);
  return NextResponse.json({ error: padrao }, { status: 500 });
}

// POST { inquilino_id, imovel_id?, observacao? }: liga um inquilino a este proprietário, sem contrato.
export async function POST(req: NextRequest, { params }: Ctx) {
  const session = await getServerSession(authOptions);
  const usuario = usuarioDaSessao(session);
  if (!session || !usuario) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const proprietarioId = idValido((await params).id);
  if (!proprietarioId) return NextResponse.json({ error: "Proprietário não encontrado" }, { status: 404 });
  try {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const inquilinoId = idValido(b.inquilino_id);
    if (!inquilinoId) return NextResponse.json({ error: "Escolha o inquilino." }, { status: 400 });
    const criado = await vincularInquilino(
      proprietarioId,
      { inquilino_id: inquilinoId, imovel_id: idValido(b.imovel_id), observacao: typeof b.observacao === "string" ? b.observacao : null },
      usuario
    );
    return NextResponse.json(criado, { status: 201 });
  } catch (e) {
    return erro(e, "Erro ao vincular inquilino");
  }
}

// DELETE ?vinculo_id=N: remove o vínculo (não apaga nenhum cadastro nem contrato).
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const clienteId = idValido((await params).id);
  const vinculoId = idValido(new URL(req.url).searchParams.get("vinculo_id"));
  if (!clienteId || !vinculoId) return NextResponse.json({ error: "Vínculo não encontrado" }, { status: 404 });
  try {
    await removerVinculo(clienteId, vinculoId);
    return NextResponse.json({ success: true });
  } catch (e) {
    return erro(e, "Erro ao remover vínculo");
  }
}
