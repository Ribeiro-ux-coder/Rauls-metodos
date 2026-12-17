"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, BadgeCheck, BookOpen, Check, ChevronDown, CircleHelp, Clock3, CreditCard, Headphones, LockKeyhole, Menu, MessageCircle, PackageCheck, Search, ShieldCheck, ShoppingBag, Sparkles, X, Zap } from "lucide-react";
import { DEMO_PRODUCTS, DEMO_SETTINGS, formatMoney, readDemo, supabaseReady, writeDemo } from "../lib/demo-store";
import { supabase } from "../lib/supabase";

const defaultFaq = [
  ["Como faço um pedido?", "Escolha um conteúdo, informe seus dados e siga para o WhatsApp. Você receberá as orientações de pagamento por lá."],
  ["Como funciona o pagamento?", "O pagamento é feito por Pix, com conferência manual. O acesso só é liberado depois que o pedido for confirmado."],
  ["Quando começa o suporte?", "O prazo indicado na página do conteúdo começa após a confirmação do pagamento."],
  ["Como recebo o conteúdo?", "Depois da confirmação, a equipe combina a entrega pelo WhatsApp, conforme o formato descrito na página do produto."],
];

function SafeImage({ src, alt, className = "" }) {
  return <img src={src || "/images/strategy.jpg"} alt={alt} className={className} loading="lazy" />;
}

function ProductCard({ product, onOpen }) {
  const isSupport = product.kind === "support";
  return (
    <article className="product-card">
      <button className="product-image-button" onClick={() => onOpen(product)} aria-label={`Ver ${product.name}`}>
        <SafeImage src={product.image_url} alt={product.name} className="product-image" />
        <span className="image-shade" />
        <span className="product-tag">{isSupport ? "SUPORTE" : "CONTEÚDO DIGITAL"}</span>
        {product.stock !== null && product.stock !== undefined && <span className="stock-tag">{product.stock > 0 ? `${product.stock} DISPONÍVEIS` : "ESGOTADO"}</span>}
      </button>
      <div className="product-info">
        <div className="product-title-row"><h3>{product.name}</h3><span className="product-price">{formatMoney(product.price)}</span></div>
        <p>{product.short_description}</p>
        <div className="product-meta"><span><Clock3 size={14} /> {product.support_days || 0} dias de suporte</span><span><PackageCheck size={14} /> {isSupport ? "Extensão" : "Acesso digital"}</span></div>
        <button className="button button-outline product-cta" onClick={() => onOpen(product)}>Ver detalhes <ArrowRight size={16} /></button>
      </div>
    </article>
  );
}

function Modal({ children, onClose, wide = false }) {
  useEffect(() => {
    const handler = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", handler);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", handler); document.body.style.overflow = ""; };
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><section className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true">{children}<button className="modal-close" onClick={onClose} aria-label="Fechar"><X size={20} /></button></section></div>;
}

