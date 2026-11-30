import Link from "next/link";
import { LogOut, Sparkles } from "lucide-react";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../api/auth/[...nextauth]/route";
import type { Session } from "next-auth";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { moduloContratosVisivel } from "@/lib/modulo-contratos";
import { ehGestor } from "@/lib/permissoes";
import BuscaGlobalTopo from "@/components/BuscaGlobalTopo";
import NavLink from "@/components/admin/NavLink";

async function getNotificacoes() {
  try {
    const [resC, resA] = await Promise.all([
      query("SELECT COUNT(*) FROM contatos WHERE status = 'novo'"),
      query("SELECT COUNT(*) FROM anuncios WHERE status = 'novo'"),
    ]);
    return Number(resC.rows[0].count) + Number(resA.rows[0].count);
  } catch {
    return 0;
  }
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = (await getServerSession(authOptions as any)) as Session | null;
  if (!session) redirect("/login");

  const totalNovos = await getNotificacoes();

  const adminUser = process.env.ADMIN_USER ? process.env.ADMIN_USER.replace(/^"|"$/g, "").toLowerCase() : undefined;
  // Módulo de contratos: liberado no código. Todos veem Contratos, Clientes e Busca (consulta);
  // só os gestores de lib/permissoes.ts veem Documentos e podem criar/editar.
  const mostrarModulo = moduloContratosVisivel();
  const gestor = ehGestor((session.user as { username?: string }).username);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-green-50 font-sans flex">

      {/* SIDEBAR */}
      <aside className="w-72 bg-gradient-to-b from-[#0a1f16] to-[#0f2e20] text-white flex flex-col fixed h-full z-10 shadow-2xl">

        {/* LOGO */}
        <div className="p-8 border-b border-green-800/50">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-gradient-to-br from-green-400 to-green-600 rounded-xl flex items-center justify-center shadow-lg">
              <Sparkles size={20} className="text-white" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">Porto Iguaçu</h2>
              <p className="text-[10px] text-green-300 font-bold uppercase tracking-widest">Painel Admin</p>
            </div>
          </div>
        </div>

        {/* NAVEGAÇÃO */}
        <nav className="flex-1 p-6 space-y-2 overflow-y-auto">
          <NavLink href="/admin/imoveis" rotulo="Meus Imóveis" icone="home" ignorar={["/admin/imoveis/novo"]} />
          <NavLink href="/admin/imoveis/novo" rotulo="Cadastrar Novo" icone="novo" />

          {/* MÓDULO DE CONTRATOS (liberado por lib/modulo-contratos.ts) */}
          {mostrarModulo && (
            <>
              <p className="pt-4 pb-1 px-4 text-[10px] font-black text-green-400/70 uppercase tracking-widest">Locação</p>
              <NavLink href="/admin/locacoes" rotulo="Contratos" icone="contratos" />
              <NavLink href="/admin/clientes" rotulo="Clientes" icone="clientes" />
              {gestor && <NavLink href="/admin/documentos" rotulo="Documentos" icone="documentos" />}
              <NavLink href="/admin/busca" rotulo="Busca Global" icone="busca" />
              <p className="pt-4 pb-1 px-4 text-[10px] font-black text-green-400/70 uppercase tracking-widest">Atendimento</p>
            </>
          )}

          <NavLink href="/admin/mensagens" rotulo="Mensagens" icone="mensagens" badge={totalNovos} />
          <NavLink href="/crm" rotulo="Master CRM" icone="crm" />

          {((session.user as any).username?.toLowerCase() === adminUser) && (
            <NavLink href="/admin/corretores" rotulo="Corretores" icone="novo" />
          )}
        </nav>

        {/* FOOTER */}
        <div className="p-6 border-t border-green-800/50">
          <Link
            href="/api/auth/signout"
            className="flex items-center gap-3 p-4 rounded-xl bg-red-600/10 hover:bg-red-600/20 text-red-300 hover:text-red-200 transition-all font-bold"
          >
            <LogOut size={20} />
            <span>Sair do Sistema</span>
          </Link>
        </div>
      </aside>

      {/* CONTEÚDO */}
      <main className="flex-1 ml-72 p-10">
        <div className="max-w-[1600px] mx-auto">
          {mostrarModulo && (
            <div className="mb-6 flex justify-end">
              <BuscaGlobalTopo />
            </div>
          )}
          {children}
        </div>
      </main>

    </div>
  );
}