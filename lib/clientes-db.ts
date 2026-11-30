// Acesso ao banco para clientes (inquilinos e proprietários). Só usar no servidor.
import { query, transacao } from "./db";
import { escaparLike, apenasDigitos, mascararCpfCnpj } from "./texto";
import { separarPalavras } from "./busca-contratos";
import type { DadosCliente } from "./clientes";
import { diffCampos, gravarHistorico, ROTULOS_CLIENTE } from "./historico";

export class ErroCliente extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const COLUNAS = [
  "nome", "cpf_cnpj", "rg", "data_nascimento", "estado_civil", "profissao", "numero_pasta", "email", "telefone",
  "cep", "logradouro", "numero", "complemento", "bairro", "cidade", "uf", "eh_proprietario", "eh_inquilino", "observacoes",
] as const;

export interface FiltrosClientes {
  q?: string;
  papel?: string; // inquilino | proprietario
  pagina?: number;
}

export async function listarClientes(f: FiltrosClientes) {
  const cond: string[] = [];
  const params: unknown[] = [];
  for (const palavra of separarPalavras(f.q)) {
    params.push(`%${escaparLike(palavra)}%`);
    const p = `$${params.length}`;
    const digitos = apenasDigitos(palavra);
    let porDoc = "";
    // Telefone: aceita "(42) 9", "42 9976", "99760145"... (compara só os dígitos, a partir de 2)
    if (digitos.length >= 2) {
      params.push(`%${digitos}%`);
      porDoc += ` OR regexp_replace(coalesce(c.telefone, ''), '[^0-9]', '', 'g') LIKE $${params.length}`;
    }
    if (digitos.length >= 3 && digitos.length === palavra.replace(/[.\-/]/g, "").length) {
      params.push(`%${digitos}%`);
      porDoc += ` OR c.cpf_cnpj LIKE $${params.length}`;
    }
    cond.push(`(f_busca(c.nome) LIKE f_busca(${p}) OR f_busca(c.codigo) LIKE f_busca(${p}) OR f_busca(c.numero_pasta) LIKE f_busca(${p})${porDoc})`);
  }
  if (f.papel === "inquilino") cond.push("c.eh_inquilino");
  if (f.papel === "proprietario") cond.push("c.eh_proprietario");

  const porPagina = 25;
  const pagina = Math.max(1, Math.floor(Number(f.pagina) || 1));
  const r = await query(
    `SELECT c.id, c.codigo, c.nome, c.cpf_cnpj, c.telefone, c.email, c.numero_pasta, c.eh_inquilino, c.eh_proprietario,
            -- Quem é inquilino deste proprietário (por contrato de locação ou vínculo manual), até 6, sem abrir outra tela
            (SELECT COALESCE(json_agg(json_build_object('id', x.id, 'nome', x.nome) ORDER BY x.nome), '[]'::json) FROM (
               SELECT DISTINCT q.id, q.nome FROM (
                 SELECT inq.id, inq.nome FROM locacoes l JOIN clientes inq ON inq.id = l.inquilino_id
                  WHERE l.proprietario_id = c.id AND l.tipo = 'locacao'
                 UNION
                 SELECT inq.id, inq.nome FROM vinculos_clientes v JOIN clientes inq ON inq.id = v.inquilino_id WHERE v.proprietario_id = c.id
               ) q LIMIT 6) x) AS inquilinos,
            -- E, para um inquilino, de quem ele aluga
            (SELECT COALESCE(json_agg(json_build_object('id', x.id, 'nome', x.nome) ORDER BY x.nome), '[]'::json) FROM (
               SELECT DISTINCT q.id, q.nome FROM (
                 SELECT p.id, p.nome FROM locacoes l JOIN clientes p ON p.id = l.proprietario_id
                  WHERE l.inquilino_id = c.id AND l.tipo = 'locacao'
                 UNION
                 SELECT p.id, p.nome FROM vinculos_clientes v JOIN clientes p ON p.id = v.proprietario_id WHERE v.inquilino_id = c.id
               ) q LIMIT 6) x) AS proprietarios,
            (SELECT COUNT(*) FROM locacoes l WHERE l.inquilino_id = c.id OR l.proprietario_id = c.id)::int AS total_contratos,
            (SELECT COUNT(*) FROM imoveis i WHERE i.proprietario_id = c.id)::int AS total_imoveis,
            COUNT(*) OVER()::int AS total_geral
       FROM clientes c
      ${cond.length ? `WHERE ${cond.join(" AND ")}` : ""}
      ORDER BY c.nome
      LIMIT ${porPagina} OFFSET ${(pagina - 1) * porPagina}`,
    params
  );
  const total = r.rows[0]?.total_geral ?? 0;
  return {
    // Na lista o documento vai sempre mascarado.
    itens: r.rows.map((linha) => {
      const { cpf_cnpj, ...c } = linha;
      delete c.total_geral;
      return { ...c, documento: mascararCpfCnpj(cpf_cnpj) };
    }),
    total,
    pagina,
    paginas: Math.max(1, Math.ceil(total / porPagina)),
  };
}

