"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, PlusCircle, MessageSquare, BarChart3, FileText, Users, FolderOpen, Search } from "lucide-react";

const ICONES = { home: Home, novo: PlusCircle, mensagens: MessageSquare, crm: BarChart3, contratos: FileText, clientes: Users, documentos: FolderOpen, busca: Search };
export type IconeNav = keyof typeof ICONES;

// Item do menu lateral que destaca a página em que o usuário está.
export default function NavLink({
  href, rotulo, icone, badge, ignorar = [],
}: {
  href: string;
  rotulo: string;
  icone: IconeNav;
  badge?: number;
  /** caminhos que, mesmo começando por href, pertencem a outro item do menu */
  ignorar?: string[];
}) {
  const caminho = usePathname() || "";
  const noCaminho = caminho === href || caminho.startsWith(`${href}/`);
  const ativo = noCaminho && !ignorar.some((i) => caminho === i || caminho.startsWith(`${i}/`));
  const Icone = ICONES[icone];

  return (
    <Link
      href={href}
      aria-current={ativo ? "page" : undefined}
      className={`flex items-center gap-3 p-4 rounded-xl transition-all font-bold group relative
        ${ativo ? "bg-green-700/40 text-white shadow-inner ring-1 ring-green-500/30" : "text-green-100 hover:bg-white/5"}`}
    >
      {ativo && <span className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-green-400" />}
      <Icone size={20} className="group-hover:scale-110 transition-transform" />
      <span>{rotulo}</span>
      {!!badge && badge > 0 && (
        <span className="ml-auto bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full min-w-[20px] text-center animate-pulse">{badge}</span>
      )}
    </Link>
  );
}
