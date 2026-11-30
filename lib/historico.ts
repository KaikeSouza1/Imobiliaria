// Histórico de alterações: registra quem mudou o quê e quando. Só usar no servidor.
// O diff e a formatação são funções puras (testáveis); a gravação usa a mesma conexão/transação da alteração.
import { formatarData } from "./texto";

export interface Mudanca {
  campo: string;
  antes: string | null;
  depois: string | null;
}

export interface Executor {
  query: (texto: string, params?: unknown[]) => Promise<unknown>;
}

export interface Rotulo {
  rotulo: string;
  formato?: "moeda" | "data" | "percentual" | "texto";
  /** Só registra que mudou, sem guardar os valores (CPF, RG...). */
  sensivel?: boolean;
}

function moedaBR(v: number) {
  return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function normalizar(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  if (valor instanceof Date) return valor.toISOString().slice(0, 10);
  const s = String(valor).trim();
  return s === "" ? null : s;
}

function formatar(valor: string | null, formato: Rotulo["formato"]): string | null {
  if (valor === null) return null;
  if (formato === "moeda") return Number.isFinite(Number(valor)) ? moedaBR(Number(valor)) : valor;
  if (formato === "data") return formatarData(valor);
  if (formato === "percentual") return `${Number(valor)}%`;
  return valor;
}

// Compara duas "vistas" (objetos com os valores já em texto legível) e devolve só o que mudou.
export function diffCampos(antes: Record<string, unknown>, depois: Record<string, unknown>, rotulos: Record<string, Rotulo>): Mudanca[] {
  const mudancas: Mudanca[] = [];
  for (const [campo, def] of Object.entries(rotulos)) {
    const a = normalizar(antes[campo]);
    const d = normalizar(depois[campo]);
    const numericos = a !== null && d !== null && Number.isFinite(Number(a)) && Number.isFinite(Number(d));
    const igual = numericos ? Number(a) === Number(d) : a === d;
    if (igual) continue;
    if (def.sensivel) mudancas.push({ campo: def.rotulo, antes: a ? "(informado)" : null, depois: d ? "(alterado)" : "(removido)" });
    else mudancas.push({ campo: def.rotulo, antes: formatar(a, def.formato), depois: formatar(d, def.formato) });
  }
  return mudancas;
}

export async function gravarHistorico(
  exec: Executor,
  entidade: "contrato" | "cliente",
  entidadeId: number,
  acao: "criou" | "alterou" | "excluiu",
  usuario: string,
  mudancas: Mudanca[] = []
) {
  if (acao === "alterou" && mudancas.length === 0) return;
  if (mudancas.length === 0) {
    await exec.query(
      "INSERT INTO historico_alteracoes (entidade, entidade_id, acao, usuario) VALUES ($1, $2, $3, $4)",
      [entidade, entidadeId, acao, usuario]
    );
    return;
  }
  for (const m of mudancas) {
    await exec.query(
      "INSERT INTO historico_alteracoes (entidade, entidade_id, acao, usuario, campo, antes, depois) VALUES ($1, $2, $3, $4, $5, $6, $7)",
      [entidade, entidadeId, acao, usuario, m.campo, m.antes, m.depois]
    );
  }
}

export interface LinhaHistorico {
  id: number;
  acao: string;
  usuario: string;
  campo: string | null;
  antes: string | null;
  depois: string | null;
  em: string;
}

export const ROTULOS_CONTRATO: Record<string, Rotulo> = {
  codigo: { rotulo: "Código" },
  status: { rotulo: "Status" },
  imovel: { rotulo: "Imóvel" },
  inquilino: { rotulo: "Inquilino / Comprador" },
  proprietario: { rotulo: "Proprietário / Vendedor" },
  fiador: { rotulo: "Fiador" },
  valor_aluguel: { rotulo: "Valor do aluguel", formato: "moeda" },
  valor_venda: { rotulo: "Valor da venda", formato: "moeda" },
  honorarios_percentual: { rotulo: "Honorários", formato: "percentual" },
  forma_pagamento: { rotulo: "Forma de pagamento" },
  dia_vencimento: { rotulo: "Dia do vencimento" },
  data_inicio: { rotulo: "Início / Data do contrato", formato: "data" },
  data_fim: { rotulo: "Término / Prazo final", formato: "data" },
  data_entrega_chaves: { rotulo: "Entrega das chaves", formato: "data" },
  periodo_reajuste_meses: { rotulo: "Reajuste (meses)" },
  corretor_responsavel: { rotulo: "Corretor responsável" },
  finalidade: { rotulo: "Finalidade" },
  numero_pasta: { rotulo: "Pasta física" },
  garantia_tipo: { rotulo: "Garantia" },
  garantia_valor: { rotulo: "Valor da garantia", formato: "moeda" },
  garantia_obs: { rotulo: "Observação da garantia" },
  observacoes: { rotulo: "Observações" },
};

export const ROTULOS_CLIENTE: Record<string, Rotulo> = {
  nome: { rotulo: "Nome" },
  cpf_cnpj: { rotulo: "CPF/CNPJ", sensivel: true },
  rg: { rotulo: "RG", sensivel: true },
  data_nascimento: { rotulo: "Data de nascimento", sensivel: true },
  estado_civil: { rotulo: "Estado civil" },
  profissao: { rotulo: "Profissão" },
  email: { rotulo: "E-mail" },
  telefone: { rotulo: "Telefone" },
  numero_pasta: { rotulo: "Pasta física" },
  cep: { rotulo: "CEP" },
  logradouro: { rotulo: "Rua" },
  numero: { rotulo: "Número" },
  complemento: { rotulo: "Complemento" },
  bairro: { rotulo: "Bairro" },
  cidade: { rotulo: "Cidade" },
  uf: { rotulo: "UF" },
  eh_inquilino: { rotulo: "É inquilino" },
  eh_proprietario: { rotulo: "É proprietário" },
  observacoes: { rotulo: "Observações" },
};
