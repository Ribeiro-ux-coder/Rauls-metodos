"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock3, LockKeyhole, MessageCircle, PackageCheck, Search, ShieldCheck } from "lucide-react";
import { supabase, supabaseReady } from "../../lib/supabase";
import { formatMoney, readDemo, DEMO_SETTINGS } from "../../lib/demo-store";

export default function OrderTrackingPage() {
  const [token, setToken] = useState("");
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("token") || "";
    setToken(value);
    async function load() {
      if (!value) { setError("Link de acompanhamento inválido ou incompleto."); setLoading(false); return; }
      if (supabaseReady) {
        const { data, error: rpcError } = await supabase.rpc("get_order_by_token", { p_access_token: value });
        if (rpcError || !data) setError("Não encontramos esse pedido. Confira se o link está correto.");
        else setOrder(data);
      } else {
        const demo = readDemo();
        const found = (demo.orders || []).find(o => o.access_token === value);
        if (found) {
          const parent = found.related_order_id ? (demo.orders || []).find(o => o.id === found.related_order_id) : null;
          setOrder({ ...found, support_expires_at: parent?.support_expires_at || found.support_expires_at });
        } else setError("Pedido não encontrado neste navegador. O modo de demonstração guarda os dados localmente.");
      }
      setLoading(false);
    }
    load();
  }, []);
  return <main className="tracking-page"><div className="tracking-top"><Link href="/" className="brand-lockup"><span className="brand-mark"><img src="/images/logo-rauls.jpg" alt=""/></span><span><b>RAULS MÉTODOS</b><small>CONHECIMENTO • ESTRATÉGIA • RESULTADO</small></span></Link><Link href="/" className="back-home"><ArrowLeft size={16}/> Voltar ao site</Link></div><section className="tracking-card"><div className="eyebrow"><span className="eyebrow-line"/> ACOMPANHAMENTO DE PEDIDO</div><h1>STATUS DO<br/><em>SEU PEDIDO.</em></h1>{loading ? <div className="tracking-loading"><div className="spinner"/> Consultando pedido...</div> : error ? <div className="tracking-error"><Search size={25}/><b>Não foi possível localizar.</b><p>{error}</p></div> : <><div className={`tracking-status ${order.status === "paid" ? "is-paid" : order.status === "cancelled" ? "is-cancelled" : "is-pending"}`}>{order.status === "paid" ? <CheckCircle2/> : order.status === "cancelled" ? <ShieldCheck/> : <Clock3/>}<span><b>{order.status === "paid" ? "Pagamento confirmado" : order.status === "cancelled" ? "Pedido cancelado" : "Aguardando confirmação do Pix"}</b><small>{order.status === "paid" ? "Seu pedido foi confirmado pela equipe." : order.status === "cancelled" ? "Entre em contato com o suporte se precisar de ajuda." : "O pagamento será conferido manualmente pela equipe."}</small></span></div><div className="tracking-details"><div><span>Código do pedido</span><b>{order.order_code}</b></div><div><span>Conteúdo</span><b>{order.product_name}</b></div><div><span>Valor</span><b>{formatMoney(order.price)}</b></div><div><span>Data do pedido</span><b>{order.created_at ? new Date(order.created_at).toLocaleString("pt-BR") : "—"}</b></div>{order.status === "pending" && <div><span>Reserva válida até</span><b>{order.expires_at ? new Date(order.expires_at).toLocaleString("pt-BR") : "24 horas após o pedido"}</b></div>}{order.status === "paid" && <div><span>Suporte válido até</span><b>{order.support_expires_at ? new Date(order.support_expires_at).toLocaleString("pt-BR") : "Conforme combinado"}</b></div>}</div><div className="tracking-info"><LockKeyhole size={17}/><span>Por segurança, este link é individual. Não compartilhe com outras pessoas.</span></div></>}{!loading && <Link href="/" className="button button-primary button-full">Voltar ao catálogo <ArrowLeft size={16}/></Link>}</section><p className="tracking-footer">© {new Date().getFullYear()} Rauls Métodos · Acompanhamento de pedidos</p></main>;
}
