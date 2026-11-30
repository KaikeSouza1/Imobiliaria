"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Save, Loader2, Home, AlertCircle, Archive, User, Hash, CalendarRange, Handshake, KeyRound, ShieldCheck, FileText } from "lucide-react";
import SeletorCliente, { type ValorCliente } from "./SeletorCliente";
import SeletorImovel, { CartaoImovel, type ImovelOpcao } from "./SeletorImovel";
import { STATUS_CONTRATO, rotuloStatus, finalidadePorTipo, GARANTIAS, ROTULO_GARANTIA, type TipoContrato, type Garantia } from "@/lib/contratos";

// Dados do contrato como vêm de GET /api/admin/locacoes/[id]
export interface ContratoCarregado {
  id: number;
  codigo: string | null;
  origem: "sistema" | "legado";
  status: string;
  imovel_id: number | null;
  imovel_codigo_legado: string | null;
  imovel_endereco_legado: string | null;
  inq_id: number | null;
  inq_nome: string | null;
  inq_codigo: string | null;
  prop_id: number | null;
  prop_nome: string | null;
  prop_codigo: string | null;
  locatario_nome: string | null;
  locatario_cpf: string | null;
  locatario_email: string | null;
  locatario_telefone: string | null;
  tipo?: TipoContrato;
  garantia_tipo?: Garantia | null;
  garantia_valor?: number | string | null;
  garantia_obs?: string | null;
  fia_id?: number | null;
  fia_nome?: string | null;
  fia_codigo?: string | null;
  valor_venda?: number | string | null;
  forma_pagamento?: string | null;
  honorarios_percentual?: number | string | null;
  valor_aluguel: number | string;
  dia_vencimento: number;
  data_inicio: string | null;
  data_fim: string | null;
  data_entrega_chaves: string | null;
  periodo_reajuste_meses: number;
  corretor_responsavel: string | null;
  finalidade: string | null;
  numero_pasta: string | null;
  observacoes: string | null;
}

// Mesmo padrão visual dos filtros da listagem: cartões compactos e campos de altura média.
const ETAPAS = 4;

const CLASSE_CARD = "bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-4";
const CLASSE_TITULO = "text-xs font-black text-gray-500 uppercase tracking-widest flex items-center gap-2";
const CLASSE_INPUT = "w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:border-green-500 focus:bg-white transition-all";
const CLASSE_LABEL = "text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 block";

const dataCurta = (v: string | null | undefined) => (v ? String(v).slice(0, 10) : "");

function clienteInicial(id: number | null, nome: string | null, codigo: string | null): ValorCliente {
  return id && nome ? { modo: "existente", id, nome, codigo: codigo || undefined } : null;
}

