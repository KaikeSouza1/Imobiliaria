"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Edit, Trash2, Loader2, User, MapPin, Phone, FileText, Home, Paperclip, CheckCircle2, Search, FilePlus2,
  Info, Users, History, ImageOff, ExternalLink, Archive,
} from "lucide-react";
import EnvioDocumentos from "@/components/documentos/EnvioDocumentos";
import ItemDocumento, { type DocumentoResumo } from "@/components/documentos/ItemDocumento";
import type { ClienteCarregado } from "@/components/clientes/FormCliente";
import VinculosInquilinos, { type VinculoLinha, type InquilinoPorContrato } from "@/components/clientes/VinculosInquilinos";
import { enderecoCompleto } from "@/lib/clientes";
import { rotuloStatus } from "@/lib/contratos";
import { formatarCpfCnpj, formatarData, formatarMoeda, numeroCodigo } from "@/lib/texto";

interface ContratoDoCliente {
  id: number;
  codigo: string | null;
  status: string;
  tipo: "locacao" | "venda";
  valor_aluguel: number;
  valor_venda: number | null;
  data_inicio: string | null;
  data_fim: string | null;
  papel: "inquilino" | "proprietario";
  inquilino_nome: string | null;
  proprietario_nome: string | null;
  imovel_id: number | null;
  imovel_codigo: string | null;
  imovel_titulo: string | null;
  imovel_endereco: string | null;
  imovel_imagem: string | null;
}

interface ImovelDoCliente { id: number; codigo: string | null; titulo: string; tipo: string; endereco: string | null; bairro: string | null; cidade: string | null; status: string | null }
interface LinhaHistorico { id: number; acao: string; usuario: string; campo: string | null; antes: string | null; depois: string | null; em: string }

interface Painel extends ClienteCarregado {
  criado_em: string;
  contratos: ContratoDoCliente[];
  imoveis: ImovelDoCliente[];
  documentos: DocumentoResumo[];
  vinculos_inquilinos: VinculoLinha[];
  vinculos_proprietarios: VinculoLinha[];
  inquilinos_por_contrato: InquilinoPorContrato[];
  historico: LinhaHistorico[];
  pode_gerir: boolean;
}

type Aba = "info" | "relacoes" | "documentos" | "historico";
const COR_STATUS: Record<string, string> = { ativo: "bg-green-600", encerrado: "bg-gray-500", rescindido: "bg-red-600" };
const ROTULO_ACAO: Record<string, string> = { criou: "Criou o cadastro", alterou: "Alterou", excluiu: "Excluiu" };

function Campo({ rotulo, valor }: { rotulo: string; valor: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{rotulo}</p>
      <p className="font-bold text-gray-800 text-sm mt-0.5 break-words">{valor || "—"}</p>
    </div>
  );
}

function Miniatura({ url }: { url: string | null }) {
  const [falhou, setFalhou] = useState(false);
  if (!url || falhou) return <div className="w-20 h-14 rounded-lg bg-gray-100 text-gray-300 flex items-center justify-center flex-shrink-0"><ImageOff size={18} /></div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" loading="lazy" onError={() => setFalhou(true)} className="w-20 h-14 rounded-lg object-cover flex-shrink-0 bg-gray-100" />;
}