export async function resumoClientes() {
  const r = await query(`
    SELECT COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE eh_inquilino)::int AS inquilinos,
           COUNT(*) FILTER (WHERE eh_proprietario)::int AS proprietarios
      FROM clientes`);
  return r.rows[0];
}

// Painel completo: dados, contratos (como inquilino e como proprietário), imóveis e documentos pessoais.
export async function buscarCliente(id: number) {
  const r = await query("SELECT * FROM clientes WHERE id = $1", [id]);
  if (!r.rows[0]) return null;
  const [contratos, imoveis, documentos, vinculosInq, vinculosProp, inqPorContrato, historico] = await Promise.all([
    query(
      `SELECT l.id, l.codigo, l.tipo, l.status, l.valor_aluguel, l.valor_venda, l.data_inicio, l.data_fim,
              CASE WHEN l.inquilino_id = $1 THEN 'inquilino' ELSE 'proprietario' END AS papel,
              coalesce(inq.nome, l.locatario_nome) AS inquilino_nome, prop.nome AS proprietario_nome,
              coalesce(i.codigo, l.imovel_codigo_legado) AS imovel_codigo, i.titulo AS imovel_titulo,
              coalesce(NULLIF(concat_ws(', ', i.endereco, i.bairro, i.cidade), ''), l.imovel_endereco_legado) AS imovel_endereco,
              l.imovel_id, i.imagem_url AS imovel_imagem
         FROM locacoes l
         LEFT JOIN imoveis i ON i.id = l.imovel_id
         LEFT JOIN clientes inq ON inq.id = l.inquilino_id
         LEFT JOIN clientes prop ON prop.id = l.proprietario_id
        WHERE l.inquilino_id = $1 OR l.proprietario_id = $1
        ORDER BY l.data_inicio DESC NULLS LAST, l.id DESC`,
      [id]
    ),
    query(
      `SELECT id, codigo, titulo, tipo, endereco, bairro, cidade, status FROM imoveis WHERE proprietario_id = $1 ORDER BY titulo`,
      [id]
    ),
    query(
      `SELECT id, tipo, nome_original, tamanho, incluido_por, incluido_em
         FROM documentos WHERE cliente_id = $1 AND removido_em IS NULL ORDER BY incluido_em DESC`,
      [id]
    ),
    // Inquilinos ligados manualmente a este proprietário (sem contrato)
    query(
      `SELECT v.id AS vinculo_id, v.observacao, v.criado_em, c.id AS cliente_id, c.codigo, c.nome, c.telefone,
              i.id AS imovel_id, i.codigo AS imovel_codigo, i.titulo AS imovel_titulo, i.imagem_url AS imovel_imagem
         FROM vinculos_clientes v
         JOIN clientes c ON c.id = v.inquilino_id
         LEFT JOIN imoveis i ON i.id = v.imovel_id
        WHERE v.proprietario_id = $1
        ORDER BY c.nome`,
      [id]
    ),
    // Proprietários aos quais esta pessoa (inquilino) foi ligada manualmente
    query(
      `SELECT v.id AS vinculo_id, v.observacao, v.criado_em, c.id AS cliente_id, c.codigo, c.nome, c.telefone,
              i.id AS imovel_id, i.codigo AS imovel_codigo, i.titulo AS imovel_titulo, i.imagem_url AS imovel_imagem
         FROM vinculos_clientes v
         JOIN clientes c ON c.id = v.proprietario_id
         LEFT JOIN imoveis i ON i.id = v.imovel_id
        WHERE v.inquilino_id = $1
        ORDER BY c.nome`,
      [id]
    ),
    // Inquilinos que já aparecem por contrato de locação deste proprietário
    query(
      `SELECT c.id AS cliente_id, c.codigo, c.nome, c.telefone, COUNT(*)::int AS contratos,
              -- imóvel do contrato mais recente, para mostrar a foto ao lado do nome
              (array_agg(i.id ORDER BY l.data_inicio DESC NULLS LAST, l.id DESC) FILTER (WHERE i.id IS NOT NULL))[1] AS imovel_id,
              (array_agg(i.codigo ORDER BY l.data_inicio DESC NULLS LAST, l.id DESC) FILTER (WHERE i.id IS NOT NULL))[1] AS imovel_codigo,
              (array_agg(i.titulo ORDER BY l.data_inicio DESC NULLS LAST, l.id DESC) FILTER (WHERE i.id IS NOT NULL))[1] AS imovel_titulo,
              (array_agg(i.imagem_url ORDER BY l.data_inicio DESC NULLS LAST, l.id DESC) FILTER (WHERE i.id IS NOT NULL))[1] AS imovel_imagem
         FROM locacoes l
         JOIN clientes c ON c.id = l.inquilino_id
         LEFT JOIN imoveis i ON i.id = l.imovel_id
        WHERE l.proprietario_id = $1 AND l.tipo = 'locacao'
        GROUP BY c.id, c.codigo, c.nome, c.telefone
        ORDER BY c.nome`,
      [id]
    ),
    query(
      `SELECT id, acao, usuario, campo, antes, depois, em FROM historico_alteracoes
        WHERE entidade = 'cliente' AND entidade_id = $1
          AND em >= (SELECT criado_em FROM clientes WHERE id = $1)
        ORDER BY em DESC, id DESC LIMIT 200`,
      [id]
    ),
  ]);
  return {
    ...r.rows[0],
    contratos: contratos.rows,
    imoveis: imoveis.rows,
    documentos: documentos.rows,
    vinculos_inquilinos: vinculosInq.rows,
    vinculos_proprietarios: vinculosProp.rows,
    inquilinos_por_contrato: inqPorContrato.rows,
    historico: historico.rows,
  };
}

