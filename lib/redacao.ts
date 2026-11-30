// Remove dados pessoais sensíveis das respostas para o perfil CONSULTA (corretores).
// Quem consulta precisa de nome, telefone, e-mail e vínculos; não precisa de CPF, RG, nascimento, documentos nem histórico.

type Obj = Record<string, unknown>;

export function redigirCliente<T extends Obj>(c: T): T & { pode_gerir: boolean } {
  return {
    ...c,
    cpf_cnpj: null,
    rg: null,
    data_nascimento: null,
    estado_civil: null,
    profissao: null,
    observacoes: null,
    cep: null, logradouro: null, numero: null, complemento: null, bairro: null,
    documentos: [],
    historico: [],
    pode_gerir: false,
  };
}

export function redigirContrato<T extends Obj>(c: T): T & { pode_gerir: boolean } {
  return {
    ...c,
    locatario_cpf: null,
    inq_cpf_cnpj: null,
    prop_cpf_cnpj: null,
    fia_cpf_cnpj: null,
    observacoes: null,
    garantia_obs: null,
    documentos: [],
    historico: [],
    pode_gerir: false,
  };
}