export default function MainSite() {
  const [settings, setSettings] = useState(DEMO_SETTINGS);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [shopUnavailable, setShopUnavailable] = useState(false);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [checkout, setCheckout] = useState(null);
  const [customer, setCustomer] = useState({ name: "", phone: "", related: "" });
  const [createdOrder, setCreatedOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [faqOpen, setFaqOpen] = useState(0);
  const [toast, setToast] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      if (supabaseReady) {
        // Libera reservas pendentes vencidas antes de consultar o estoque público.
        const { error: cleanupError } = await supabase.rpc("cleanup_expired_orders");
        if (cleanupError) console.warn("Não foi possível limpar reservas vencidas:", cleanupError.message);
        const [{ data: settingsData }, { data: productData, error: productError }] = await Promise.all([
          supabase.from("site_settings").select("*").eq("id", 1).maybeSingle(),
          supabase.from("products").select("*").eq("active", true).order("featured", { ascending: false }).order("created_at", { ascending: false }),
        ]);
        if (!alive) return;
        if (settingsData) setSettings({ ...DEMO_SETTINGS, ...settingsData, whatsapp: settingsData.whatsapp || DEMO_SETTINGS.whatsapp });
        if (!productError && productData) setProducts(productData);
      } else if (process.env.NODE_ENV !== "production") {
        const data = readDemo();
        if (!alive) return;
        setSettings(data.settings || DEMO_SETTINGS);
        setProducts(data.products || DEMO_PRODUCTS);
      } else {
        if (!alive) return;
        setProducts([]);
        setShopUnavailable(true);
      }
      setLoading(false);
    }
    load();
    return () => { alive = false; };
  }, []);

  const filteredProducts = useMemo(() => products.filter(p => {
    const active = supabaseReady ? true : p.active !== false;
    const type = activeFilter === "all" || (activeFilter === "methods" && p.kind !== "support") || (activeFilter === "support" && p.kind === "support");
    const term = `${p.name} ${p.short_description || ""} ${p.description || ""}`.toLowerCase();
    const matches = term.includes(search.toLowerCase());
    return active && type && matches;
  }), [products, activeFilter, search]);

  function openCheckout(product) {
    setSelected(null);
    setCheckout(product);
    setCustomer({ name: "", phone: "", related: "" });
    setCreatedOrder(null);
    setError("");
  }

  async function submitOrder(e) {
    e.preventDefault();
    if (!checkout || busy) return;
    if (!supabaseReady && process.env.NODE_ENV === "production") {
      setError("A loja ainda está sendo configurada. Tente novamente mais tarde.");
      return;
    }
    if (customer.name.trim().length < 2 || customer.phone.replace(/\D/g, "").length < 10) {
      setError("Informe seu nome e um WhatsApp válido com DDD.");
      return;
    }
    if (checkout.stock !== null && checkout.stock !== undefined && Number(checkout.stock) < 1) {
      setError("Este item está esgotado no momento.");
      return;
    }
    if (checkout.kind === "support" && !customer.related.trim()) {
      setError("Informe o código do pedido original para contratar suporte adicional.");
      return;
    }
    setBusy(true); setError("");
    const accessToken = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    try {
      let order;
      if (supabaseReady) {
        const { data, error: rpcError } = await supabase.rpc("create_order", {
          p_customer_name: customer.name.trim(),
          p_customer_phone: customer.phone.trim(),
          p_product_id: checkout.id,
          p_access_token: accessToken,
          p_related_order_code: customer.related.trim() || null,
        });
        if (rpcError) throw rpcError;
        order = data;
      } else {
        const data = readDemo();
        // No modo de demonstração, também liberamos reservas vencidas neste navegador.
        const now = Date.now();
        data.orders = (data.orders || []).map(old => {
          if (old.status === "pending" && old.expires_at && new Date(old.expires_at).getTime() < now) {
            if (old.stock_reserved && old.product_id) data.products = data.products.map(p => p.id === old.product_id && p.stock !== null ? { ...p, stock: Number(p.stock) + 1 } : p);
            return { ...old, status: "cancelled", stock_reserved: false };
          }
          return old;
        });
        const related = checkout.kind === "support" ? data.orders.find(old => old.order_code === customer.related.trim().toUpperCase() && old.status === "paid" && old.customer_phone.replace(/\D/g, "") === customer.phone.replace(/\D/g, "")) : null;
        if (checkout.kind === "support" && !related) throw new Error("Não localizamos um pedido pago com esse código e WhatsApp neste navegador de demonstração.");
        const orderCode = `RM-${new Date().toISOString().slice(2, 10).replaceAll("-", "")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        order = { id: `demo-${Date.now()}`, order_code: orderCode, status: "pending", price: Number(checkout.price), product_name: checkout.name, access_token: accessToken, expires_at: new Date(now + 24 * 60 * 60 * 1000).toISOString() };
        data.orders = [...data.orders, { ...order, customer_name: customer.name.trim(), customer_phone: customer.phone.trim(), product_id: checkout.id, related_order_id: related?.id || null, stock_reserved: checkout.stock !== null && checkout.stock !== undefined, created_at: new Date().toISOString(), support_days: checkout.support_days }];
        if (checkout.stock !== null && checkout.stock !== undefined) data.products = data.products.map(p => p.id === checkout.id ? { ...p, stock: Math.max(0, Number(p.stock) - 1) } : p);
        writeDemo(data);
        setProducts(data.products);
      }
      const result = { ...order, access_token: accessToken };
      setCreatedOrder(result);
      const phone = (settings.whatsapp || DEMO_SETTINGS.whatsapp).replace(/\D/g, "");
      const trackingUrl = `${window.location.origin}/pedido?token=${accessToken}`;
      const message = `Olá! Quero finalizar meu pedido na Rauls Métodos.\n\nPedido: ${result.order_code}\nConteúdo: ${checkout.name}\nValor: ${formatMoney(checkout.price)}\nNome: ${customer.name}\nMeu WhatsApp: ${customer.phone}${customer.related ? `\nPedido original: ${customer.related}` : ""}\nAcompanhamento do pedido: ${trackingUrl}\n\nAguardo as informações para pagamento via Pix.`;
      const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
      setCreatedOrder({ ...result, whatsapp_url: url });
    } catch (err) {
      setError(err?.message || "Não foi possível criar seu pedido. Tente novamente.");
    } finally { setBusy(false); }
  }

  function copyTracking() {
    const url = `${window.location.origin}/pedido?token=${createdOrder.access_token}`;
    if (navigator.clipboard?.writeText) { navigator.clipboard.writeText(url).then(() => setToast("Link de acompanhamento copiado.")).catch(() => setToast(url)); } else { setToast(url); }
    setTimeout(() => setToast(""), 3200);
  }

  const methods = products.filter(p => p.kind !== "support" && (supabaseReady || p.active !== false));
  const supports = products.filter(p => p.kind === "support" && (supabaseReady || p.active !== false));
  const waPhone = (settings.whatsapp || DEMO_SETTINGS.whatsapp).replace(/\D/g, "");
  const waHref = `https://wa.me/${waPhone}`;

  return (
    <main>
      <div className="announcement"><span className="pulse-dot" />{settings.announcement || DEMO_SETTINGS.announcement}</div>
      <header className="site-header">
        <div className="nav-shell">
          <Link href="/" className="brand-lockup" aria-label="Rauls Métodos início"><span className="brand-mark"><img src={settings.logo_image || "/images/logo-rauls.jpg"} alt="" /></span><span><b>{settings.brand_name || "RAULS MÉTODOS"}</b><small>{settings.tagline || "CONHECIMENTO • ESTRATÉGIA • RESULTADO"}</small></span></Link>
          <nav className={`main-nav ${mobileOpen ? "nav-open" : ""}`}>
            <a href="#catalogo" onClick={() => setMobileOpen(false)}>Conteúdos</a><a href="#como-funciona" onClick={() => setMobileOpen(false)}>Como funciona</a><a href="#suporte" onClick={() => setMobileOpen(false)}>Suporte</a><a href="#faq" onClick={() => setMobileOpen(false)}>Dúvidas</a>
          </nav>
          <div className="nav-actions"><a href={waHref} target={settings.whatsapp ? "_blank" : undefined} rel="noreferrer" className="header-support"><MessageCircle size={16} /> Suporte</a><button className="menu-button" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Abrir menu">{mobileOpen ? <X /> : <Menu />}</button></div>
        </div>
      </header>

      <section className="hero-section">
        <div className="hero-bg-glow" /><div className="hero-grid" />
        <div className="container hero-content">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> PLATAFORMA DE CONTEÚDOS DIGITAIS</div>
            <h1>{settings.hero_title || DEMO_SETTINGS.hero_title}<em>{" "}{settings.hero_highlight || DEMO_SETTINGS.hero_highlight}</em></h1>
            <p>{settings.hero_description || DEMO_SETTINGS.hero_description}</p>
            <div className="hero-actions"><a href="#catalogo" className="button button-primary">{settings.hero_button || DEMO_SETTINGS.hero_button} <ArrowRight size={18} /></a><a href="#como-funciona" className="button button-ghost">Conheça a plataforma <ArrowDown size={16} /></a></div>
            <div className="hero-proof"><span><ShieldCheck size={16} /> Conteúdo organizado</span><span><CreditCard size={16} /> Pix manual</span><span><Headphones size={16} /> Suporte definido</span></div>
          </div>
          <div className="hero-art"><div className="hero-art-frame"><SafeImage src={settings.hero_image || "/images/hero.jpg"} alt="Rauls Métodos — identidade visual" className="hero-image" /><div className="hero-art-overlay" /><div className="hero-stamp"><span>RM</span><small>CONHECIMENTO<br/>EM MOVIMENTO</small></div><div className="hero-float-card"><span className="mini-icon"><Zap size={17} /></span><span><b>ACESSO ORGANIZADO</b><small>Pedido acompanhado</small></span><Check size={17} className="green-check" /></div></div><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /></div>
        </div>
        <div className="container hero-bottom"><span>01 / 03</span><div className="hero-progress"><i /></div><span>INFORMAÇÃO • SEGURANÇA • NEGÓCIOS</span></div>
      </section>

      <section className="trust-strip"><div className="container trust-inner"><div><LockKeyhole /><span><b>PROCESSO TRANSPARENTE</b><small>Pedido e confirmação manual</small></span></div><div><BookOpen /><span><b>CONTEÚDO ORGANIZADO</b><small>Detalhes antes da compra</small></span></div><div><Headphones /><span><b>SUPORTE DEFINIDO</b><small>Prazo informado por produto</small></span></div><div><BadgeCheck /><span><b>ATENDIMENTO DIRETO</b><small>Contato pelo WhatsApp</small></span></div></div></section>

      <section className="section catalog-section" id="catalogo"><div className="container">
        <div className="section-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> CATÁLOGO</div><h2>CONHECIMENTO QUE<br/><em>MOVE DECISÕES.</em></h2></div><p>Explore os conteúdos, confira o que está incluso e escolha o material alinhado ao que você procura.</p></div>
        <div className="catalog-toolbar"><div className="filter-tabs"><button className={activeFilter === "all" ? "active" : ""} onClick={() => setActiveFilter("all")}>Todos</button><button className={activeFilter === "methods" ? "active" : ""} onClick={() => setActiveFilter("methods")}>Conteúdos</button><button className={activeFilter === "support" ? "active" : ""} onClick={() => setActiveFilter("support")}>Suporte adicional</button></div><label className="search-box"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar no catálogo..." /></label></div>
        {loading ? <div className="loading-grid">{[1,2,3].map(n => <div className="skeleton-card" key={n}/>)}</div> : filteredProducts.length ? <div className="product-grid">{filteredProducts.map(p => <ProductCard key={p.id} product={p} onOpen={setSelected} />)}</div> : <div className="empty-state"><Search size={28}/><b>{shopUnavailable ? "Catálogo em configuração." : "Nenhum conteúdo encontrado."}</b><span>{shopUnavailable ? "A equipe está finalizando a configuração da loja." : "Tente outra busca ou filtro."}</span></div>}
        <div className="catalog-note"><LockKeyhole size={16}/><span>O estoque fica reservado por até 24 horas. A liberação ocorre somente após a confirmação manual do Pix.</span></div>
      </div></section>

      <section className="visual-break"><div className="container visual-break-inner"><div className="visual-break-image"><SafeImage src="/images/growth.jpg" alt="Negócios digitais e análise de resultados" /></div><div className="visual-break-copy"><div className="eyebrow"><span className="eyebrow-line" /> VISÃO E ESTRATÉGIA</div><h2>INFORMAÇÃO É<br/><em>VANTAGEM.</em></h2><p>Conteúdos objetivos, apresentação clara e um processo de compra direto. Saiba o que está adquirindo antes de iniciar seu pedido.</p><a href="#catalogo" className="text-link">Explorar catálogo <ArrowRight size={17}/></a></div></div></section>

      <section className="section how-section" id="como-funciona"><div className="container"><div className="section-heading centered"><div className="eyebrow"><span className="eyebrow-line"/> COMO FUNCIONA</div><h2>DO CATÁLOGO AO<br/><em>SEU CONTEÚDO.</em></h2><p>Um fluxo simples, com conferência manual e atendimento pelo WhatsApp.</p></div><div className="steps-grid"><div className="step-card"><span className="step-number">01</span><div className="step-icon"><ShoppingBag /></div><h3>ESCOLHA</h3><p>Consulte a descrição, o valor, o que está incluso e o prazo de suporte.</p></div><div className="step-card"><span className="step-number">02</span><div className="step-icon"><MessageCircle /></div><h3>FALE COM A EQUIPE</h3><p>Preencha seus dados e siga para o WhatsApp com o pedido já identificado.</p></div><div className="step-card"><span className="step-number">03</span><div className="step-icon"><CreditCard /></div><h3>PAGUE VIA PIX</h3><p>Receba as orientações e envie o comprovante para conferência manual.</p></div><div className="step-card"><span className="step-number">04</span><div className="step-icon"><PackageCheck /></div><h3>RECEBA</h3><p>Após a confirmação, a equipe combina a entrega e inicia o suporte previsto.</p></div></div></div></section>

      <section className="support-section" id="suporte"><div className="container support-panel"><div className="support-image"><SafeImage src="/images/trust.jpg" alt="Atendimento e suporte Rauls Métodos" /></div><div className="support-copy"><div className="eyebrow"><span className="eyebrow-line"/> ATENDIMENTO</div><h2>VOCÊ NÃO FICA<br/><em>SEM SUPORTE.</em></h2><p>{settings.support_text || DEMO_SETTINGS.support_text}. Cada conteúdo informa seu próprio período de acompanhamento. Após esse prazo, consulte as opções de extensão disponíveis.</p><div className="support-points"><span><Check size={16}/> Prazo informado antes da compra</span><span><Check size={16}/> Extensões diárias ou semanais, quando disponíveis</span><span><Check size={16}/> Atendimento direto pelo WhatsApp</span></div><a href={waHref} target={settings.whatsapp ? "_blank" : undefined} rel="noreferrer" className="button button-primary"><MessageCircle size={17}/> Falar com suporte</a></div></div></section>

      <section className="section faq-section" id="faq"><div className="container faq-layout"><div><div className="eyebrow"><span className="eyebrow-line"/> CENTRAL DE AJUDA</div><h2>PERGUNTAS<br/><em>FREQUENTES.</em></h2><p>As principais informações sobre pedidos, pagamento e entrega.</p><div className="faq-contact"><CircleHelp size={18}/><span>Precisa de outra informação?<br/><a href={waHref} target={settings.whatsapp ? "_blank" : undefined} rel="noreferrer">Entre em contato com a equipe.</a></span></div></div><div className="faq-list">{defaultFaq.map(([q,a],i) => <div className={`faq-item ${faqOpen === i ? "faq-active" : ""}`} key={q}><button onClick={() => setFaqOpen(faqOpen === i ? -1 : i)}><span>{q}</span><ChevronDown size={18}/></button>{faqOpen === i && <p>{a}</p>}</div>)}</div></div></section>

      <footer className="site-footer"><div className="container"><div className="footer-main"><div className="footer-brand"><div className="brand-lockup"><span className="brand-mark"><img src={settings.logo_image || "/images/logo-rauls.jpg"} alt="" /></span><span><b>{settings.brand_name || "RAULS MÉTODOS"}</b><small>{settings.tagline || "CONHECIMENTO • ESTRATÉGIA • RESULTADO"}</small></span></div><p>{settings.footer_description || DEMO_SETTINGS.footer_description}</p></div><div className="footer-links"><b>NAVEGAÇÃO</b><a href="#catalogo">Catálogo</a><a href="#como-funciona">Como funciona</a><a href="#suporte">Suporte</a><a href="#faq">Perguntas frequentes</a></div><div className="footer-links"><b>ATENDIMENTO</b><a href={waHref} target={settings.whatsapp ? "_blank" : undefined} rel="noreferrer">WhatsApp</a><Link href="/termos">Termos de uso</Link><Link href="/privacidade">Privacidade</Link><Link href="/admin">Área administrativa</Link></div><div className="footer-callout"><span>RAULS MÉTODOS</span><b>CONHECIMENTO.<br/><em>ESTRATÉGIA.</em><br/>RESULTADO.</b><span className="footer-line"/></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Rauls Métodos. Todos os direitos reservados.</span><span>Plataforma de conteúdos digitais.</span></div></div></footer>

      {selected && <Modal onClose={() => setSelected(null)}><div className="detail-modal"><SafeImage src={selected.image_url} alt={selected.name} className="detail-image"/><div className="detail-body"><div className="eyebrow"><span className="eyebrow-line"/> {selected.kind === "support" ? "SUPORTE ADICIONAL" : "DETALHES DO CONTEÚDO"}</div><h2>{selected.name}</h2><div className="detail-price">{formatMoney(selected.price)}</div><p className="detail-description">{selected.description || selected.short_description}</p><h4>O QUE ESTÁ INCLUSO</h4><ul className="included-list">{(selected.contents || []).map((item,i)=><li key={i}><Check size={15}/>{item}</li>)}</ul><div className="detail-meta"><span><Clock3 size={15}/> {selected.support_days || 0} dias de suporte</span><span><PackageCheck size={15}/> {selected.kind === "support" ? "Extensão de suporte" : "Conteúdo digital"}</span></div><button className="button button-primary button-full" onClick={() => openCheckout(selected)} disabled={selected.stock !== null && selected.stock !== undefined && Number(selected.stock) < 1}>Continuar para pedido <ArrowRight size={17}/></button><small className="modal-footnote">O pagamento é combinado pelo WhatsApp e conferido manualmente.</small></div></div></Modal>}

      {checkout && <Modal onClose={() => { setCheckout(null); setCreatedOrder(null); }}><div className="checkout-modal"><div className="eyebrow"><span className="eyebrow-line"/> FINALIZAR PEDIDO</div><h2>QUASE <em>LÁ.</em></h2>{!createdOrder ? <><div className="checkout-product"><SafeImage src={checkout.image_url} alt={checkout.name}/><div><b>{checkout.name}</b><span>{formatMoney(checkout.price)} · {checkout.support_days || 0} dias de suporte</span></div></div><form onSubmit={submitOrder} className="checkout-form"><label>Seu nome<input required minLength={2} value={customer.name} onChange={e => setCustomer({...customer,name:e.target.value})} placeholder="Nome completo"/></label><label>WhatsApp com DDD<input required value={customer.phone} onChange={e => setCustomer({...customer,phone:e.target.value})} placeholder="(22) 99999-9999" inputMode="tel"/></label>{checkout.kind === "support" && <label>Pedido original (código)<input required value={customer.related} onChange={e => setCustomer({...customer,related:e.target.value})} placeholder="Ex.: RM-260101-ABCD"/></label>}{error && <div className="form-error">{error}</div>}<div className="pix-note"><LockKeyhole size={16}/><span>{settings.pix_note || "Após registrar o pedido, você será direcionado ao WhatsApp para receber os dados do Pix. O acesso depende da confirmação manual."}</span></div><button disabled={busy} className="button button-primary button-full" type="submit">{busy ? "Registrando pedido..." : "Registrar pedido e ir ao WhatsApp"} <ArrowRight size={17}/></button></form></> : <div className="order-success"><div className="success-icon"><Check size={30}/></div><h3>PEDIDO REGISTRADO.</h3><p>Seu pedido <b>{createdOrder.order_code}</b> está aguardando pagamento. A reserva expira em 24 horas. Abra o WhatsApp para combinar o Pix.</p><div className="order-summary"><span>Produto</span><b>{checkout.name}</b><span>Valor</span><b>{formatMoney(checkout.price)}</b><span>Status</span><b className="status-pending">Aguardando Pix</b></div><a href={createdOrder.whatsapp_url} target="_blank" rel="noreferrer" className="button button-primary button-full"><MessageCircle size={17}/> Abrir WhatsApp</a><button className="button button-outline button-full" onClick={copyTracking}>Copiar link de acompanhamento</button><small>Guarde o link para consultar o andamento do pedido.</small></div>}</div></Modal>}
      {toast && <div className="toast">{toast}</div>}
    </main>
  );
}