function PainelCliente() {
  const { id } = useParams() as { id: string };
  const router = useRouter();
  const sp = useSearchParams();
  const [c, setC] = useState<Painel | null>(null);
  const [erro, setErro] = useState("");
  const [versao, setVersao] = useState(0);
  const abaUrl = sp.get("aba");
  const [aba, setAba] = useState<Aba>((["info", "relacoes", "documentos", "historico"] as string[]).includes(abaUrl || "") ? (abaUrl as Aba) : sp.get("gerado") === "1" ? "documentos" : "info");
  const [aviso, setAviso] = useState(
    sp.get("salvo") === "1" ? "Cliente salvo com sucesso." : sp.get("gerado") === "1" ? "Documento gerado e guardado no cadastro." : ""
  );

  useEffect(() => {
    let ativo = true;
    fetch(`/api/admin/clientes/${id}`)
      .then(async (r) => {
        const d = await r.json();
        if (!ativo) return;
        if (r.ok) setC(d);
        else setErro(d.error || "Erro ao carregar cliente");
      })
      .catch(() => ativo && setErro("Erro de conexão com o servidor."));
    return () => { ativo = false; };
  }, [id, versao]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(""), 4000);
    return () => clearTimeout(t);
  }, [aviso]);

  const excluir = async () => {
    if (!c) return;
    if (!confirm(`Excluir o cadastro de ${c.nome}?\n\nOs dados pessoais serão apagados definitivamente.`)) return;
    const r = await fetch(`/api/admin/clientes/${id}`, { method: "DELETE" });
    const d = await r.json().catch(() => ({}));
    if (r.ok) router.push("/admin/clientes");
    else alert(d.error || "Não foi possível excluir.");
  };

  if (erro) return (
    <div className="text-center py-20">
      <p className="text-gray-600 font-bold">{erro}</p>
      <Link href="/admin/clientes" className="text-green-700 font-bold text-sm mt-4 inline-block">Voltar para clientes</Link>
    </div>
  );
  if (!c) return (
    <div className="text-center py-20 flex flex-col items-center gap-4">
      <Loader2 className="animate-spin text-green-700" size={40} />
      <p className="text-gray-500 font-bold">Carregando cliente...</p>
    </div>
  );

  const gestor = c.pode_gerir;
  const endereco = enderecoCompleto(c);
  const totalRelacoes = c.contratos.length + c.vinculos_inquilinos.length + c.inquilinos_por_contrato.length;

  const abas: { v: Aba; r: string; I: React.ElementType; so?: "gestor" }[] = [
    { v: "info", r: "Informações", I: Info },
    { v: "relacoes", r: `Contratos e vínculos (${totalRelacoes})`, I: Users },
    { v: "documentos", r: `Documentos (${c.documentos.length})`, I: Paperclip, so: "gestor" },
    { v: "historico", r: "Histórico", I: History, so: "gestor" },
  ];

  return (
    <div className="max-w-5xl mx-auto pb-20 px-4 space-y-6">
      {aviso && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 rounded-2xl px-5 py-3 text-sm font-bold mt-6" role="status">
          <CheckCircle2 size={16} /> {aviso}
        </div>
      )}

      {/* CABEÇALHO */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pt-6">
        <div className="flex items-start gap-4">
          <Link href="/admin/clientes" className="p-3 bg-white hover:bg-gray-100 rounded-2xl shadow-sm text-gray-500 transition-all border border-gray-100">
            <ArrowLeft size={24} />
          </Link>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              {c.codigo && <span className="text-xs font-black text-green-700 bg-green-50 border border-green-200 px-2.5 py-1 rounded-lg" title="Número do cliente">Nº {numeroCodigo(c.codigo)}</span>}
              {c.eh_inquilino && <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase bg-green-100 text-green-800">Inquilino</span>}
              {c.eh_proprietario && <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase bg-orange-100 text-orange-800">Proprietário</span>}
              {c.numero_pasta && <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase bg-gray-100 text-gray-600 flex items-center gap-1"><Archive size={10} /> Pasta {c.numero_pasta}</span>}
            </div>
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">{c.nome}</h1>
            <p className="text-gray-600 text-sm flex items-center gap-2 flex-wrap">
              {c.telefone && <span className="flex items-center gap-1 font-semibold"><Phone size={13} /> {c.telefone}</span>}
              {c.email && <span>{c.email}</span>}
              {gestor && c.cpf_cnpj && <span className="text-gray-400">{formatarCpfCnpj(c.cpf_cnpj)}</span>}
              {!c.telefone && !c.email && !(gestor && c.cpf_cnpj) && <span className="text-gray-400">Sem contato cadastrado</span>}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`/admin/busca?cliente_id=${c.id}`} title="Ver na busca global"
            className="px-4 py-3 bg-white border border-gray-200 hover:bg-green-50 text-gray-700 rounded-xl font-bold text-sm flex items-center gap-2"><Search size={16} /></Link>
          {gestor && (
            <>
              <Link href={`/admin/clientes/${c.id}/editar`}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-xl font-bold text-sm transition-all shadow-lg"><Edit size={16} /> Editar</Link>
              <button onClick={excluir} title="Excluir cadastro" className="px-4 py-3 bg-red-100 hover:bg-red-200 text-red-700 rounded-xl font-bold text-sm"><Trash2 size={16} /></button>
            </>
          )}
        </div>
      </div>

      {/* ABAS */}
      <div className="flex gap-1 border-b border-gray-200 overflow-x-auto">
        {abas.filter((a) => a.so !== "gestor" || gestor).map(({ v, r, I }) => (
          <button key={v} onClick={() => setAba(v)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 -mb-px transition-all whitespace-nowrap
              ${aba === v ? "border-green-600 text-green-700" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
            <I size={16} /> {r}
          </button>
        ))}
      </div>

      {/* INFORMAÇÕES */}
      {aba === "info" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h2 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-5 flex items-center gap-2"><Phone size={14} className="text-green-600" /> Contato</h2>
            <div className="grid grid-cols-2 gap-5">
              <Campo rotulo="Telefone" valor={c.telefone} />
              <Campo rotulo="E-mail" valor={c.email} />
              <Campo rotulo="Pasta física" valor={c.numero_pasta} />
              <Campo rotulo="Número" valor={numeroCodigo(c.codigo)} />
            </div>
          </div>
          {gestor ? (
            <>
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                <h2 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-5 flex items-center gap-2"><User size={14} className="text-green-600" /> Dados pessoais</h2>
                <div className="grid grid-cols-2 gap-5">
                  <Campo rotulo={c.cpf_cnpj && c.cpf_cnpj.length === 14 ? "CNPJ" : "CPF"} valor={c.cpf_cnpj && formatarCpfCnpj(c.cpf_cnpj)} />
                  <Campo rotulo="RG" valor={c.rg} />
                  <Campo rotulo="Nascimento" valor={c.data_nascimento && formatarData(c.data_nascimento)} />
                  <Campo rotulo="Estado civil" valor={c.estado_civil} />
                  <Campo rotulo="Profissão" valor={c.profissao} />
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 lg:col-span-2">
                <h2 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-5 flex items-center gap-2"><MapPin size={14} className="text-green-600" /> Endereço</h2>
                <Campo rotulo="Endereço" valor={endereco} />
                {c.observacoes && (
                  <div className="mt-5 pt-5 border-t border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Observações</p>
                    <p className="text-sm text-gray-700 whitespace-pre-line">{c.observacoes}</p>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-gray-50 rounded-2xl border border-dashed border-gray-200 p-6 flex items-center text-sm text-gray-500">
              Dados pessoais (CPF, RG, nascimento e endereço) ficam visíveis apenas para a gestão.
            </div>
          )}
        </div>
      )}

      {/* CONTRATOS E VÍNCULOS */}
      {aba === "relacoes" && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h2 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-5 flex items-center gap-2"><FileText size={14} className="text-green-600" /> Contratos ({c.contratos.length})</h2>
            {c.contratos.length === 0 ? (
              <p className="text-sm text-gray-400 font-medium bg-gray-50 rounded-xl px-4 py-6 text-center">Nenhum contrato vinculado.</p>
            ) : (
              <div className="space-y-2">
                {c.contratos.map((k) => (
                  <div key={k.id} className="flex flex-col md:flex-row md:items-center gap-3 bg-gray-50 hover:bg-green-50/60 rounded-xl px-4 py-3 transition-colors">
                    {/* foto do imóvel; clicar abre os dados do imóvel em outra aba */}
                    {k.imovel_id ? (
                      <a href={`/admin/imovel/${k.imovel_id}`} target="_blank" rel="noopener noreferrer" title="Abrir os dados do imóvel em outra aba"><Miniatura url={k.imovel_imagem} /></a>
                    ) : <Miniatura url={null} />}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link href={`/admin/locacoes/${k.id}`} className="font-black text-gray-900 text-sm hover:text-green-700">{k.codigo || `#${k.id}`}</Link>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${k.tipo === "venda" ? "bg-blue-100 text-blue-800" : "bg-green-100 text-green-800"}`}>{k.tipo === "venda" ? "Venda" : "Locação"}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase text-white ${COR_STATUS[k.status] ?? "bg-gray-500"}`}>{rotuloStatus(k.status, k.tipo)}</span>
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-lg ${k.papel === "inquilino" ? "bg-green-100 text-green-800" : "bg-orange-100 text-orange-800"}`}>
                          {k.tipo === "venda"
                            ? k.papel === "inquilino" ? `comprador · vend. ${k.proprietario_nome || "—"}` : `vendedor · comp. ${k.inquilino_nome || "—"}`
                            : k.papel === "inquilino" ? `inquilino · prop. ${k.proprietario_nome || "—"}` : `proprietário · inq. ${k.inquilino_nome || "—"}`}
                        </span>
                      </div>
                      {k.imovel_id ? (
                        <a href={`/admin/imovel/${k.imovel_id}`} target="_blank" rel="noopener noreferrer"
                          className="text-xs text-gray-600 hover:text-green-700 flex items-center gap-1 w-fit" title="Abrir os dados do imóvel em outra aba">
                          {[k.imovel_codigo && `#${k.imovel_codigo}`, k.imovel_titulo, k.imovel_endereco].filter(Boolean).join(" — ")} <ExternalLink size={11} className="text-gray-400 flex-shrink-0" />
                        </a>
                      ) : (
                        <p className="text-xs text-gray-600">{[k.imovel_codigo && `#${k.imovel_codigo}`, k.imovel_titulo, k.imovel_endereco].filter(Boolean).join(" — ")}</p>
                      )}
                    </div>
                    <span className="text-xs text-gray-500 whitespace-nowrap">{formatarData(k.data_inicio)} a {formatarData(k.data_fim)}</span>
                    <span className="text-sm font-black text-green-700 whitespace-nowrap">{formatarMoeda(k.tipo === "venda" ? k.valor_venda : k.valor_aluguel)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <VinculosInquilinos
            clienteId={c.id}
            ehProprietario={c.eh_proprietario}
            podeGerir={gestor}
            vinculosInquilinos={c.vinculos_inquilinos}
            vinculosProprietarios={c.vinculos_proprietarios}
            inquilinosPorContrato={c.inquilinos_por_contrato}
            onMudou={() => setVersao((v) => v + 1)}
          />

          {(c.eh_proprietario || c.imoveis.length > 0) && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
              <h2 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-5 flex items-center gap-2"><Home size={14} className="text-green-600" /> Imóveis deste proprietário ({c.imoveis.length})</h2>
              {c.imoveis.length === 0 ? (
                <p className="text-sm text-gray-400 font-medium bg-gray-50 rounded-xl px-4 py-6 text-center">
                  Nenhum imóvel do site vinculado. O vínculo é feito automaticamente ao cadastrar um contrato com este proprietário.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {c.imoveis.map((i) => (
                    <a key={i.id} href={`/admin/imovel/${i.id}`} target="_blank" rel="noopener noreferrer" className="bg-gray-50 hover:bg-green-50 rounded-xl px-4 py-3 transition-colors">
                      <p className="font-bold text-sm text-gray-900 truncate">{i.codigo ? `#${i.codigo} — ` : ""}{i.titulo}</p>
                      <p className="text-xs text-gray-500 truncate">{[i.endereco, i.bairro, i.cidade].filter(Boolean).join(", ")}</p>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* DOCUMENTOS PESSOAIS (gestores) */}
      {aba === "documentos" && gestor && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-4 flex items-center gap-2"><Paperclip size={14} className="text-green-600" /> Documentos pessoais ({c.documentos.length})</h2>
          <div className="mb-5">
            {/* tudo em uma linha só: gerar contratos + tipo + anexar PDF */}
            <EnvioDocumentos
              vinculo={{ cliente_id: c.id }}
              tipoInicial="documento_pessoal"
              onConcluido={() => setVersao((v) => v + 1)}
              acoes={c.eh_proprietario ? (
                <>
                  <Link href={`/admin/documentos/gerar?modelo=administracao_locacao&cliente_id=${c.id}`}
                    className="flex items-center gap-2 bg-gradient-to-r from-green-600 to-green-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-md whitespace-nowrap"><FilePlus2 size={14} /> Contrato de administração</Link>
                  <Link href={`/admin/documentos/gerar?modelo=intermediacao_venda&cliente_id=${c.id}`}
                    className="flex items-center gap-2 bg-white border border-gray-200 hover:border-green-400 text-gray-700 px-4 py-2.5 rounded-xl font-bold text-xs whitespace-nowrap"><FilePlus2 size={14} /> Contrato de venda</Link>
                  <span className="hidden lg:block w-px h-6 bg-gray-200" />
                </>
              ) : undefined}
            />
          </div>
          {c.documentos.length === 0 ? (
            <div className="text-center py-10 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
              <p className="text-gray-600 font-bold">Nenhum documento pessoal anexado.</p>
              <p className="text-gray-400 text-sm mt-1">RG, CPF, comprovante de renda ou de residência, em PDF.</p>
            </div>
          ) : (
            <div className="space-y-2">{c.documentos.map((d) => <ItemDocumento key={d.id} doc={d} onExcluido={() => setVersao((v) => v + 1)} />)}</div>
          )}
        </div>
      )}

      {/* HISTÓRICO (gestores) */}
      {aba === "historico" && gestor && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-5">Quem alterou este cadastro</h2>
          {c.historico.length === 0 ? (
            <p className="text-sm text-gray-400 font-medium bg-gray-50 rounded-xl px-4 py-8 text-center">
              Nenhuma alteração registrada. O histórico começou a ser guardado em 30/11/2026; alterações anteriores não aparecem aqui.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">
                    <th className="py-2 pr-4">Quando</th><th className="py-2 pr-4">Quem</th><th className="py-2 pr-4">O que</th><th className="py-2">De → Para</th>
                  </tr>
                </thead>
                <tbody>
                  {c.historico.map((h) => (
                    <tr key={h.id} className="border-b border-gray-50 align-top">
                      <td className="py-2.5 pr-4 text-xs text-gray-500 whitespace-nowrap">{new Date(h.em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</td>
                      <td className="py-2.5 pr-4 font-bold text-gray-800 capitalize">{h.usuario}</td>
                      <td className="py-2.5 pr-4 text-gray-700">{h.campo ?? ROTULO_ACAO[h.acao] ?? h.acao}</td>
                      <td className="py-2.5 text-gray-700">
                        {h.campo ? (<><span className="text-gray-400 line-through">{h.antes ?? "vazio"}</span> <span className="text-gray-400">→</span> <span className="font-bold">{h.depois ?? "vazio"}</span></>) : <span className="text-gray-400">{ROTULO_ACAO[h.acao]}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function PainelClientePage() {
  return (
    <Suspense>
      <PainelCliente />
    </Suspense>
  );
}