export default function FormContrato({ contrato, legadoInicial, tipoInicial }: { contrato?: ContratoCarregado; legadoInicial?: boolean; tipoInicial?: TipoContrato }) {
  const router = useRouter();
  const editando = !!contrato;

  const [imoveis, setImoveis] = useState<ImovelOpcao[]>([]);
  const [corretores, setCorretores] = useState<{ username: string; nome: string }[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState<string[]>([]);

  const [tipo, setTipo] = useState<TipoContrato>(contrato?.tipo ?? tipoInicial ?? "locacao");
  const [origem, setOrigem] = useState<"sistema" | "legado">(contrato?.origem ?? (legadoInicial ? "legado" : "sistema"));
  const [imovelForaDoSite, setImovelForaDoSite] = useState(
    !!contrato && !contrato.imovel_id && !!(contrato.imovel_codigo_legado || contrato.imovel_endereco_legado)
  );
  const [imoveisCarregando, setImoveisCarregando] = useState(true);
  const [etapa, setEtapa] = useState(1);
  const [fiador, setFiador] = useState<ValorCliente>(() => (contrato ? clienteInicial(contrato.fia_id ?? null, contrato.fia_nome ?? null, contrato.fia_codigo ?? null) : null));

  const [inquilino, setInquilino] = useState<ValorCliente>(() => {
    if (!contrato) return null;
    const existente = clienteInicial(contrato.inq_id, contrato.inq_nome, contrato.inq_codigo);
    if (existente) return existente;
    // Contrato anterior ao módulo: só tem os campos locatario_*. Ao salvar, vira um cliente.
    return contrato.locatario_nome
      ? { modo: "novo", nome: contrato.locatario_nome, cpf_cnpj: contrato.locatario_cpf || "", telefone: contrato.locatario_telefone || "", email: contrato.locatario_email || "" }
      : null;
  });
  const [proprietario, setProprietario] = useState<ValorCliente>(() =>
    contrato ? clienteInicial(contrato.prop_id, contrato.prop_nome, contrato.prop_codigo) : null
  );

  const [form, setForm] = useState({
    codigo: contrato?.codigo ?? "",
    status: contrato?.status ?? "ativo",
    imovel_id: contrato?.imovel_id ? String(contrato.imovel_id) : "",
    imovel_codigo_legado: contrato?.imovel_codigo_legado ?? "",
    imovel_endereco_legado: contrato?.imovel_endereco_legado ?? "",
    valor_aluguel: contrato ? String(contrato.valor_aluguel ?? "") : "",
    valor_venda: contrato?.valor_venda != null ? String(contrato.valor_venda) : "",
    forma_pagamento: contrato?.forma_pagamento ?? "",
    honorarios_percentual: contrato?.honorarios_percentual != null ? String(contrato.honorarios_percentual) : "",
    dia_vencimento: String(contrato?.dia_vencimento ?? 10),
    data_inicio: dataCurta(contrato?.data_inicio),
    data_fim: dataCurta(contrato?.data_fim),
    data_entrega_chaves: dataCurta(contrato?.data_entrega_chaves),
    periodo_reajuste_meses: String(contrato?.periodo_reajuste_meses ?? 12),
    corretor_responsavel: contrato?.corretor_responsavel ?? "",
    finalidade: contrato?.finalidade ?? "",
    numero_pasta: contrato?.numero_pasta ?? "",
    observacoes: contrato?.observacoes ?? "",
    garantia_tipo: contrato?.garantia_tipo ?? "",
    garantia_valor: contrato?.garantia_valor != null ? String(contrato.garantia_valor) : "",
    garantia_obs: contrato?.garantia_obs ?? "",
  });

  useEffect(() => {
    fetch("/api/imoveis").then((r) => r.json()).then((d) => setImoveis(Array.isArray(d) ? d : [])).finally(() => setImoveisCarregando(false));
    fetch("/api/admin/locacoes/opcoes").then((r) => r.json()).then((d) => setCorretores(d.corretores || []));
  }, []);

  const set = (campo: keyof typeof form, valor: string) => setForm((f) => ({ ...f, [campo]: valor }));
  const handle = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    set(e.target.name as keyof typeof form, e.target.value);

  const imovelSelecionado = imoveis.find((i) => String(i.id) === form.imovel_id);

  const escolherImovel = async (im: ImovelOpcao) => {
    setForm((f) => ({
      ...f,
      imovel_id: String(im.id),
      finalidade: f.finalidade || finalidadePorTipo(im.tipo),
      valor_aluguel: tipo === "locacao" ? f.valor_aluguel || (im.preco ? String(im.preco) : "") : f.valor_aluguel,
      valor_venda: tipo === "venda" ? f.valor_venda || (im.preco ? String(im.preco) : "") : f.valor_venda,
    }));
    // Se o imóvel já tem proprietário cadastrado, já sugere no contrato.
    if (!proprietario && im.proprietario_id) {
      const r = await fetch(`/api/admin/clientes/sugestoes?id=${im.proprietario_id}`);
      if (r.ok) {
        const c = await r.json();
        setProprietario({ modo: "existente", id: c.id, nome: c.nome, documento: c.documento, codigo: c.codigo || undefined });
      }
    }
  };

  const montarCliente = (v: ValorCliente, chaveId: string, chaveNovo: string) =>
    v?.modo === "existente"
      ? { [chaveId]: v.id }
      : v?.modo === "novo"
        ? { [chaveNovo]: { nome: v.nome, cpf_cnpj: v.cpf_cnpj, telefone: v.telefone, email: v.email } }
        : {};

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    // No cadastro novo, Enter nas etapas do meio só avança; salvar é na última.
    if (!editando && etapa < ETAPAS) { setEtapa((x) => x + 1); return; }
    setErros([]);
    setSalvando(true);
    try {
      const corpo = {
        ...form,
        tipo,
        origem,
        imovel_id: imovelForaDoSite ? "" : form.imovel_id,
        imovel_codigo_legado: imovelForaDoSite ? form.imovel_codigo_legado : "",
        imovel_endereco_legado: imovelForaDoSite ? form.imovel_endereco_legado : "",
        ...montarCliente(inquilino, "inquilino_id", "novo_inquilino"),
        ...montarCliente(proprietario, "proprietario_id", "novo_proprietario"),
        ...(form.garantia_tipo === "fiador" ? montarCliente(fiador, "fiador_id", "novo_fiador") : {}),
      };
      const res = await fetch(editando ? `/api/admin/locacoes/${contrato!.id}` : "/api/admin/locacoes", {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corpo),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErros(data.erros || [data.error || "Não foi possível salvar. Tente novamente."]);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      router.push(`/admin/locacoes/${editando ? contrato!.id : data.id}?salvo=1`);
    } catch {
      setErros(["Erro de conexão com o servidor."]);
    } finally {
      setSalvando(false);
    }
  };

  const legado = origem === "legado";
  const venda = tipo === "venda";
  const voltar = editando ? `/admin/locacoes/${contrato!.id}` : "/admin/locacoes";

  return (
    <form onSubmit={salvar} noValidate className="max-w-6xl mx-auto pb-28 space-y-6">
      {/* CABEÇALHO: título à esquerda, tipo de contrato e ações à direita */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href={voltar} className="p-2.5 bg-white hover:bg-gray-100 rounded-xl shadow-sm text-gray-500 transition-all border border-gray-100">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-gray-900 flex items-center gap-3">
              {editando
                ? `Editar contrato ${venda ? "de venda " : ""}${contrato!.codigo ?? ""}`
                : legado ? `Cadastrar contrato ${venda ? "de venda " : ""}antigo` : venda ? "Novo contrato de venda" : "Novo contrato de locação"}
            </h1>
            <p className="text-gray-500 text-sm">
              {legado
                ? `Só código, ${venda ? "comprador" : "inquilino"} e imóvel são obrigatórios. O PDF pode ser anexado depois.`
                : "Campos com * são obrigatórios."}
            </p>
          </div>
        </div>
        {!editando && (
          <div className="inline-flex bg-gray-100 p-1 rounded-xl self-start lg:self-auto">
            {(["locacao", "venda"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTipo(t)}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2
                  ${tipo === t ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                {t === "locacao" ? <><KeyRound size={14} /> Locação</> : <><Handshake size={14} /> Venda</>}
              </button>
            ))}
          </div>
        )}
        {!editando && (
          <div className="inline-flex bg-gray-100 p-1 rounded-xl self-start lg:self-auto">
            {(["sistema", "legado"] as const).map((o) => (
              <button key={o} type="button" onClick={() => setOrigem(o)}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2
                  ${origem === o ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                {o === "sistema" ? <><Save size={14} /> Contrato novo</> : <><Archive size={14} /> Contrato antigo</>}
              </button>
            ))}
          </div>
        )}
      </div>

      {erros.length > 0 && (
        <div className="flex gap-3 bg-red-50 border border-red-200 text-red-700 rounded-2xl px-5 py-4 text-sm font-medium" role="alert">
          <AlertCircle className="flex-shrink-0 mt-0.5" size={18} />
          <ul className="space-y-1">{erros.map((er) => <li key={er}>{er}</li>)}</ul>
        </div>
      )}

      {/* PASSO A PASSO: uma etapa por vez, para a tela não ficar carregada */}
      <nav aria-label="Etapas do cadastro" className="flex items-center gap-2 flex-wrap">
        {([
          [1, "Imóvel", Home],
          [2, venda ? "Comprador e vendedor" : "Inquilino e proprietário", User],
          [3, venda ? "Condições da venda" : "Prazos e valores", CalendarRange],
          [4, venda ? "Observações" : "Garantia e observações", venda ? FileText : ShieldCheck],
        ] as [number, string, React.ElementType][]).map(([n, r, I], i) => (
          <div key={n} className="flex items-center gap-2">
            {i > 0 && <span className="hidden md:block w-6 h-px bg-gray-300" />}
            <button type="button" onClick={() => setEtapa(n)} aria-current={etapa === n ? "step" : undefined}
              className={`flex items-center gap-2 pl-2 pr-4 py-2 rounded-full text-xs font-bold transition-all border
                ${etapa === n ? "bg-[#0f2e20] text-white border-[#0f2e20] shadow-sm" : etapa > n ? "bg-green-50 text-green-800 border-green-200" : "bg-white text-gray-500 border-gray-200 hover:border-gray-300"}`}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] ${etapa === n ? "bg-white/20" : etapa > n ? "bg-green-600 text-white" : "bg-gray-100"}`}>
                {etapa > n ? <Check size={13} /> : n}
              </span>
              <I size={14} className="hidden sm:block" /> {r}
            </button>
          </div>
        ))}
      </nav>

      <div className="max-w-4xl space-y-6">
        {etapa === 1 && (
          <>
          <div className={CLASSE_CARD}>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className={CLASSE_TITULO}><Home size={14} className="text-green-600" /> Imóvel{!legado ? " *" : ""}</h2>
              <label className="flex items-center gap-2 text-xs font-bold text-gray-500 cursor-pointer">
                <input type="checkbox" checked={imovelForaDoSite} onChange={(e) => setImovelForaDoSite(e.target.checked)} className="rounded" />
                Não está cadastrado no site
              </label>
            </div>

            {imovelForaDoSite ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={CLASSE_LABEL}>Código do imóvel</label>
                  <input name="imovel_codigo_legado" value={form.imovel_codigo_legado} onChange={handle} className={CLASSE_INPUT} />
                </div>
                <div className="md:col-span-2">
                  <label className={CLASSE_LABEL}>Endereço</label>
                  <input name="imovel_endereco_legado" value={form.imovel_endereco_legado} onChange={handle} className={CLASSE_INPUT}
                    placeholder="Rua, número, bairro, cidade" />
                </div>
                {!legado && (
                  <p className="md:col-span-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    Contrato novo precisa de um imóvel cadastrado. Use esta opção só para contratos antigos.
                  </p>
                )}
              </div>
            ) : imovelSelecionado ? (
              <CartaoImovel im={imovelSelecionado} onTrocar={() => set("imovel_id", "")} />
            ) : (
              <SeletorImovel imoveis={imoveis} carregando={imoveisCarregando} tipoContrato={tipo} onEscolher={escolherImovel} />
            )}

            <div className="flex items-center gap-3 flex-wrap">
              <span className={`${CLASSE_LABEL} mb-0`}>Finalidade</span>
              <div className="inline-flex bg-gray-100 p-1 rounded-xl">
                {[["", "Não informada"], ["residencial", "Residencial"], ["comercial", "Comercial"]].map(([v, r]) => (
                  <button key={v} type="button" onClick={() => set("finalidade", v)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all
                      ${form.finalidade === v ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>
          </>
        )}

        {etapa === 2 && (
          <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div className={CLASSE_CARD}>
              <h2 className={CLASSE_TITULO}><User size={14} className="text-green-600" /> {venda ? "Comprador" : "Inquilino"} *</h2>
              <SeletorCliente papel="inquilino" valor={inquilino} onChange={setInquilino} obrigatorio />
            </div>
            <div className={CLASSE_CARD}>
              <h2 className={CLASSE_TITULO}><User size={14} className="text-orange-500" /> {venda ? "Vendedor (proprietário)" : "Proprietário"}</h2>
              <SeletorCliente papel="proprietario" valor={proprietario} onChange={setProprietario} />
            </div>
          </div>
          </>
        )}

        {etapa === 3 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="space-y-6">
          <div className={CLASSE_CARD}>
            <h2 className={CLASSE_TITULO}><Hash size={14} className="text-green-600" /> Identificação</h2>
            <div>
              <label className={CLASSE_LABEL}>Código do contrato{legado ? " *" : ""}</label>
              <input name="codigo" value={form.codigo} onChange={handle} className={CLASSE_INPUT}
                placeholder={legado ? "Como está na lista" : "Automático se vazio"} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={CLASSE_LABEL}>Status</label>
                <select name="status" value={form.status} onChange={handle} className={CLASSE_INPUT}>
                  {STATUS_CONTRATO.map((s) => <option key={s} value={s}>{rotuloStatus(s, tipo)}</option>)}
                </select>
              </div>
              <div>
                <label className={CLASSE_LABEL}>Pasta física</label>
                <input name="numero_pasta" value={form.numero_pasta} onChange={handle} className={CLASSE_INPUT} placeholder="Ex: 12" />
              </div>
            </div>
            <div>
              <label className={CLASSE_LABEL}>Corretor responsável</label>
              <select name="corretor_responsavel" value={form.corretor_responsavel} onChange={handle} className={CLASSE_INPUT}>
                <option value="">Não definido</option>
                {corretores.map((c) => <option key={c.username} value={c.username}>{c.nome}</option>)}
                {form.corretor_responsavel && !corretores.some((c) => c.username === form.corretor_responsavel) && (
                  <option value={form.corretor_responsavel}>{form.corretor_responsavel}</option>
                )}
              </select>
            </div>
          </div>
            </div>
            <div className="space-y-6">
          {venda ? (
            <div className={CLASSE_CARD}>
              <h2 className={CLASSE_TITULO}><Handshake size={14} className="text-green-600" /> Condições da venda</h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className={CLASSE_LABEL}>Valor da venda (R$){!legado ? " *" : ""}</label>
                  <input name="valor_venda" type="number" step="0.01" min="0" value={form.valor_venda} onChange={handle} className={CLASSE_INPUT} placeholder="0,00" />
                </div>
                <div>
                  <label className={CLASSE_LABEL}>Data do contrato{!legado ? " *" : ""}</label>
                  <input name="data_inicio" type="date" value={form.data_inicio} onChange={handle} className={CLASSE_INPUT} />
                </div>
                <div>
                  <label className={CLASSE_LABEL}>Prazo final</label>
                  <input name="data_fim" type="date" value={form.data_fim} onChange={handle} className={CLASSE_INPUT} />
                </div>
                <div>
                  <label className={CLASSE_LABEL}>Honorários (%)</label>
                  <input name="honorarios_percentual" type="number" step="0.5" min="0" max="100" value={form.honorarios_percentual} onChange={handle} className={CLASSE_INPUT} placeholder="Ex: 6" />
                </div>
                <div>
                  <label className={CLASSE_LABEL}>Entrega das chaves</label>
                  <input name="data_entrega_chaves" type="date" value={form.data_entrega_chaves} onChange={handle} className={CLASSE_INPUT} />
                </div>
                <div className="col-span-2">
                  <label className={CLASSE_LABEL}>Forma de pagamento</label>
                  <textarea name="forma_pagamento" rows={3} value={form.forma_pagamento} onChange={handle} className={CLASSE_INPUT}
                    placeholder="Ex: à vista, ou entrada de R$ ... e saldo financiado" />
                </div>
              </div>
            </div>
          ) : (
          <div className={CLASSE_CARD}>
            <h2 className={CLASSE_TITULO}><CalendarRange size={14} className="text-green-600" /> Prazos e valores</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className={CLASSE_LABEL}>Valor do aluguel (R$){!legado ? " *" : ""}</label>
                <input name="valor_aluguel" type="number" step="0.01" min="0" value={form.valor_aluguel} onChange={handle} className={CLASSE_INPUT} placeholder="0,00" />
              </div>
              <div>
                <label className={CLASSE_LABEL}>Início{!legado ? " *" : ""}</label>
                <input name="data_inicio" type="date" value={form.data_inicio} onChange={handle} className={CLASSE_INPUT} />
              </div>
              <div>
                <label className={CLASSE_LABEL}>Término</label>
                <input name="data_fim" type="date" value={form.data_fim} onChange={handle} className={CLASSE_INPUT} />
              </div>
              <div>
                <label className={CLASSE_LABEL}>Entrega das chaves</label>
                <input name="data_entrega_chaves" type="date" value={form.data_entrega_chaves} onChange={handle} className={CLASSE_INPUT} />
              </div>
              <div>
                <label className={CLASSE_LABEL}>Vencimento (dia)</label>
                <input name="dia_vencimento" type="number" min="1" max="31" value={form.dia_vencimento} onChange={handle} className={CLASSE_INPUT} />
              </div>
              <div className="col-span-2">
                <label className={CLASSE_LABEL}>Reajuste a cada (meses)</label>
                <input name="periodo_reajuste_meses" type="number" min="1" max="120" value={form.periodo_reajuste_meses} onChange={handle} className={CLASSE_INPUT} />
              </div>
            </div>
          </div>
          )}
            </div>
          </div>
        )}

        {etapa === 4 && (
          <>
          {!venda && (
            <div className={CLASSE_CARD}>
              <h2 className={CLASSE_TITULO}><ShieldCheck size={14} className="text-green-600" /> Garantia do contrato</h2>
              <div className="flex gap-2 flex-wrap">
                {([["", "Não informada"], ...GARANTIAS.map((g) => [g, ROTULO_GARANTIA[g]])] as [string, string][]).map(([v, r]) => (
                  <button key={v} type="button" onClick={() => set("garantia_tipo", v)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border
                      ${form.garantia_tipo === v ? "bg-[#0f2e20] text-white border-[#0f2e20]" : "bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-300"}`}>{r}</button>
                ))}
              </div>
              {form.garantia_tipo === "fiador" && (
                <div>
                  <label className={CLASSE_LABEL}>Fiador *</label>
                  <SeletorCliente papel="fiador" valor={fiador} onChange={setFiador} />
                </div>
              )}
              {(form.garantia_tipo === "caucao" || form.garantia_tipo === "titulo_capitalizacao" || form.garantia_tipo === "seguro_fianca") && (
                <div className="max-w-xs">
                  <label className={CLASSE_LABEL}>Valor (R$)</label>
                  <input name="garantia_valor" type="number" step="0.01" min="0" value={form.garantia_valor} onChange={handle} className={CLASSE_INPUT} placeholder="0,00" />
                </div>
              )}
              {form.garantia_tipo && (
                <div>
                  <label className={CLASSE_LABEL}>Observações da garantia</label>
                  <textarea name="garantia_obs" rows={2} value={form.garantia_obs} onChange={handle} className={`${CLASSE_INPUT} font-medium`}
                    placeholder="Ex: apólice nº, banco do depósito, dados do título..." />
                </div>
              )}
            </div>
          )}
          <div className={CLASSE_CARD}>
            <h2 className={CLASSE_TITULO}>Observações</h2>
            <textarea name="observacoes" rows={3} value={form.observacoes} onChange={handle}
              className={`${CLASSE_INPUT} font-medium`} placeholder="Detalhes adicionais do contrato..." />
          </div>
          </>
        )}
      </div>

      {/* BARRA DE AÇÕES FIXA NO RODAPÉ (área de conteúdo, ao lado do menu) */}
      <div className="fixed bottom-0 left-72 right-0 z-10 bg-white/90 backdrop-blur border-t border-gray-200">
        <div className="max-w-6xl mx-auto px-10 py-3 flex items-center justify-between gap-3">
          <Link href={voltar} className="px-5 py-2.5 rounded-xl font-bold text-sm text-gray-600 hover:bg-gray-100 transition-all">Cancelar</Link>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-gray-400 hidden sm:block">Etapa {etapa} de {ETAPAS}</span>
            {etapa > 1 && (
              <button type="button" onClick={() => setEtapa((x) => x - 1)}
                className="px-5 py-2.5 rounded-xl font-bold text-sm text-gray-700 bg-white border border-gray-200 hover:border-gray-300 flex items-center gap-2"><ArrowLeft size={16} /> Voltar</button>
            )}
            {etapa < ETAPAS && (
              <button type="button" onClick={() => setEtapa((x) => x + 1)}
                className={`px-6 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 transition-all ${editando ? "bg-white border border-gray-200 text-gray-700 hover:border-gray-300" : "bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white shadow-lg"}`}>
                Próximo <ArrowRight size={16} />
              </button>
            )}
            {(etapa === ETAPAS || editando) && (
              <button type="submit" disabled={salvando}
                className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white px-6 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 shadow-lg transition-all disabled:opacity-60">
                {salvando ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />} {editando ? "Salvar alterações" : "Cadastrar contrato"}
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