// Liga um inquilino a um proprietário sem criar contrato. Imóvel e observação são opcionais.
export async function vincularInquilino(
  proprietarioId: number,
  d: { inquilino_id: number; imovel_id?: number | null; observacao?: string | null },
  usuario: string
) {
  if (proprietarioId === d.inquilino_id) throw new ErroCliente("O inquilino não pode ser a própria pessoa do proprietário.");
  return transacao(async (c) => {
    const prop = await c.query("UPDATE clientes SET eh_proprietario = TRUE, atualizado_em = NOW() WHERE id = $1 RETURNING id", [proprietarioId]);
    if (!prop.rows[0]) throw new ErroCliente("Proprietário não encontrado.", 404);
    const inq = await c.query("UPDATE clientes SET eh_inquilino = TRUE, atualizado_em = NOW() WHERE id = $1 RETURNING id", [d.inquilino_id]);
    if (!inq.rows[0]) throw new ErroCliente("Inquilino não encontrado.", 404);
    if (d.imovel_id) {
      const im = await c.query("SELECT 1 FROM imoveis WHERE id = $1", [d.imovel_id]);
      if (!im.rows[0]) throw new ErroCliente("O imóvel selecionado não existe mais.", 404);
    }
    try {
      const r = await c.query(
        `INSERT INTO vinculos_clientes (proprietario_id, inquilino_id, imovel_id, observacao, criado_por)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [proprietarioId, d.inquilino_id, d.imovel_id || null, (d.observacao || "").trim().slice(0, 500) || null, usuario]
      );
      return { id: r.rows[0].id as number };
    } catch (e) {
      if ((e as { code?: string }).code === "23505") throw new ErroCliente("Este inquilino já está vinculado a este proprietário" + (d.imovel_id ? " neste imóvel." : "."), 409);
      throw e;
    }
  });
}

export async function removerVinculo(proprietarioId: number, vinculoId: number) {
  const r = await query("DELETE FROM vinculos_clientes WHERE id = $1 AND (proprietario_id = $2 OR inquilino_id = $2) RETURNING id", [vinculoId, proprietarioId]);
  if (!r.rows[0]) throw new ErroCliente("Vínculo não encontrado.", 404);
}

function traduzirErro(e: unknown): never {
  const erro = e as { code?: string; constraint?: string };
  if (erro.code === "23505" && erro.constraint === "clientes_cpf_cnpj_uk") {
    throw new ErroCliente("Já existe um cliente cadastrado com este CPF/CNPJ. Use a busca para encontrá-lo.", 409);
  }
  throw e;
}

export async function criarCliente(d: DadosCliente, usuario: string) {
  try {
    return await transacao(async (c) => {
      const r = await c.query(
        `INSERT INTO clientes (${COLUNAS.join(", ")}) VALUES (${COLUNAS.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING id`,
        COLUNAS.map((k) => d[k])
      );
      const id = r.rows[0].id as number;
      const codigo = `CL-${String(id).padStart(5, "0")}`;
      await c.query("UPDATE clientes SET codigo = $1 WHERE id = $2", [codigo, id]);
      await gravarHistorico(c, "cliente", id, "criou", usuario);
      return { id, codigo };
    });
  } catch (e) {
    traduzirErro(e);
  }
}

export async function atualizarCliente(id: number, d: DadosCliente, usuario: string) {
  try {
    return await transacao(async (c) => {
      const antes = (await c.query("SELECT * FROM clientes WHERE id = $1 FOR UPDATE", [id])).rows[0];
      if (!antes) throw new ErroCliente("Cliente não encontrado.", 404);
      await c.query(
        `UPDATE clientes SET ${COLUNAS.map((k, i) => `${k} = $${i + 1}`).join(", ")}, atualizado_em = NOW()
          WHERE id = $${COLUNAS.length + 1}`,
        [...COLUNAS.map((k) => d[k]), id]
      );
      const depois = (await c.query("SELECT * FROM clientes WHERE id = $1", [id])).rows[0];
      await gravarHistorico(c, "cliente", id, "alterou", usuario, diffCampos(antes, depois, ROTULOS_CLIENTE));
      return { id };
    });
  } catch (e) {
    if (e instanceof ErroCliente) throw e;
    traduzirErro(e);
  }
}

// Só exclui quem não tem contrato, imóvel nem documento vinculado (os dados pessoais saem do banco de verdade).
export async function excluirCliente(id: number, usuario: string) {
  const v = await query(
    `SELECT (SELECT COUNT(*) FROM locacoes WHERE inquilino_id = $1 OR proprietario_id = $1)::int AS contratos,
            (SELECT COUNT(*) FROM imoveis WHERE proprietario_id = $1)::int AS imoveis,
            (SELECT COUNT(*) FROM documentos WHERE cliente_id = $1)::int AS documentos,
            (SELECT COUNT(*) FROM vinculos_clientes WHERE proprietario_id = $1 OR inquilino_id = $1)::int AS vinculos`,
    [id]
  );
  const { contratos, imoveis, documentos, vinculos } = v.rows[0];
  if (contratos || imoveis || documentos || vinculos) {
    const partes = [
      contratos && `${contratos} contrato(s)`,
      imoveis && `${imoveis} imóvel(is)`,
      documentos && `${documentos} documento(s)`,
      vinculos && `${vinculos} vínculo(s) com inquilino/proprietário`,
    ].filter(Boolean);
    throw new ErroCliente(`Este cliente tem ${partes.join(", ")} vinculado(s) e não pode ser excluído.`, 409);
  }
  await transacao(async (c) => {
    const r = await c.query("DELETE FROM clientes WHERE id = $1 RETURNING id, codigo", [id]);
    if (!r.rows[0]) throw new ErroCliente("Cliente não encontrado.", 404);
    // Só o código fica no histórico: os dados pessoais saem de verdade (LGPD).
    await gravarHistorico(c, "cliente", id, "excluiu", usuario, [{ campo: "Código", antes: r.rows[0].codigo ?? null, depois: null }]);
  });
}
