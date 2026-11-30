import Link from "next/link";
import { notFound } from "next/navigation";
import { Home, User, Phone, BedDouble, Bath, Car, Ruler, MapPin, FileText, ImageOff, KeyRound } from "lucide-react";
import { query } from "@/lib/db";
import { formatarMoeda, formatarData } from "@/lib/texto";
import { rotuloStatus } from "@/lib/contratos";

// Dados do imóvel para consulta (abre em nova aba a partir do contrato ou do cadastro do cliente).
// Mostra só nome e telefone das pessoas: nenhum CPF aparece aqui, então vale para todos os usuários.
export default async function ImovelPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const im = (await query("SELECT * FROM imoveis WHERE id = $1", [id])).rows[0];
  if (!im) notFound();

  const [fotos, proprietario, contratos, vinculos] = await Promise.all([
    query("SELECT url FROM imovel_fotos WHERE imovel_id = $1 LIMIT 12", [id]),
    im.proprietario_id ? query("SELECT id, codigo, nome, telefone FROM clientes WHERE id = $1", [im.proprietario_id]) : Promise.resolve({ rows: [] as Record<string, unknown>[] }),
    query(
      `SELECT l.id, l.codigo, l.tipo, l.status, l.valor_aluguel, l.valor_venda, l.data_inicio, l.data_fim,
              coalesce(inq.nome, l.locatario_nome) AS inquilino_nome, inq.id AS inquilino_id, inq.telefone AS inquilino_telefone,
              prop.id AS proprietario_id, prop.nome AS proprietario_nome, prop.telefone AS proprietario_telefone
         FROM locacoes l
         LEFT JOIN clientes inq ON inq.id = l.inquilino_id
         LEFT JOIN clientes prop ON prop.id = l.proprietario_id
        WHERE l.imovel_id = $1
        ORDER BY (l.status = 'ativo') DESC, l.data_inicio DESC NULLS LAST, l.id DESC`,
      [id]
    ),
    query(
      `SELECT v.id, v.observacao, c.id AS cliente_id, c.nome, c.telefone
         FROM vinculos_clientes v JOIN clientes c ON c.id = v.inquilino_id
        WHERE v.imovel_id = $1 ORDER BY c.nome`,
      [id]
    ),
  ]);

  const prop = proprietario.rows[0] as { id: number; codigo: string | null; nome: string; telefone: string | null } | undefined;
  const atual = contratos.rows.find((c) => c.status === "ativo" && c.tipo === "locacao");
  const fotosLista: string[] = [im.imagem_url, ...fotos.rows.map((f) => f.url)].filter(Boolean);
  const endereco = [im.endereco, im.bairro, im.cidade].filter(Boolean).join(", ");
  const STATUS: Record<string, { t: string; c: string }> = {
    disponivel: { t: "Disponível", c: "bg-green-100 text-green-800" },
    alugado: { t: "Alugado", c: "bg-orange-100 text-orange-800" },
    vendido: { t: "Vendido", c: "bg-red-100 text-red-800" },
    reservado: { t: "Reservado", c: "bg-yellow-100 text-yellow-800" },
  };
  const st = STATUS[String(im.status || "disponivel")];

  return (
    <div className="max-w-5xl mx-auto pb-20 space-y-6">
      <div className="flex items-start gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-1">
            {im.codigo && <span className="text-xs font-black text-green-700 bg-green-50 border border-green-200 px-2.5 py-1 rounded-lg">#{im.codigo}</span>}
            {st && <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${st.c}`}>{st.t}</span>}
            {im.finalidade && <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase bg-gray-100 text-gray-600">{im.finalidade}</span>}
          </div>
          <h1 className="text-2xl font-black text-gray-900">{im.titulo}</h1>
          <p className="text-gray-500 text-sm flex items-center gap-1 mt-1"><MapPin size={14} /> {endereco || "Endereço não informado"}</p>
        </div>
        {Number(im.preco) > 0 && <p className="ml-auto text-2xl font-black text-green-700">{formatarMoeda(im.preco)}</p>}
      </div>

      {/* FOTOS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {fotosLista.length === 0 ? (
          <div className="md:col-span-3 h-48 rounded-2xl bg-gray-100 text-gray-300 flex items-center justify-center"><ImageOff size={40} /></div>
        ) : (
          fotosLista.slice(0, 7).map((url, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={url + i} src={url} alt="" loading="lazy" className={`w-full object-cover rounded-2xl bg-gray-100 ${i === 0 ? "md:col-span-2 md:row-span-2 h-80 md:h-full" : "h-40"}`} />
          ))
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-5">Dados do imóvel</h2>
          <div className="grid grid-cols-2 gap-5 text-sm">
            <div><p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1"><Home size={12} /> Tipo</p><p className="font-bold text-gray-800">{im.tipo || "—"}</p></div>
            <div><p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1"><Ruler size={12} /> Área</p><p className="font-bold text-gray-800">{im.area ? `${im.area} m²` : "—"}</p></div>
            <div><p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1"><BedDouble size={12} /> Quartos</p><p className="font-bold text-gray-800">{im.quartos ?? "—"}</p></div>
            <div><p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1"><Bath size={12} /> Banheiros</p><p className="font-bold text-gray-800">{im.banheiros ?? "—"}</p></div>
            <div><p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1"><Car size={12} /> Vagas</p><p className="font-bold text-gray-800">{im.vagas ?? "—"}</p></div>
          </div>
          {im.descricao && <p className="text-sm text-gray-600 mt-5 pt-5 border-t border-gray-100 whitespace-pre-line line-clamp-6">{im.descricao}</p>}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
          <h2 className="text-xs font-black text-gray-500 uppercase tracking-widest">Quem é quem</h2>
          <div className="bg-gray-50 rounded-xl p-4">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1"><KeyRound size={12} /> Inquilino atual</p>
            {atual ? (
              <>
                {atual.inquilino_id ? <Link href={`/admin/clientes/${atual.inquilino_id}`} className="font-bold text-gray-900 hover:text-green-700">{atual.inquilino_nome}</Link> : <p className="font-bold text-gray-900">{atual.inquilino_nome}</p>}
                {atual.inquilino_telefone && <p className="text-sm text-gray-700 flex items-center gap-1 mt-0.5"><Phone size={12} /> {atual.inquilino_telefone}</p>}
                <Link href={`/admin/locacoes/${atual.id}`} className="text-xs font-bold text-green-700 hover:underline">Contrato {atual.codigo ?? `#${atual.id}`}</Link>
              </>
            ) : (
              <p className="text-sm text-gray-400 font-medium">Nenhum contrato de locação ativo neste imóvel.</p>
            )}
          </div>
          <div className="bg-gray-50 rounded-xl p-4">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1"><User size={12} /> Proprietário</p>
            {prop ? (
              <>
                <Link href={`/admin/clientes/${prop.id}`} className="font-bold text-gray-900 hover:text-green-700">{prop.nome}</Link>
                {prop.telefone && <p className="text-sm text-gray-700 flex items-center gap-1 mt-0.5"><Phone size={12} /> {prop.telefone}</p>}
              </>
            ) : atual?.proprietario_nome ? (
              <>
                <Link href={`/admin/clientes/${atual.proprietario_id}`} className="font-bold text-gray-900 hover:text-green-700">{atual.proprietario_nome}</Link>
                {atual.proprietario_telefone && <p className="text-sm text-gray-700 flex items-center gap-1 mt-0.5"><Phone size={12} /> {atual.proprietario_telefone}</p>}
              </>
            ) : (
              <p className="text-sm text-gray-400 font-medium">Proprietário não informado.</p>
            )}
          </div>
          {vinculos.rows.length > 0 && (
            <div>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Inquilinos vinculados sem contrato</p>
              <div className="space-y-1">
                {vinculos.rows.map((v) => (
                  <div key={v.id} className="text-sm"><Link href={`/admin/clientes/${v.cliente_id}`} className="font-bold text-gray-900 hover:text-green-700">{v.nome}</Link>
                    {v.telefone && <span className="text-gray-500"> · {v.telefone}</span>}{v.observacao && <span className="text-gray-500"> · {v.observacao}</span>}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <h2 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-4">Contratos deste imóvel ({contratos.rows.length})</h2>
        {contratos.rows.length === 0 ? (
          <p className="text-sm text-gray-400 font-medium bg-gray-50 rounded-xl px-4 py-6 text-center">Nenhum contrato cadastrado para este imóvel.</p>
        ) : (
          <div className="space-y-2">
            {contratos.rows.map((c) => (
              <Link key={c.id} href={`/admin/locacoes/${c.id}`} className="flex flex-wrap items-center gap-3 bg-gray-50 hover:bg-green-50 rounded-xl px-4 py-3 transition-colors">
                <FileText size={16} className="text-gray-400" />
                <span className="font-black text-gray-900 text-sm">{c.codigo ?? `#${c.id}`}</span>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${c.tipo === "venda" ? "bg-blue-100 text-blue-800" : "bg-green-100 text-green-800"}`}>{c.tipo === "venda" ? "Venda" : "Locação"}</span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-gray-200 text-gray-700">{rotuloStatus(c.status, c.tipo)}</span>
                <span className="flex-1 text-sm text-gray-700 truncate">{c.inquilino_nome}</span>
                <span className="text-xs text-gray-500">{formatarData(c.data_inicio)} a {formatarData(c.data_fim)}</span>
                <span className="text-sm font-black text-green-700">{formatarMoeda(c.tipo === "venda" ? c.valor_venda : c.valor_aluguel)}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
