"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Users, UserPlus, Loader2, Trash2, Link2, FileText, AlertCircle, Home, ExternalLink, ImageOff } from "lucide-react";
import { numeroCodigo } from "@/lib/texto";
import SeletorCliente, { type ValorCliente } from "@/components/contratos/SeletorCliente";
import SeletorImovel, { CartaoImovel, type ImovelOpcao } from "@/components/contratos/SeletorImovel";

export interface VinculoLinha {
  vinculo_id: number;
  observacao: string | null;
  cliente_id: number;
  codigo: string | null;
  nome: string;
  telefone: string | null;
  imovel_id: number | null;
  imovel_codigo: string | null;
  imovel_titulo: string | null;
  imovel_imagem?: string | null;
}

export interface InquilinoPorContrato {
  cliente_id: number;
  codigo: string | null;
  nome: string;
  telefone: string | null;
  contratos: number;
  imovel_id?: number | null;
  imovel_codigo?: string | null;
  imovel_titulo?: string | null;
  imovel_imagem?: string | null;
}

// Liga inquilinos a um proprietário sem precisar criar contrato. Também mostra os que já vêm de contratos.
export default function VinculosInquilinos({
  clienteId, ehProprietario, podeGerir = true, vinculosInquilinos, vinculosProprietarios, inquilinosPorContrato, onMudou,
}: {
  clienteId: number;
  podeGerir?: boolean;
  ehProprietario: boolean;
  vinculosInquilinos: VinculoLinha[];
  vinculosProprietarios: VinculoLinha[];
  inquilinosPorContrato: InquilinoPorContrato[];
  onMudou: () => void;
}) {
  const [adicionando, setAdicionando] = useState(false);
  const [inquilino, setInquilino] = useState<ValorCliente>(null);
  const [imovel, setImovel] = useState<ImovelOpcao | null>(null);
  const [observacao, setObservacao] = useState("");
  const [imoveis, setImoveis] = useState<ImovelOpcao[]>([]);
  const [carregandoImoveis, setCarregandoImoveis] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  // Os imóveis só são carregados quando o formulário é aberto.
  useEffect(() => {
    if (!adicionando || imoveis.length) return;
    setCarregandoImoveis(true);
    fetch("/api/imoveis").then((r) => r.json()).then((d) => setImoveis(Array.isArray(d) ? d : [])).finally(() => setCarregandoImoveis(false));
  }, [adicionando, imoveis.length]);

  const fechar = () => { setAdicionando(false); setInquilino(null); setImovel(null); setObservacao(""); setErro(""); };

  const salvar = async () => {
    setErro("");
    if (!inquilino) { setErro("Escolha o inquilino."); return; }
    setSalvando(true);
    try {
      let inquilinoId: number;
      if (inquilino.modo === "existente") {
        inquilinoId = inquilino.id;
      } else {
        // Inquilino novo: cadastra primeiro e já liga em seguida.
        const c = await fetch("/api/admin/clientes", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nome: inquilino.nome, cpf_cnpj: inquilino.cpf_cnpj, telefone: inquilino.telefone, email: inquilino.email, eh_inquilino: true }),
        });
        const cd = await c.json().catch(() => ({}));
        if (!c.ok) { setErro(cd.error || "Não foi possível cadastrar o inquilino."); return; }
        inquilinoId = cd.id;
      }
      const r = await fetch(`/api/admin/clientes/${clienteId}/vinculos`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inquilino_id: inquilinoId, imovel_id: imovel?.id, observacao }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setErro(d.error || "Não foi possível vincular."); return; }
      fechar();
      onMudou();
    } catch {
      setErro("Erro de conexão com o servidor.");
    } finally {
      setSalvando(false);
    }
  };

  const remover = async (v: VinculoLinha) => {
    if (!confirm(`Remover o vínculo com ${v.nome}?\n\nSó o vínculo é removido: o cadastro e os contratos continuam.`)) return;
    const r = await fetch(`/api/admin/clientes/${clienteId}/vinculos?vinculo_id=${v.vinculo_id}`, { method: "DELETE" });
    if (r.ok) onMudou();
    else alert((await r.json().catch(() => ({}))).error || "Não foi possível remover.");
  };

  // Inquilinos por contrato que também estão ligados à mão aparecem uma vez só (com a etiqueta "contrato").
  const idsManuais = new Set(vinculosInquilinos.map((v) => v.cliente_id));
  const soContrato = inquilinosPorContrato.filter((i) => !idsManuais.has(i.cliente_id));
  const porContrato = new Map(inquilinosPorContrato.map((i) => [i.cliente_id, i.contratos]));
  const total = vinculosInquilinos.length + soContrato.length;

  if (!ehProprietario && vinculosInquilinos.length === 0 && vinculosProprietarios.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
        <h2 className="text-xs font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
          <Users size={14} className="text-green-600" /> Inquilinos deste proprietário ({total})
        </h2>
        {!adicionando && podeGerir && (
          <button type="button" onClick={() => setAdicionando(true)}
            className="flex items-center gap-2 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-md transition-all">
            <UserPlus size={14} /> Vincular inquilino
          </button>
        )}
      </div>

      {adicionando && (
        <div className="bg-gray-50/70 border border-green-200 rounded-2xl p-5 mb-5 space-y-4">
          <p className="text-xs font-black text-gray-500 uppercase tracking-widest flex items-center gap-2"><Link2 size={14} className="text-green-600" /> Novo vínculo (sem contrato)</p>
          {erro && (
            <div className="flex gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm font-medium" role="alert">
              <AlertCircle size={16} className="flex-shrink-0 mt-0.5" /> {erro}
            </div>
          )}
          <div>
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Inquilino *</label>
            <SeletorCliente papel="inquilino" valor={inquilino} onChange={setInquilino} obrigatorio />
          </div>
          <div>
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Imóvel (opcional)</label>
            {imovel ? (
              <CartaoImovel im={imovel} onTrocar={() => setImovel(null)} />
            ) : (
              <SeletorImovel imoveis={imoveis} carregando={carregandoImoveis} tipoContrato="locacao" onEscolher={setImovel} />
            )}
          </div>
          <div>
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Observação (opcional)</label>
            <input value={observacao} onChange={(e) => setObservacao(e.target.value)} maxLength={500}
              className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:border-green-500"
              placeholder="Ex: aluga o apartamento 11, contrato em papel na pasta 7" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={fechar} className="px-5 py-2.5 rounded-xl font-bold text-sm text-gray-600 hover:bg-gray-100">Cancelar</button>
            <button type="button" onClick={salvar} disabled={salvando}
              className="bg-gradient-to-r from-green-600 to-green-700 text-white px-6 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 disabled:opacity-60">
              {salvando ? <Loader2 className="animate-spin" size={16} /> : <Link2 size={16} />} Vincular
            </button>
          </div>
        </div>
      )}

      {total === 0 ? (
        <p className="text-sm text-gray-400 font-medium bg-gray-50 rounded-xl px-4 py-6 text-center">
          Nenhum inquilino vinculado. Use &quot;Vincular inquilino&quot; para ligar alguém a este proprietário sem criar contrato.
        </p>
      ) : (
        <div className="space-y-2">
          {vinculosInquilinos.map((v) => (
            <div key={v.vinculo_id} className="flex items-center gap-3 bg-gray-50 rounded-xl px-4 py-3">
              {v.imovel_id ? (
                <a href={`/admin/imovel/${v.imovel_id}`} target="_blank" rel="noopener noreferrer" className="flex-shrink-0" title="Abrir os dados do imóvel em outra aba">
                  {v.imovel_imagem
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={v.imovel_imagem} alt="" loading="lazy" className="w-20 h-14 rounded-lg object-cover bg-gray-100" />
                    : <div className="w-20 h-14 rounded-lg bg-gray-100 text-gray-300 flex items-center justify-center"><ImageOff size={18} /></div>}
                </a>
              ) : (
                <div className="w-9 h-9 rounded-full bg-green-100 text-green-800 text-xs font-black flex items-center justify-center flex-shrink-0">
                  {v.nome.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase()}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <Link href={`/admin/clientes/${v.cliente_id}`} className="font-bold text-sm text-gray-900 hover:text-green-700">{v.nome}</Link>
                <p className="text-xs text-gray-500 truncate">{[numeroCodigo(v.codigo), v.telefone].filter(Boolean).join(" · ")}</p>
                {v.imovel_id && (
                  <a href={`/admin/imovel/${v.imovel_id}`} target="_blank" rel="noopener noreferrer" title="Abrir os dados do imóvel em outra aba"
                    className="inline-flex items-center gap-1 text-xs text-gray-700 font-bold hover:text-green-700 mt-0.5"><Home size={11} /> {v.imovel_codigo ? `#${v.imovel_codigo} ` : ""}{v.imovel_titulo} <ExternalLink size={10} className="text-gray-400" /></a>
                )}
                {v.observacao && <p className="text-xs text-gray-600 mt-0.5">{v.observacao}</p>}
              </div>
              {porContrato.has(v.cliente_id) && (
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-blue-100 text-blue-800 flex items-center gap-1"><FileText size={10} /> {porContrato.get(v.cliente_id)} contrato(s)</span>
              )}
              <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-green-100 text-green-800">Vínculo manual</span>
              {podeGerir && <button type="button" onClick={() => remover(v)} title="Remover vínculo" className="p-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg"><Trash2 size={14} /></button>}
            </div>
          ))}
          {soContrato.map((i) => (
            <div key={i.cliente_id} className="flex items-center gap-3 bg-gray-50 rounded-xl px-4 py-3">
              {i.imovel_id ? (
                <a href={`/admin/imovel/${i.imovel_id}`} target="_blank" rel="noopener noreferrer" className="flex-shrink-0" title="Abrir os dados do imóvel em outra aba">
                  {i.imovel_imagem
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={i.imovel_imagem} alt="" loading="lazy" className="w-20 h-14 rounded-lg object-cover bg-gray-100" />
                    : <div className="w-20 h-14 rounded-lg bg-gray-100 text-gray-300 flex items-center justify-center"><ImageOff size={18} /></div>}
                </a>
              ) : (
                <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-800 text-xs font-black flex items-center justify-center flex-shrink-0">
                  {i.nome.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase()}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <Link href={`/admin/clientes/${i.cliente_id}`} className="font-bold text-sm text-gray-900 hover:text-green-700">{i.nome}</Link>
                <p className="text-xs text-gray-500">{[numeroCodigo(i.codigo), i.telefone].filter(Boolean).join(" · ")}</p>
                {i.imovel_id && (
                  <a href={`/admin/imovel/${i.imovel_id}`} target="_blank" rel="noopener noreferrer" title="Abrir os dados do imóvel em outra aba"
                    className="inline-flex items-center gap-1 text-xs text-gray-700 font-bold hover:text-green-700 mt-0.5"><Home size={11} /> {i.imovel_codigo ? `#${i.imovel_codigo} ` : ""}{i.imovel_titulo} <ExternalLink size={10} className="text-gray-400" /></a>
                )}
              </div>
              <Link href={`/admin/busca?cliente_id=${i.cliente_id}`}
                className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-blue-100 text-blue-800 flex items-center gap-1"><FileText size={10} /> {i.contratos} contrato(s)</Link>
            </div>
          ))}
        </div>
      )}

      {vinculosProprietarios.length > 0 && (
        <div className="mt-6 pt-5 border-t border-gray-100">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Esta pessoa é inquilina de (vínculo manual)</p>
          <div className="space-y-2">
            {vinculosProprietarios.map((v) => (
              <div key={v.vinculo_id} className="flex items-center gap-3 bg-gray-50 rounded-xl px-4 py-3">
                <div className="flex-1 min-w-0">
                  <Link href={`/admin/clientes/${v.cliente_id}`} className="font-bold text-sm text-gray-900 hover:text-green-700">{v.nome}</Link>
                  <p className="text-xs text-gray-500">{v.imovel_id ? `${v.imovel_codigo ? `#${v.imovel_codigo} ` : ""}${v.imovel_titulo}` : "Sem imóvel específico"}{v.observacao ? ` · ${v.observacao}` : ""}</p>
                </div>
                {podeGerir && <button type="button" onClick={() => remover(v)} title="Remover vínculo" className="p-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg"><Trash2 size={14} /></button>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
