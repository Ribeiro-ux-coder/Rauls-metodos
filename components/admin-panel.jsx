"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase, supabaseReady } from "../lib/supabase";
import { DEMO_PRODUCTS, DEMO_SETTINGS, formatMoney, readDemo, writeDemo } from "../lib/demo-store";
import { Activity, ArrowLeft, Check, CheckCircle2, CircleDollarSign, Clock3, Eye, LayoutDashboard, LogOut, MessageCircle, Package, Plus, Save, Settings, ShieldCheck, ShoppingBag, Trash2, UserRound, X } from "lucide-react";

const emptyProduct = { id: null, name: "", slug: "", kind: "method", short_description: "", description: "", price: "35", stock: "", support_days: "7", active: true, featured: false, image_url: "/images/strategy.jpg", imageFile: null, contentsText: "" };
const inputSettings = [
  ["brand_name", "Nome da marca"], ["tagline", "Assinatura curta"], ["announcement", "Faixa de anúncio"],
  ["hero_title", "Título principal"], ["hero_highlight", "Destaque do título"], ["hero_description", "Descrição principal"],
  ["hero_button", "Texto do botão principal"], ["hero_image", "Caminho da imagem principal"], ["logo_image", "Caminho da imagem do logo"], ["whatsapp", "WhatsApp (com DDI e DDD, só números)"],
  ["support_text", "Texto de suporte"], ["footer_description", "Descrição do rodapé"], ["instagram_url", "Link do Instagram"], ["pix_note", "Orientação sobre Pix"],
];

function slugify(value) { return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }

export default function AdminPanel() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [demoPassword, setDemoPassword] = useState("");
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("overview");
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [settings, setSettings] = useState(DEMO_SETTINGS);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [editing, setEditing] = useState(false);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");

  const notify = (message) => { setNotice(message); setTimeout(() => setNotice(""), 3500); };

  async function loadData() {
    if (supabaseReady) {
      const { error: cleanupError } = await supabase.rpc("cleanup_expired_orders");
      if (cleanupError) console.warn("Não foi possível limpar reservas vencidas:", cleanupError.message);
      const [{ data: p, error: pErr }, { data: o, error: oErr }, { data: s }] = await Promise.all([
        supabase.from("products").select("*").order("created_at", { ascending: false }),
        supabase.from("orders").select("id,order_code,product_id,related_order_id,product_name,customer_name,customer_phone,price,status,support_days,support_expires_at,paid_at,created_at,expires_at").order("created_at", { ascending: false }).limit(250),
        supabase.from("site_settings").select("*").eq("id", 1).maybeSingle(),
      ]);
      if (pErr || oErr) throw (pErr || oErr);
      setProducts(p || []); setOrders(o || []); setSettings({ ...DEMO_SETTINGS, ...(s || {}) });
    } else {
      const d = readDemo(); setProducts(d.products || DEMO_PRODUCTS); setOrders(d.orders || []); setSettings(d.settings || DEMO_SETTINGS);
    }
  }

  useEffect(() => {
    if (!supabaseReady) return;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const { data: admin } = await supabase.from("admin_users").select("role").eq("user_id", data.session.user.id).maybeSingle();
      if (admin) { setUser(data.session.user); setMode("app"); try { await loadData(); } catch (e) { setError(e.message); } }
      else await supabase.auth.signOut();
    });
  }, []);

  async function login(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      if (supabaseReady) {
        const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
        const { data: admin, error: adminError } = await supabase.from("admin_users").select("role").eq("user_id", data.user.id).maybeSingle();
        if (adminError || !admin) { await supabase.auth.signOut(); throw new Error("Esta conta não possui permissão de administrador."); }
        setUser(data.user);
      } else {
        if (demoPassword !== "rauls-demo-2026") throw new Error("Senha de demonstração incorreta. Use a senha indicada nesta tela.");
        setUser({ email: "admin@demo.rauls" });
      }
      await loadData(); setMode("app");
    } catch (e) { setError(e.message || "Não foi possível entrar."); }
    finally { setBusy(false); }
  }

  async function logout() {
    if (supabaseReady) await supabase.auth.signOut();
    setUser(null); setMode("login"); setPassword(""); setDemoPassword("");
  }

  function editProduct(p) {
    setProductForm({ ...emptyProduct, ...p, stock: p.stock === null || p.stock === undefined ? "" : String(p.stock), price: String(p.price), support_days: String(p.support_days || 0), contentsText: (p.contents || []).join("\n") });
    setEditing(true); setTab("products"); window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function uploadImageAsset(file, folder) {
    if (!file) return null;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Use uma imagem JPG, PNG ou WebP.");
    if (file.size > 5 * 1024 * 1024) throw new Error("A imagem deve ter no máximo 5 MB.");
    if (supabaseReady) {
      const path = `${folder}/${Date.now()}-${slugify(file.name) || "imagem"}`;
      const { data, error } = await supabase.storage.from("product-images").upload(path, file, { upsert: false, cacheControl: "31536000" });
      if (error) throw error;
      return supabase.storage.from("product-images").getPublicUrl(data.path).data.publicUrl;
    }
    if (file.size > 750 * 1024) throw new Error("No modo de demonstração, use imagens de até 750 KB. No Supabase, o limite é 5 MB.");
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
      reader.readAsDataURL(file);
    });
  }

  async function saveProduct(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const uploadedImage = productForm.imageFile ? await uploadImageAsset(productForm.imageFile, "products") : null;
      const payload = {
        name: productForm.name.trim(), slug: productForm.slug.trim() || slugify(productForm.name), kind: productForm.kind,
        short_description: productForm.short_description.trim(), description: productForm.description.trim(),
        price: Number(productForm.price), stock: productForm.stock === "" ? null : Math.max(0, Number(productForm.stock)),
        support_days: Math.max(0, Number(productForm.support_days)), active: Boolean(productForm.active), featured: Boolean(productForm.featured),
        image_url: uploadedImage || productForm.image_url.trim() || "/images/strategy.jpg", contents: productForm.contentsText.split("\n").map(x => x.trim()).filter(Boolean),
      };
      if (!payload.name || !Number.isFinite(payload.price) || payload.price < 0 || payload.price > 99999999.99) throw new Error("Informe um nome e um preço válido.");
      if (payload.stock !== null && (!Number.isInteger(payload.stock) || payload.stock < 0)) throw new Error("O estoque deve ser um número inteiro igual ou maior que zero.");
      if (!Number.isInteger(payload.support_days) || payload.support_days < 0) throw new Error("Os dias de suporte devem ser um número inteiro igual ou maior que zero.");
      if (!payload.slug) throw new Error("Informe um slug válido para o produto.");
      if (supabaseReady) {
        const result = productForm.id ? await supabase.from("products").update(payload).eq("id", productForm.id) : await supabase.from("products").insert(payload);
        if (result.error) throw result.error;
      } else {
        const d = readDemo();
        const item = { ...payload, id: productForm.id || `demo-${Date.now()}`, created_at: productForm.created_at || new Date().toISOString() };
        d.products = productForm.id ? d.products.map(p => p.id === productForm.id ? item : p) : [item, ...d.products];
        writeDemo(d);
      }
      await loadData(); setProductForm(emptyProduct); setEditing(false); notify("Produto salvo com sucesso.");
    } catch (e) { setError(e.message || "Erro ao salvar produto."); }
    finally { setBusy(false); }
  }

  async function deleteProduct(id) {
    if (!window.confirm("Excluir este produto? Pedidos antigos manterão o registro do produto comprado.")) return;
    try {
      if (supabaseReady) { const { error } = await supabase.from("products").delete().eq("id", id); if (error) throw error; }
      else { const d = readDemo(); d.products = d.products.filter(p => p.id !== id); writeDemo(d); }
      await loadData(); notify("Produto excluído.");
    } catch (e) { setError(e.message || "Não foi possível excluir."); }
  }

  async function saveSettings(e) {
    e.preventDefault(); setSettingsBusy(true); setError("");
    try {
      const payload = { ...settings, id: 1, updated_at: new Date().toISOString() };
      if (supabaseReady) { const { error } = await supabase.from("site_settings").upsert(payload); if (error) throw error; }
      else { const d = readDemo(); d.settings = payload; writeDemo(d); }
      notify("Aparência e textos atualizados.");
    } catch (e) { setError(e.message || "Erro ao salvar configurações."); }
    finally { setSettingsBusy(false); }
  }

  async function updateOrder(order, status) {
    if (status === "paid" && !window.confirm(`Confirmar que o Pix do pedido ${order.order_code} foi recebido?`)) return;
    if (status === "cancelled" && !window.confirm(`Cancelar o pedido ${order.order_code}?`)) return;
    try {
      if (supabaseReady) { const { error } = await supabase.from("orders").update({ status }).eq("id", order.id); if (error) throw error; }
      else {
        const d = readDemo();
        const target = d.orders.find(o => o.id === order.id);
        if (target && status === "cancelled" && target.status === "pending" && target.stock_reserved && target.product_id) {
          d.products = d.products.map(p => p.id === target.product_id && p.stock !== null ? { ...p, stock: Number(p.stock) + 1 } : p);
        }
        if (target && status === "paid") {
          const purchased = d.products.find(p => p.id === target.product_id);
          if (purchased?.kind === "support" && target.related_order_id) {
            d.orders = d.orders.map(parent => parent.id === target.related_order_id ? { ...parent, support_expires_at: new Date(Math.max(Date.now(), parent.support_expires_at ? new Date(parent.support_expires_at).getTime() : 0) + Number(target.support_days || 0) * 86400000).toISOString() } : parent);
          } else if (Number(target.support_days || 0) > 0) {
            target.support_expires_at = new Date(Date.now() + Number(target.support_days || 0) * 86400000).toISOString();
          }
        }
        d.orders = d.orders.map(o => o.id === order.id ? { ...o, status, stock_reserved: status === "cancelled" ? false : o.stock_reserved, paid_at: status === "paid" ? new Date().toISOString() : o.paid_at, support_expires_at: target?.support_expires_at || o.support_expires_at } : o);
        writeDemo(d);
      }
      await loadData(); notify(status === "paid" ? "Pagamento confirmado. Suporte iniciado." : "Pedido atualizado.");
    } catch (e) { setError(e.message || "Não foi possível atualizar o pedido."); }
  }

  const paidOrders = orders.filter(o => o.status === "paid");
  const revenue = paidOrders.reduce((sum, o) => sum + Number(o.price || 0), 0);
  const shownOrders = orders.filter(o => filter === "all" || o.status === filter);

  if (!supabaseReady && process.env.NODE_ENV === "production") return <main className="admin-login-page"><div className="admin-login-card"><Link href="/" className="back-home"><ArrowLeft size={16}/> Voltar ao site</Link><div className="eyebrow"><span className="eyebrow-line"/> CONFIGURAÇÃO NECESSÁRIA</div><h1>PAINEL <em>INDISPONÍVEL.</em></h1><p>O banco de dados ainda não foi conectado. Configure as variáveis do Supabase na hospedagem para ativar a área administrativa.</p></div></main>;

  if (mode === "login") return <main className="admin-login-page"><div className="admin-login-card"><Link href="/" className="back-home"><ArrowLeft size={16}/> Voltar ao site</Link><div className="admin-login-logo"><img src="/images/logo-rauls.jpg" alt="Rauls Métodos"/><span>RAULS <em>ADMIN</em></span></div><div className="eyebrow"><span className="eyebrow-line"/> ÁREA RESTRITA</div><h1>PAINEL DO<br/><em>ADMINISTRADOR.</em></h1><p>Acesse para gerenciar o catálogo, pedidos, suporte e aparência do site.</p><form className="admin-login-form" onSubmit={login}>{supabaseReady ? <><label>E-mail<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@seudominio.com"/></label><label>Senha<input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Sua senha"/></label></> : <><div className="demo-warning"><b>Modo de demonstração local</b><span>Os dados ficam somente neste navegador. Configure o Supabase antes de publicar para clientes reais.</span><code>Senha de teste: rauls-demo-2026</code></div><label>Senha de demonstração<input type="password" required value={demoPassword} onChange={e => setDemoPassword(e.target.value)} placeholder="Digite a senha de teste"/></label></>}{error && <div className="form-error">{error}</div>}<button type="submit" className="button button-primary button-full" disabled={busy}>{busy ? "Entrando..." : "Entrar no painel"} <ArrowLeft size={16}/></button></form><small className="login-legal">Acesso administrativo. Não compartilhe suas credenciais.</small></div></main>;

  return <main className="admin-layout"><aside className="admin-sidebar"><Link href="/" className="admin-side-brand"><img src="/images/logo-rauls.jpg" alt=""/><span>RAULS <em>ADMIN</em></span></Link><div className="admin-profile"><div className="admin-avatar"><UserRound/></div><span><b>Administrador</b><small>{user?.email}</small></span></div><nav className="admin-nav">{[["overview",LayoutDashboard,"Visão geral"],["products",Package,"Produtos"],["orders",ShoppingBag,"Pedidos"],["settings",Settings,"Aparência do site"]].map(([id,Icon,label])=><button key={id} className={tab === id ? "active" : ""} onClick={() => { setTab(id); setError(""); }}><Icon size={18}/>{label}</button>)}</nav><div className="admin-side-bottom"><Link href="/" target="_blank"><Eye size={16}/> Ver site público</Link><button onClick={logout}><LogOut size={16}/> Sair</button><small>RAULS MÉTODOS · ADMIN</small></div></aside>
    <section className="admin-main"><header className="admin-topbar"><div><span>PAINEL ADMINISTRATIVO</span><b>{tab === "overview" ? "Visão geral" : tab === "products" ? "Gerenciar produtos" : tab === "orders" ? "Pedidos e pagamentos" : "Personalização do site"}</b></div><Link href="/" className="admin-view-site">Abrir site <ArrowLeft size={15}/></Link></header>
      {error && <div className="admin-alert">{error}</div>}{notice && <div className="admin-notice"><CheckCircle2 size={17}/>{notice}</div>}
      {tab === "overview" && <div className="admin-content"><div className="admin-page-heading"><div><h1>VISÃO <em>GERAL.</em></h1><p>Acompanhe o catálogo, os pedidos e os pagamentos recebidos.</p></div><button className="button button-primary" onClick={() => { setProductForm(emptyProduct); setEditing(true); setTab("products"); }}><Plus size={16}/> Novo produto</button></div><div className="stats-grid"><div className="stat-card"><span>PRODUTOS CADASTRADOS</span><b>{products.length}</b><Package/></div><div className="stat-card"><span>PEDIDOS RECEBIDOS</span><b>{orders.length}</b><ShoppingBag/></div><div className="stat-card"><span>AGUARDANDO PIX</span><b>{orders.filter(o => o.status === "pending").length}</b><Clock3/></div><div className="stat-card"><span>VENDAS CONFIRMADAS</span><b>{formatMoney(revenue)}</b><CircleDollarSign/></div></div><div className="admin-overview-grid"><section className="admin-box"><div className="admin-box-heading"><h3>Pedidos recentes</h3><button onClick={() => setTab("orders")}>Ver todos <ArrowLeft size={14}/></button></div>{orders.length ? <div className="recent-orders">{orders.slice(0,5).map(o=><div className="recent-order" key={o.id}><div><b>{o.product_name || o.product?.name || "Produto"}</b><small>{o.order_code} · {o.customer_name}</small></div><div><b>{formatMoney(o.price)}</b><span className={`status-pill status-${o.status}`}>{o.status === "paid" ? "Pago" : o.status === "cancelled" ? "Cancelado" : "Pendente"}</span></div></div>)}</div> : <div className="admin-empty">Nenhum pedido registrado.</div>}</section><section className="admin-box"><div className="admin-box-heading"><h3>Atalhos</h3></div><div className="admin-shortcuts"><button onClick={() => { setProductForm(emptyProduct); setEditing(true); setTab("products"); }}><Plus/>Cadastrar novo conteúdo</button><button onClick={() => setTab("settings")}><Settings/>Editar textos e imagens</button><button onClick={() => setTab("orders")}><CheckCircle2/>Conferir pedidos pendentes</button></div><div className="admin-tip"><ShieldCheck size={18}/><span>Confirme o recebimento do Pix antes de alterar o status de um pedido para pago.</span></div></section></div></div>}

      {tab === "products" && <div className="admin-content"><div className="admin-page-heading"><div><h1>CATÁLOGO <em>DINÂMICO.</em></h1><p>Cadastre, edite, publique e controle a disponibilidade de cada item.</p></div>{!editing && <button className="button button-primary" onClick={() => { setProductForm(emptyProduct); setEditing(true); }}><Plus size={16}/> Adicionar produto</button>}</div>{editing && <form className="admin-box product-editor" onSubmit={saveProduct}><div className="admin-box-heading"><h3>{productForm.id ? "Editar produto" : "Novo produto"}</h3><button type="button" onClick={() => { setEditing(false); setProductForm(emptyProduct); }}>Fechar <X size={15}/></button></div><div className="editor-grid"><label>Nome do produto<input required value={productForm.name} onChange={e => setProductForm({...productForm,name:e.target.value,slug:productForm.id ? productForm.slug : slugify(e.target.value)})} placeholder="Ex.: Guia de Segurança Financeira"/></label><label>Slug / URL<input value={productForm.slug} onChange={e => setProductForm({...productForm,slug:e.target.value})} placeholder="guia-seguranca-financeira"/></label><label>Tipo<select value={productForm.kind} onChange={e => setProductForm({...productForm,kind:e.target.value})}><option value="method">Conteúdo / método educativo</option><option value="support">Pacote de suporte adicional</option></select></label><label>Preço (R$)<input type="number" min="0" step="0.01" required value={productForm.price} onChange={e => setProductForm({...productForm,price:e.target.value})}/></label><label>Estoque (vazio = ilimitado)<input type="number" min="0" step="1" value={productForm.stock} onChange={e => setProductForm({...productForm,stock:e.target.value})} placeholder="Ilimitado"/></label><label>Dias de suporte<input type="number" min="0" step="1" value={productForm.support_days} onChange={e => setProductForm({...productForm,support_days:e.target.value})}/></label><label className="span-two">Descrição curta<input required value={productForm.short_description} onChange={e => setProductForm({...productForm,short_description:e.target.value})} placeholder="Resumo exibido no card"/></label><label className="span-two">Descrição completa<textarea rows="4" value={productForm.description} onChange={e => setProductForm({...productForm,description:e.target.value})} placeholder="Explique o conteúdo, a proposta e para quem é indicado."/></label><label className="span-two">Imagem (URL ou caminho em /public)<input value={productForm.image_url} onChange={e => setProductForm({...productForm,image_url:e.target.value})} placeholder="/images/strategy.jpg"/></label><label className="span-two">Ou enviar uma imagem (JPG, PNG ou WebP, até 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setProductForm({...productForm,imageFile:e.target.files?.[0] || null})}/>{productForm.imageFile && <small className="file-selected">Arquivo selecionado: {productForm.imageFile.name}</small>}</label><label className="span-two">O que está incluso (um item por linha)<textarea rows="4" value={productForm.contentsText} onChange={e => setProductForm({...productForm,contentsText:e.target.value})} placeholder="Material digital organizado\nChecklist de segurança\nSuporte por 7 dias"/></label></div><div className="editor-checks"><label><input type="checkbox" checked={productForm.active} onChange={e => setProductForm({...productForm,active:e.target.checked})}/> Publicado</label><label><input type="checkbox" checked={productForm.featured} onChange={e => setProductForm({...productForm,featured:e.target.checked})}/> Destacar no catálogo</label></div><div className="editor-actions"><button type="button" className="button button-outline" onClick={() => { setEditing(false); setProductForm(emptyProduct); }}>Cancelar</button><button className="button button-primary" disabled={busy}><Save size={16}/>{busy ? "Salvando..." : "Salvar produto"}</button></div></form>}<div className="admin-box"><div className="admin-box-heading"><h3>Produtos cadastrados ({products.length})</h3></div>{products.length ? <div className="product-admin-list">{products.map(p=><div className="product-admin-row" key={p.id}><img src={p.image_url || "/images/strategy.jpg"} alt=""/><div className="product-admin-info"><b>{p.name}</b><span>{p.kind === "support" ? "Suporte adicional" : "Conteúdo digital"} · {p.stock === null || p.stock === undefined ? "Estoque ilimitado" : `${p.stock} em estoque`} · {p.support_days || 0} dias</span></div><strong>{formatMoney(p.price)}</strong><span className={`status-pill ${p.active ? "status-paid" : "status-cancelled"}`}>{p.active ? "Publicado" : "Rascunho"}</span><button className="icon-action" onClick={() => editProduct(p)} aria-label="Editar"><Settings size={17}/></button><button className="icon-action danger" onClick={() => deleteProduct(p.id)} aria-label="Excluir"><Trash2 size={17}/></button></div>)}</div> : <div className="admin-empty">Nenhum produto cadastrado. Adicione o primeiro produto.</div>}</div></div>}

      {tab === "orders" && <div className="admin-content"><div className="admin-page-heading"><div><h1>PEDIDOS & <em>PAGAMENTOS.</em></h1><p>Confira os dados enviados e confirme o Pix manualmente.</p></div><div className="order-filter"><select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">Todos os pedidos</option><option value="pending">Aguardando Pix</option><option value="paid">Pagos</option><option value="cancelled">Cancelados</option></select></div></div><div className="admin-box orders-box">{shownOrders.length ? <div className="orders-table-wrap"><table className="orders-table"><thead><tr><th>Pedido</th><th>Cliente</th><th>Produto</th><th>Valor</th><th>Status</th><th>Suporte até</th><th>Ações</th></tr></thead><tbody>{shownOrders.map(o=><tr key={o.id}><td><b>{o.order_code}</b><small>{o.created_at ? new Date(o.created_at).toLocaleString("pt-BR") : ""}</small></td><td><b>{o.customer_name}</b><small>{o.customer_phone}</small></td><td>{o.product_name || "Produto"}</td><td>{formatMoney(o.price)}</td><td><span className={`status-pill status-${o.status}`}>{o.status === "paid" ? "Pago" : o.status === "cancelled" ? "Cancelado" : "Pendente"}</span></td><td>{o.support_expires_at ? new Date(o.support_expires_at).toLocaleDateString("pt-BR") : "—"}</td><td>{o.status === "pending" ? <div className="table-actions"><button className="confirm-action" onClick={() => updateOrder(o,"paid")} title="Confirmar Pix"><Check size={16}/> Confirmar</button><button className="cancel-action" onClick={() => updateOrder(o,"cancelled")} title="Cancelar pedido"><X size={16}/></button></div> : <span className="muted-action">—</span>}</td></tr>)}</tbody></table></div> : <div className="admin-empty">Não há pedidos neste filtro.</div>}</div><div className="admin-tip wide-tip"><ShieldCheck size={18}/><span>Importante: abra o comprovante no WhatsApp e confira o recebimento no extrato bancário. Não confirme o pedido apenas com base em uma imagem de comprovante.</span></div></div>}

      {tab === "settings" && <div className="admin-content"><div className="admin-page-heading"><div><h1>IDENTIDADE <em>DO SITE.</em></h1><p>Edite textos, links e imagens sem alterar o código-fonte.</p></div><button className="button button-primary" form="settings-form" disabled={settingsBusy}><Save size={16}/>{settingsBusy ? "Salvando..." : "Salvar alterações"}</button></div><form id="settings-form" className="admin-box settings-editor" onSubmit={saveSettings}><div className="settings-preview"><div className="settings-preview-img"><img src={settings.hero_image || "/images/hero.jpg"} alt="Prévia do banner"/></div><div><span>PRÉVIA DA IDENTIDADE</span><b>{settings.brand_name}</b><small>{settings.tagline}</small></div></div><div className="editor-grid settings-grid">{inputSettings.map(([key,label])=><label key={key} className={key.includes("description") || key.includes("note") ? "span-two" : ""}>{label}{key.includes("description") || key.includes("note") ? <textarea rows={3} value={settings[key] || ""} onChange={e => setSettings({...settings,[key]:e.target.value})}/> : <input value={settings[key] || ""} onChange={e => setSettings({...settings,[key]:e.target.value})} placeholder={key === "whatsapp" ? "5522999999999" : ""}/>}</label>)}</div><div className="settings-image-uploads"><label>Enviar novo banner principal (JPG, PNG ou WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e => { const file=e.target.files?.[0]; if(!file)return; setSettingsBusy(true); try { const url=await uploadImageAsset(file,"site"); setSettings({...settings,hero_image:url}); notify("Banner enviado. Salve as alterações para publicar."); } catch(err) { setError(err.message); } finally { setSettingsBusy(false); } }}/></label><label>Enviar novo logo (JPG, PNG ou WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e => { const file=e.target.files?.[0]; if(!file)return; setSettingsBusy(true); try { const url=await uploadImageAsset(file,"site"); setSettings({...settings,logo_image:url}); notify("Logo enviado. Salve as alterações para publicar."); } catch(err) { setError(err.message); } finally { setSettingsBusy(false); } }}/></label></div><div className="settings-info"><Activity size={18}/><span>Você pode enviar imagens diretamente por aqui. Para WhatsApp, use código do país + DDD + número, sem espaços.</span></div><div className="editor-actions"><button className="button button-primary" disabled={settingsBusy}><Save size={16}/>{settingsBusy ? "Salvando..." : "Salvar alterações"}</button></div></form></div>}
    </section></main>;
}
