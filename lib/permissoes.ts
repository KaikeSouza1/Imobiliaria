// Quem pode o quê no módulo de contratos (contratos, clientes, documentos e busca global).
// Definido pelo desenvolvedor: dois perfis, enquanto os perfis completos (Fase 6) não existem.
//   GESTOR   (portoadmin e andre): tudo.
//   CONSULTA (todos os outros usuários logados, ex.: corretores): só consulta. Podem procurar clientes, contratos
//            e imóveis e ver telefone/vínculos, mas NÃO veem CPF, RG, nascimento, documentos nem histórico,
//            e não criam, editam, excluem nem geram documentos.
// Arquivo sem dependências de servidor: é usado também no middleware.

export const GESTORES = ["portoadmin", "andre"] as const;

export function ehGestor(username: string | null | undefined): boolean {
  const u = (username || "").trim().toLowerCase();
  return (GESTORES as readonly string[]).includes(u);
}

// Telas e rotas de API que pertencem ao módulo.
const PREFIXOS_MODULO = [
  "/admin/locacoes", "/admin/clientes", "/admin/documentos", "/admin/busca", "/admin/imovel",
  "/api/admin/locacoes", "/api/admin/clientes", "/api/admin/documentos", "/api/admin/busca", "/api/admin/modelos",
];

export function rotaDoModuloContratos(caminho: string): boolean {
  return PREFIXOS_MODULO.some((p) => caminho === p || caminho.startsWith(`${p}/`));
}

// Rotas que o perfil CONSULTA pode abrir (e só com GET). Qualquer outra do módulo é negada.
const CONSULTA_LIBERADA: RegExp[] = [
  /^\/admin\/locacoes\/?$/,
  /^\/admin\/locacoes\/\d+\/?$/,
  /^\/admin\/clientes\/?$/,
  /^\/admin\/clientes\/\d+\/?$/,
  /^\/admin\/busca\/?$/,
  /^\/admin\/imovel\/\d+\/?$/,
  /^\/api\/admin\/locacoes\/?$/,
  /^\/api\/admin\/locacoes\/\d+\/?$/,
  /^\/api\/admin\/clientes\/?$/,
  /^\/api\/admin\/clientes\/\d+\/?$/,
  /^\/api\/admin\/clientes\/sugestoes\/?$/,
  /^\/api\/admin\/busca\/?$/,
];

// true = bloquear. Rotas fora do módulo nunca são bloqueadas aqui.
export function acessoNegadoNoModulo(username: string | null | undefined, caminho: string, metodo: string): boolean {
  if (!rotaDoModuloContratos(caminho)) return false;
  if (ehGestor(username)) return false;
  if (metodo.toUpperCase() !== "GET") return true;
  return !CONSULTA_LIBERADA.some((r) => r.test(caminho));
}
