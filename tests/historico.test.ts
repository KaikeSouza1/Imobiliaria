import { describe, expect, it } from "vitest";
import { diffCampos, gravarHistorico, ROTULOS_CONTRATO, ROTULOS_CLIENTE } from "../lib/historico";

describe("diffCampos", () => {
  it("devolve só o que mudou, com valor formatado", () => {
    const m = diffCampos(
      { valor_aluguel: "1200.00", status: "ativo", data_fim: "2027-01-10", corretor_responsavel: "ana" },
      { valor_aluguel: "1350", status: "ativo", data_fim: "2027-02-10", corretor_responsavel: "ana" },
      ROTULOS_CONTRATO
    );
    expect(m).toEqual([
      { campo: "Valor do aluguel", antes: "R$ 1.200,00", depois: "R$ 1.350,00" },
      { campo: "Término / Prazo final", antes: "10/01/2027", depois: "10/02/2027" },
    ]);
  });

  it("trata 1200 e 1200.00 como iguais, e vazio e null como iguais", () => {
    expect(diffCampos({ valor_aluguel: 1200, observacoes: "" }, { valor_aluguel: "1200.00", observacoes: null }, ROTULOS_CONTRATO)).toEqual([]);
  });

  it("aceita datas como Date e registra campo que ficou vazio", () => {
    const m = diffCampos({ data_fim: new Date("2027-01-10T00:00:00Z"), fiador: "João" }, { data_fim: "2027-01-10", fiador: null }, ROTULOS_CONTRATO);
    expect(m).toEqual([{ campo: "Fiador", antes: "João", depois: null }]);
  });

  it("campos sensíveis do cliente não guardam o valor", () => {
    const m = diffCampos({ cpf_cnpj: "52998224725", nome: "Maria" }, { cpf_cnpj: "11144477735", nome: "Maria S." }, ROTULOS_CLIENTE);
    expect(m).toEqual([
      { campo: "Nome", antes: "Maria", depois: "Maria S." },
      { campo: "CPF/CNPJ", antes: "(informado)", depois: "(alterado)" },
    ]);
    expect(JSON.stringify(m)).not.toContain("5299");
  });
});

describe("gravarHistorico", () => {
  it("grava uma linha por mudança e nada quando não mudou", async () => {
    const chamadas: unknown[][] = [];
    const exec = { query: async (_t: string, p?: unknown[]) => { chamadas.push(p ?? []); } };
    await gravarHistorico(exec, "contrato", 5, "alterar" as never, "ana", []);
    expect(chamadas.length).toBe(1); // ação desconhecida não é filtrada aqui; o banco recusa
    chamadas.length = 0;
    await gravarHistorico(exec, "contrato", 5, "alterou", "ana", []);
    expect(chamadas.length).toBe(0);
    await gravarHistorico(exec, "contrato", 5, "alterou", "ana", [{ campo: "A", antes: "1", depois: "2" }, { campo: "B", antes: null, depois: "x" }]);
    expect(chamadas.length).toBe(2);
    expect(chamadas[0]).toEqual(["contrato", 5, "alterou", "ana", "A", "1", "2"]);
    chamadas.length = 0;
    await gravarHistorico(exec, "cliente", 9, "criou", "bia");
    expect(chamadas).toEqual([["cliente", 9, "criou", "bia"]]);
  });
});
