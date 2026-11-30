"use client";

import { useEffect, useState, Suspense } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Edit, Loader2, Home, User, KeyRound, CalendarClock, CalendarRange, Briefcase, Building2,
  Paperclip, CheckCircle2, Trash2, Archive, Phone, FilePlus2, ShieldCheck, History, Info, Users, ExternalLink, ImageOff,
} from "lucide-react";
import EnvioDocumentos from "@/components/documentos/EnvioDocumentos";
import ItemDocumento from "@/components/documentos/ItemDocumento";
import { rotuloStatus, ROTULO_GARANTIA, type StatusContrato, type Garantia } from "@/lib/contratos";
import { formatarData, formatarMoeda, mesesEntre, descreverPrazo, formatarCpfCnpj } from "@/lib/texto";

interface Documento { id: number; tipo: string; nome_original: string; tamanho: number; incluido_por: string; incluido_em: string }
interface LinhaHistorico { id: number; acao: string; usuario: string; campo: string | null; antes: string | null; depois: string | null; em: string }

interface Contrato {
  id: number;
  codigo: string | null;
  tipo: "locacao" | "venda";
  valor_venda: number | null;
  forma_pagamento: string | null;
  honorarios_percentual: number | null;
  garantia_tipo: Garantia | null;
  garantia_valor: number | null;
  garantia_obs: string | null;
  status: StatusContrato;
  origem: "sistema" | "legado";
  valor_aluguel: number;
  dia_vencimento: number;
  data_inicio: string | null;
  data_fim: string | null;
  data_entrega_chaves: string | null;
  periodo_reajuste_meses: number;
  proximo_reajuste_calculado: string | null;
  finalidade: string | null;
  numero_pasta: string | null;
  observacoes: string | null;
  corretor_responsavel: string | null;
  corretor_nome: string | null;
  imovel_id: number | null;
  imovel_codigo: string | null;
  imovel_titulo: string | null;
  imovel_tipo: string | null;
  imovel_endereco: string | null;
  imovel_bairro: string | null;
  imovel_cidade: string | null;
  imovel_imagem: string | null;
  imovel_codigo_legado: string | null;
  imovel_endereco_legado: string | null;
  locatario_nome: string | null;
  locatario_cpf: string | null;
  locatario_telefone: string | null;
  locatario_email: string | null;
  inq_nome: string | null;
  inq_codigo: string | null;
  inq_cpf_cnpj: string | null;
  inq_telefone: string | null;
  inq_email: string | null;
  prop_id: number | null;
  prop_nome: string | null;
  prop_codigo: string | null;
  prop_cpf_cnpj: string | null;
  prop_telefone: string | null;
  prop_email: string | null;
  fia_id: number | null;
  fia_nome: string | null;
  fia_codigo: string | null;
  fia_cpf_cnpj: string | null;
  fia_telefone: string | null;
  fia_email: string | null;
  documentos: Documento[];
  historico: LinhaHistorico[];
  pode_gerir: boolean;
}

const COR_STATUS: Record<string, string> = { ativo: "bg-green-600", encerrado: "bg-gray-500", rescindido: "bg-red-600" };

type Aba = "info" | "partes" | "garantia" | "documentos" | "historico";
const ROTULO_ACAO: Record<string, string> = { criou: "Criou o contrato", alterou: "Alterou", excluiu: "Excluiu" };

function Campo({ rotulo, valor, icone: Icone }: { rotulo: string; valor: React.ReactNode; icone?: React.ElementType }) {
  return (
    <div>
      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1">{Icone && <Icone size={12} />} {rotulo}</p>
      <p className="font-bold text-gray-800 text-sm mt-0.5">{valor || "—"}</p>
    </div>
  );
}

function CartaoPessoa({ titulo, nome, codigo, documento, telefone, email, id }: {
  titulo: string; nome: string | null; codigo: string | null; documento: string | null; telefone: string | null; email: string | null; id?: number | null;
}) {
  return (
    <div className="bg-gray-50 rounded-2xl p-5 space-y-1">
      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1"><User size={12} /> {titulo}</p>
      {nome ? (
        <>
          {id ? <Link href={`/admin/clientes/${id}`} className="font-bold text-gray-900 hover:text-green-700 block">{nome}</Link> : <p className="font-bold text-gray-900">{nome}</p>}
          <p className="text-xs text-gray-500">{[codigo, documento ? formatarCpfCnpj(documento) : null].filter(Boolean).join(" · ")}</p>
          {(telefone || email) && <p className="text-xs text-gray-600 flex items-center gap-1"><Phone size={11} /> {[telefone, email].filter(Boolean).join(" · ")}</p>}
        </>
      ) : (
        <p className="text-sm text-gray-400 font-medium">Não informado</p>
      )}
    </div>
  );
}

