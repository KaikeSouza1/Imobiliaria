import { describe, expect, it } from "vitest";
import { ehGestor, rotaDoModuloContratos, acessoNegadoNoModulo } from "../lib/permissoes";
import { redigirCliente, redigirContrato } from "../lib/redacao";

describe("perfis do módulo de contratos", () => {
  it("só portoadmin e andre são gestores, sem diferenciar maiúsculas", () => {
    expect(ehGestor("portoadmin")).toBe(true);
    expect(ehGestor("Andre")).toBe(true);
    for (const u of ["anna", "", undefined, null, "andre2"]) expect(ehGestor(u as string)).toBe(false);
  });

  it("reconhece telas e APIs do módulo, sem pegar rotas parecidas", () => {
    for (const r of ["/admin/locacoes", "/admin/locacoes/2", "/admin/clientes/novo", "/admin/documentos", "/admin/busca", "/admin/imovel/5",
      "/api/admin/locacoes", "/api/admin/documentos/5/arquivo", "/api/admin/clientes/sugestoes", "/api/admin/busca", "/api/admin/modelos"]) {
      expect(rotaDoModuloContratos(r), r).toBe(true);
    }
    for (const r of ["/admin/imoveis", "/admin/mensagens", "/admin/corretores", "/crm", "/api/admin/agenda", "/api/admin/locacoesx", "/area-cliente"]) {
      expect(rotaDoModuloContratos(r), r).toBe(false);
    }
  });

  it("gestor acessa tudo", () => {
    for (const [r, m] of [["/admin/documentos", "GET"], ["/api/admin/locacoes", "POST"], ["/api/admin/clientes/3", "DELETE"], ["/admin/locacoes/novo", "GET"]]) {
      expect(acessoNegadoNoModulo("andre", r, m), `${m} ${r}`).toBe(false);
    }
  });

  it("consulta (corretor) só lê contratos, clientes, busca e imóvel", () => {
    for (const r of ["/admin/locacoes", "/admin/locacoes/12", "/admin/clientes", "/admin/clientes/7", "/admin/busca", "/admin/imovel/9",
      "/api/admin/locacoes", "/api/admin/locacoes/12", "/api/admin/clientes", "/api/admin/clientes/7", "/api/admin/clientes/sugestoes", "/api/admin/busca"]) {
      expect(acessoNegadoNoModulo("anna", r, "GET"), `GET ${r}`).toBe(false);
    }
  });

  it("consulta não cria, edita, exclui, vê documentos nem gera documentos", () => {
    const bloqueados: [string, string][] = [
      ["/admin/locacoes/novo", "GET"], ["/admin/locacoes/editar/3", "GET"], ["/admin/clientes/novo", "GET"], ["/admin/clientes/3/editar", "GET"],
      ["/admin/documentos", "GET"], ["/admin/documentos/gerar", "GET"],
      ["/api/admin/locacoes", "POST"], ["/api/admin/locacoes/3", "PUT"], ["/api/admin/locacoes/3", "DELETE"],
      ["/api/admin/clientes", "POST"], ["/api/admin/clientes/3", "PUT"], ["/api/admin/clientes/3", "DELETE"], ["/api/admin/clientes/3/vinculos", "POST"],
      ["/api/admin/documentos", "GET"], ["/api/admin/documentos/5/arquivo", "GET"], ["/api/admin/documentos/envio", "POST"],
      ["/api/admin/modelos", "GET"], ["/api/admin/locacoes/opcoes", "GET"],
    ];
    for (const [r, m] of bloqueados) expect(acessoNegadoNoModulo("anna", r, m), `${m} ${r}`).toBe(true);
  });

  it("rotas fora do módulo nunca são bloqueadas aqui", () => {
    expect(acessoNegadoNoModulo("anna", "/admin/imoveis", "GET")).toBe(false);
    expect(acessoNegadoNoModulo("anna", "/api/admin/agenda", "POST")).toBe(false);
  });
});

describe("redação para o perfil consulta", () => {
  it("cliente: remove CPF, RG, nascimento, endereço, observações, documentos e histórico; mantém nome e telefone", () => {
    const r = redigirCliente({ nome: "Maria", telefone: "(42) 90000-0000", cpf_cnpj: "52998224725", rg: "1", data_nascimento: "1990-01-01", observacoes: "x",
      logradouro: "Rua A", documentos: [{ id: 1 }], historico: [{ id: 1 }], contratos: [{ id: 3 }] });
    expect(r.nome).toBe("Maria");
    expect(r.telefone).toBe("(42) 90000-0000");
    expect(r.contratos).toEqual([{ id: 3 }]);
    expect(r.cpf_cnpj).toBeNull();
    expect(r.rg).toBeNull();
    expect(r.data_nascimento).toBeNull();
    expect(r.observacoes).toBeNull();
    expect(r.logradouro).toBeNull();
    expect(r.documentos).toEqual([]);
    expect(r.historico).toEqual([]);
    expect(r.pode_gerir).toBe(false);
    expect(JSON.stringify(r)).not.toContain("52998224725");
  });

  it("contrato: remove CPFs, observações, documentos e histórico; mantém partes e valores", () => {
    const r = redigirContrato({ codigo: "CT-1", valor_aluguel: 1200, inq_nome: "Ana", inq_telefone: "(42) 9", inq_cpf_cnpj: "111", prop_cpf_cnpj: "222",
      fia_cpf_cnpj: "333", locatario_cpf: "444", observacoes: "segredo", documentos: [{ id: 1 }], historico: [{ id: 1 }] });
    expect(r.inq_nome).toBe("Ana");
    expect(r.inq_telefone).toBe("(42) 9");
    expect(r.valor_aluguel).toBe(1200);
    for (const k of ["inq_cpf_cnpj", "prop_cpf_cnpj", "fia_cpf_cnpj", "locatario_cpf", "observacoes"]) expect((r as Record<string, unknown>)[k], k).toBeNull();
    expect(r.documentos).toEqual([]);
    expect(r.historico).toEqual([]);
    expect(JSON.stringify(r)).not.toMatch(/111|222|333|444|segredo/);
  });
});