function Cartao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
      <h2 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-5">{titulo}</h2>
      {children}
    </div>
  );
}

function DetalheContrato() {
  const { id } = useParams() as { id: string };
  const router = useRouter();
  const parametros = useSearchParams();
  const salvo = parametros.get("salvo") === "1";
  const gerado = parametros.get("gerado") === "1";

  const [contrato, setContrato] = useState<Contrato | null>(null);
  const [erro, setErro] = useState("");
  const [versao, setVersao] = useState(0);
  const abaUrl = parametros.get("aba");
  const [aba, setAba] = useState<Aba>((["info", "partes", "garantia", "documentos", "historico"] as string[]).includes(abaUrl || "") ? (abaUrl as Aba) : "info");
  const [aviso, setAviso] = useState(salvo ? "Contrato salvo com sucesso." : gerado ? "Documento gerado e guardado nos documentos do contrato." : "");
  const [fotoFalhou, setFotoFalhou] = useState(false);

  useEffect(() => {
    let ativo = true;
    fetch(`/api/admin/locacoes/${id}`)
      .then(async (res) => {
        const data = await res.json();
        if (!ativo) return;
        if (res.ok) setContrato(data);
        else setErro(data.error || "Erro ao carregar contrato");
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
    if (!contrato) return;
    if (!confirm(`Excluir o contrato ${contrato.codigo ?? ""}? Esta ação não pode ser desfeita.`)) return;
    const res = await fetch(`/api/admin/locacoes/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (res.ok) router.push("/admin/locacoes");
    else alert(data.error || "Erro ao excluir contrato.");
  };

  if (erro) return (
    <div className="text-center py-20">
      <p className="text-gray-600 font-bold">{erro}</p>
      <Link href="/admin/locacoes" className="text-green-700 font-bold text-sm mt-4 inline-block">Voltar para contratos</Link>
    </div>
  );
  if (!contrato) return (
    <div className="text-center py-20 flex flex-col items-center gap-4">
      <Loader2 className="animate-spin text-green-700" size={40} />
      <p className="text-gray-500 font-bold">Carregando contrato...</p>
    </div>
  );

  const c = contrato;
  const venda = c.tipo === "venda";
  const gestor = c.pode_gerir;
  const inquilinoNome = c.inq_nome || c.locatario_nome;
  const imovelDescricao = c.imovel_id
    ? `${c.imovel_codigo ? `#${c.imovel_codigo} — ` : ""}${c.imovel_titulo ?? ""}`
    : c.imovel_codigo_legado ? `#${c.imovel_codigo_legado}` : "Imóvel não informado";
  const enderecoCompleto = c.imovel_id ? [c.imovel_endereco, c.imovel_bairro, c.imovel_cidade].filter(Boolean).join(", ") : c.imovel_endereco_legado;
  const prazoMeses = mesesEntre(c.data_inicio, c.data_fim);

  const abas: { v: Aba; r: string; I: React.ElementType; so?: "gestor" | "locacao" }[] = [
    { v: "info", r: "Informações", I: Info },
    { v: "partes", r: venda ? "Comprador e vendedor" : "Inquilino e proprietário", I: Users },
    { v: "garantia", r: "Garantia", I: ShieldCheck, so: "locacao" },
    { v: "documentos", r: `Documentos (${c.documentos.length})`, I: Paperclip, so: "gestor" },
    { v: "historico", r: "Histórico", I: History, so: "gestor" },
  ];
  const abasVisiveis = abas.filter((a) => (a.so === "gestor" ? gestor : a.so === "locacao" ? !venda : true));

  return (
    <div className="max-w-5xl mx-auto pb-20 px-4 space-y-6">
      {aviso && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 rounded-2xl px-5 py-3 text-sm font-bold mt-6" role="status">
          <CheckCircle2 size={16} /> {aviso}
        </div>
      )}

      {/* CABEÇALHO: foto do imóvel, código, status, inquilino, imóvel e endereço */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pt-6">
        <div className="flex items-start gap-4 min-w-0">
          <Link href="/admin/locacoes" className="p-3 bg-white hover:bg-gray-100 rounded-2xl shadow-sm text-gray-500 transition-all border border-gray-100 flex-shrink-0"><ArrowLeft size={24} /></Link>
          {c.imovel_id && (
            <a href={`/admin/imovel/${c.imovel_id}`} target="_blank" rel="noopener noreferrer" title="Abrir os dados do imóvel em outra aba" className="flex-shrink-0 hidden sm:block">
              {c.imovel_imagem && !fotoFalhou ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.imovel_imagem} alt="" onError={() => setFotoFalhou(true)} className="w-32 h-24 rounded-2xl object-cover border border-gray-100 shadow-sm hover:shadow-lg transition-shadow" />
              ) : (
                <div className="w-32 h-24 rounded-2xl bg-gray-100 text-gray-300 flex items-center justify-center"><ImageOff size={28} /></div>
              )}
            </a>
          )}
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black text-green-700 bg-green-50 border border-green-200 px-2.5 py-1 rounded-lg">{c.codigo || `#${c.id}`}</span>
              <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${venda ? "bg-blue-100 text-blue-800" : "bg-green-100 text-green-800"}`}>{venda ? "Venda" : "Locação"}</span>
              <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase text-white ${COR_STATUS[c.status] ?? "bg-gray-500"}`}>{rotuloStatus(c.status, c.tipo)}</span>
              {c.origem === "legado" && (
                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-800 flex items-center gap-1"><Archive size={11} /> Antigo</span>
              )}
            </div>
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">{inquilinoNome}</h1>
            {c.imovel_id ? (
              <a href={`/admin/imovel/${c.imovel_id}`} target="_blank" rel="noopener noreferrer"
                className="text-gray-700 hover:text-green-700 text-sm font-bold flex items-center gap-1 w-fit" title="Abrir os dados do imóvel em outra aba">
                <Home size={14} /> {imovelDescricao} <ExternalLink size={12} className="text-gray-400" />
              </a>
            ) : (
              <p className="text-gray-700 text-sm font-bold flex items-center gap-1"><Home size={14} /> {imovelDescricao}</p>
            )}
            <p className="text-gray-500 text-sm">{enderecoCompleto || "Endereço não informado"}</p>
          </div>
        </div>
        {gestor && (
          <div className="flex gap-2 flex-shrink-0">
            <Link href={`/admin/locacoes/editar/${c.id}`} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-xl font-bold text-sm transition-all shadow-lg"><Edit size={16} /> Editar</Link>
            <button onClick={excluir} title="Excluir contrato" className="px-4 py-3 bg-red-100 hover:bg-red-200 text-red-700 rounded-xl font-bold text-sm transition-all"><Trash2 size={16} /></button>
          </div>
        )}
      </div>

      {/* ABAS */}
      <div className="flex gap-1 border-b border-gray-200 overflow-x-auto">
        {abasVisiveis.map(({ v, r, I }) => (
          <button key={v} onClick={() => setAba(v)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 -mb-px transition-all whitespace-nowrap
              ${aba === v ? "border-green-600 text-green-700" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
            <I size={16} /> {r}
          </button>
        ))}
      </div>

      {/* INFORMAÇÕES */}
      {aba === "info" && (
        <div className="space-y-6">
          {venda ? (
            <Cartao titulo="Condições da venda">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <Campo rotulo="Valor da venda" valor={<span className="text-green-700 font-black">{formatarMoeda(c.valor_venda)}</span>} />
                <Campo rotulo="Data do contrato" valor={formatarData(c.data_inicio)} />
                <Campo rotulo="Prazo final" valor={formatarData(c.data_fim)} />
                <Campo rotulo="Entrega das chaves" valor={formatarData(c.data_entrega_chaves)} icone={KeyRound} />
                <Campo rotulo="Honorários" valor={c.honorarios_percentual != null ? `${c.honorarios_percentual}%` : null} />
                <Campo rotulo="Valor dos honorários" valor={c.honorarios_percentual != null && c.valor_venda ? formatarMoeda((Number(c.valor_venda) * Number(c.honorarios_percentual)) / 100) : null} />
                <div className="col-span-2"><Campo rotulo="Forma de pagamento" valor={c.forma_pagamento ? <span className="whitespace-pre-line font-medium">{c.forma_pagamento}</span> : null} /></div>
              </div>
            </Cartao>
          ) : (
            <Cartao titulo="Prazos e valores">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <Campo rotulo="Valor do aluguel" valor={<span className="text-green-700 font-black">{formatarMoeda(c.valor_aluguel)}</span>} />
                <Campo rotulo="Vencimento" valor={`Todo dia ${c.dia_vencimento}`} />
                <Campo rotulo="Tempo total" valor={descreverPrazo(prazoMeses)} icone={CalendarRange} />
                <Campo rotulo="Entrega das chaves" valor={formatarData(c.data_entrega_chaves)} icone={KeyRound} />
                <Campo rotulo="Início" valor={formatarData(c.data_inicio)} />
                <Campo rotulo="Término" valor={formatarData(c.data_fim)} />
                <Campo rotulo="Reajuste" valor={`A cada ${c.periodo_reajuste_meses} ${c.periodo_reajuste_meses === 1 ? "mês" : "meses"}`} icone={CalendarClock} />
                <Campo rotulo="Próximo reajuste" valor={formatarData(c.proximo_reajuste_calculado)} />
              </div>
            </Cartao>
          )}

          <Cartao titulo="Responsável e imóvel">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <Campo rotulo="Corretor responsável" valor={c.corretor_nome || c.corretor_responsavel} icone={Briefcase} />
              <Campo rotulo="Finalidade" valor={c.finalidade ? c.finalidade[0].toUpperCase() + c.finalidade.slice(1) : null} icone={Building2} />
              <Campo rotulo="Tipo do imóvel" valor={c.imovel_tipo} />
              <Campo rotulo="Pasta física" valor={c.numero_pasta} icone={Archive} />
            </div>
          </Cartao>

          {c.observacoes && (
            <Cartao titulo="Observações"><p className="text-gray-700 text-sm whitespace-pre-line">{c.observacoes}</p></Cartao>
          )}
        </div>
      )}

      {/* PARTES */}
      {aba === "partes" && (
        <Cartao titulo="Partes do contrato">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <CartaoPessoa titulo={venda ? "Comprador" : "Inquilino"} nome={inquilinoNome} codigo={c.inq_codigo}
              documento={c.inq_cpf_cnpj || c.locatario_cpf} telefone={c.inq_telefone || c.locatario_telefone} email={c.inq_email || c.locatario_email} />
            <CartaoPessoa titulo={venda ? "Vendedor (proprietário)" : "Proprietário"} nome={c.prop_nome} codigo={c.prop_codigo} id={c.prop_id}
              documento={c.prop_cpf_cnpj} telefone={c.prop_telefone} email={c.prop_email} />
          </div>
        </Cartao>
      )}

      {/* GARANTIA (só locação) */}
      {aba === "garantia" && !venda && (
        <Cartao titulo="Garantia do contrato">
          {!c.garantia_tipo ? (
            <p className="text-sm text-gray-400 font-medium bg-gray-50 rounded-xl px-4 py-8 text-center">Nenhuma garantia informada neste contrato.{gestor ? " Use \"Editar\" para cadastrar." : ""}</p>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <Campo rotulo="Tipo de garantia" valor={ROTULO_GARANTIA[c.garantia_tipo]} icone={ShieldCheck} />
                {c.garantia_valor != null && <Campo rotulo="Valor" valor={formatarMoeda(c.garantia_valor)} />}
              </div>
              {c.garantia_tipo === "fiador" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <CartaoPessoa titulo="Fiador" nome={c.fia_nome} codigo={c.fia_codigo} id={c.fia_id} documento={c.fia_cpf_cnpj} telefone={c.fia_telefone} email={c.fia_email} />
                </div>
              )}
              {c.garantia_obs && (
                <div><p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Observações da garantia</p><p className="text-sm text-gray-700 whitespace-pre-line">{c.garantia_obs}</p></div>
              )}
            </div>
          )}
        </Cartao>
      )}

      {/* DOCUMENTOS (gestores) */}
      {aba === "documentos" && gestor && (
        <Cartao titulo="Documentos do contrato">
          <div className="mb-6">
            <EnvioDocumentos
              vinculo={{ locacao_id: c.id }}
              onConcluido={() => setVersao((v) => v + 1)}
              acoes={venda ? (
                c.prop_id ? (
                  <Link href={`/admin/documentos/gerar?modelo=intermediacao_venda&cliente_id=${c.prop_id}${c.imovel_id ? `&imovel_id=${c.imovel_id}` : ""}`}
                    className="flex items-center gap-2 bg-gradient-to-r from-green-600 to-green-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-md whitespace-nowrap">
                    <FilePlus2 size={14} /> Gerar contrato de intermediação
                  </Link>
                ) : undefined
              ) : (
                <Link href={`/admin/documentos/gerar?locacao_id=${c.id}`}
                  className="flex items-center gap-2 bg-gradient-to-r from-green-600 to-green-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-md whitespace-nowrap">
                  <FilePlus2 size={14} /> Gerar documento
                </Link>
              )}
            />
          </div>
          {c.documentos.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
              <Paperclip className="mx-auto text-gray-300 mb-3" size={40} />
              <p className="text-gray-600 font-bold">Nenhum documento anexado a este contrato.</p>
              <p className="text-gray-400 text-sm mt-1">Use &quot;Anexar PDF&quot; ou &quot;Gerar documento&quot; acima.</p>
            </div>
          ) : (
            <div className="space-y-2">{c.documentos.map((d) => <ItemDocumento key={d.id} doc={d} onExcluido={() => setVersao((v) => v + 1)} />)}</div>
          )}
        </Cartao>
      )}

      {/* HISTÓRICO (gestores) */}
      {aba === "historico" && gestor && (
        <Cartao titulo="Quem alterou este contrato">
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
        </Cartao>
      )}
    </div>
  );
}

export default function DetalheContratoPage() {
  return (
    <Suspense>
      <DetalheContrato />
    </Suspense>
  );
}
