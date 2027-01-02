"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList, Heart, Home, Store, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import "./studio.css";

/* MP Studio — administration for Beardy Meuble (NOVA Supabase schema).
   Rules: preserve store data, RLS stays on, /admin/daris untouched. */

type Product = {
  id: string; name: string; slug: string; price_dzd: number;
  compare_at_price_dzd: number | null; stock_quantity: number;
  is_active: boolean; is_featured: boolean; storefront_visible: boolean;
  images: string[]; description: string | null; sku: string | null;
  category_id: string | null; created_at: string;
};
type Order = {
  id: string; order_number: number; customer_name: string; phone: string;
  wilaya: string; commune: string; total_dzd: number; subtotal_dzd: number;
  delivery_fee_dzd: number; discount_dzd: number; coupon_code: string | null;
  status: string; delivery_method: string; created_at: string;
};
type Category = { id: string; name: string; slug: string; is_active: boolean; sort_order: number };
type Rate = {
  id: string; wilaya: string; carrier: string; fee_dzd: number;
  home_fee_dzd: number | null; stopdesk_fee_dzd: number | null;
  is_active: boolean; rate_status: string;
};
type Coupon = {
  id: string; code: string; description: string | null;
  discount_type: "percent" | "fixed"; discount_value: number;
  min_subtotal_dzd: number; max_uses: number | null; used_count: number;
  is_active: boolean; ends_at: string | null;
};
type Landing = { id: string; product_id: string; slug: string; headline: string; status: string };
type HistoryRow = { id: number; order_id: string; old_status: string | null; new_status: string; created_at: string };
type Customer = { id: string; full_name: string; phone: string; created_at: string };
type MediaFile = { name: string; url: string };
type Section = "overview" | "products" | "orders" | "customers" | "categories" | "media"
  | "delivery" | "analytics" | "landing" | "discounts" | "team" | "settings" | "activity";

const nav: { id: Section; label: string; ico: string }[] = [
  { id: "overview", label: "Vue générale", ico: "⌂" },
  { id: "products", label: "Produits", ico: "▦" },
  { id: "orders", label: "Commandes", ico: "▤" },
  { id: "customers", label: "Clients", ico: "♙" },
  { id: "categories", label: "Catégories", ico: "▧" },
  { id: "media", label: "Médiathèque", ico: "▣" },
  { id: "delivery", label: "Livraison", ico: "⌁" },
  { id: "analytics", label: "Analytique", ico: "◒" },
  { id: "landing", label: "Pages de vente", ico: "↗" },
  { id: "discounts", label: "Promotions", ico: "%" },
  { id: "team", label: "Équipe & accès", ico: "♧" },
  { id: "settings", label: "Paramètres", ico: "⚙" },
  { id: "activity", label: "Journal d’activité", ico: "◷" },
];
// Exact DB check constraint on orders.status.
const statuses: [string, string][] = [
  ["pending", "Nouvelle"], ["confirmed", "Confirmée"], ["preparing", "En préparation"],
  ["shipped", "Expédiée"], ["delivered", "Livrée"], ["cancelled", "Annulée"],
];
const statusLabel = (s: string) => statuses.find((x) => x[0] === s)?.[1] || s;
const money = (v: unknown) => Number(v || 0).toLocaleString("fr-FR") + " DA";
const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const emptyForm = {
  name: "", slug: "", price: "", compare: "", stock: "0", category: "",
  description: "", sku: "", active: true, visible: false, featured: false, landing: true,
};

export default function MPStudio() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [section, setSection] = useState<Section>("overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [rates, setRates] = useState<Rate[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [landings, setLandings] = useState<Landing[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [admins, setAdmins] = useState<{ user_id: string; created_at: string }[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [media, setMedia] = useState<MediaFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [orderFilter, setOrderFilter] = useState("all");
  const [couponForm, setCouponForm] = useState({
    code: "", type: "percent", value: "10", min: "0", maxUses: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    const [p, o, c, r, cp, lp, h, cu, ad, st] = await Promise.all([
      supabase.from("products")
        .select("id,name,slug,price_dzd,compare_at_price_dzd,stock_quantity,is_active,is_featured,storefront_visible,images,description,sku,category_id,created_at")
        .order("created_at", { ascending: false }).limit(500),
      supabase.from("orders")
        .select("id,order_number,customer_name,phone,wilaya,commune,total_dzd,subtotal_dzd,delivery_fee_dzd,discount_dzd,coupon_code,status,delivery_method,created_at")
        .order("created_at", { ascending: false }).limit(500),
      supabase.from("categories").select("id,name,slug,is_active,sort_order").order("sort_order").order("name"),
      supabase.from("delivery_rates")
        .select("id,wilaya,carrier,fee_dzd,home_fee_dzd,stopdesk_fee_dzd,is_active,rate_status")
        .order("wilaya"),
      supabase.from("coupons")
        .select("id,code,description,discount_type,discount_value,min_subtotal_dzd,max_uses,used_count,is_active,ends_at")
        .order("created_at", { ascending: false }),
      supabase.from("landing_pages").select("id,product_id,slug,headline,status").order("slug"),
      supabase.from("order_status_history")
        .select("id,order_id,old_status,new_status,created_at")
        .order("created_at", { ascending: false }).limit(100),
      supabase.from("customers").select("id,full_name,phone,created_at")
        .order("created_at", { ascending: false }).limit(500),
      supabase.from("admin_users").select("user_id,created_at").order("created_at"),
      supabase.from("store_settings").select("key,value"),
    ]);
    const errs = [p, o, c, r, cp, lp, h, cu, ad, st]
      .map((x) => x.error?.message).filter(Boolean);
    if (errs.length) setError(errs.join(" · "));
    setProducts((p.data || []) as Product[]);
    setOrders((o.data || []) as Order[]);
    setCategories((c.data || []) as Category[]);
    setRates((r.data || []) as Rate[]);
    setCoupons((cp.data || []) as Coupon[]);
    setLandings((lp.data || []) as Landing[]);
    setHistory((h.data || []) as HistoryRow[]);
    setCustomers((cu.data || []) as Customer[]);
    setAdmins((ad.data || []) as { user_id: string; created_at: string }[]);
    setSettings(Object.fromEntries(((st.data || []) as { key: string; value: string }[])
      .map((x) => [x.key, x.value])));
    setLoading(false);
  }, []);

  const loadMedia = useCallback(async () => {
    const out: MediaFile[] = [];
    for (const prefix of ["library", ""]) {
      const { data } = await supabase.storage.from("product-images")
        .list(prefix, { limit: 100, sortBy: { column: "created_at", order: "desc" } });
      for (const f of data || []) {
        if (!f.id) continue;
        const path = prefix ? `${prefix}/${f.name}` : f.name;
        out.push({ name: path, url: supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl });
      }
    }
    setMedia(out);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data, error: authError } = await supabase.auth.getUser();
      if (!alive) return;
      if (authError || !data.user) { router.replace("/admin/mp-studio/login"); return; }
      const { data: member, error: memberError } = await supabase
        .from("admin_users").select("user_id").eq("user_id", data.user.id).maybeSingle();
      if (!alive) return;
      if (memberError) {
        setError("Vérification admin impossible pour le moment : " + memberError.message);
        setEmail(data.user.email || ""); setReady(true); setLoading(false); return;
      }
      if (!member) { await supabase.auth.signOut(); router.replace("/admin/mp-studio/login"); return; }
      setEmail(data.user.email || "");
      setReady(true);
      await load();
      void loadMedia();
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") router.replace("/admin/mp-studio/login");
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [router, load, loadMedia]);

  const go = (s: Section) => { setSection(s); setQuery(""); setNotice(""); setMenuOpen(false); };
  const refresh = async () => { setError(""); await load(); await loadMedia(); setNotice("Données actualisées."); };

  const delivered = orders.filter((o) => o.status === "delivered");
  const pending = orders.filter((o) => o.status === "pending");
  const cancelled = orders.filter((o) => o.status === "cancelled");
  const revenue = delivered.reduce((s, o) => s + Number(o.total_dzd || 0), 0);
  const low = products.filter((p) => Number(p.stock_quantity) <= 5);
  const published = products.filter((p) => p.is_active && p.storefront_visible);
  const customerCount = useMemo(
    () => new Set(orders.map((o) => (o.phone || o.customer_name).replace(/\s/g, ""))).size,
    [orders]);
  const q = query.toLowerCase();
  const filteredProducts = products.filter((p) => (p.name + " " + p.slug).toLowerCase().includes(q));
  const filteredOrders = orders.filter((o) =>
    (o.order_number + " " + o.customer_name + " " + o.phone).toLowerCase().includes(q)
    && (orderFilter === "all" || o.status === orderFilter));
  const orderNumber = (id: string) => orders.find((o) => o.id === id)?.order_number ?? "—";

  /* ---- products ---- */
  const openNew = () => {
    setEditing(null); setEditorOpen(true); setForm({ ...emptyForm });
    setFiles([]); setSection("products");
  };
  const openEdit = (p: Product) => {
    const landing = landings.find((l) => l.product_id === p.id);
    setEditing(p); setEditorOpen(true); setFiles([]); setSection("products");
    setForm({
      name: p.name, slug: p.slug, price: String(p.price_dzd),
      compare: p.compare_at_price_dzd ? String(p.compare_at_price_dzd) : "",
      stock: String(p.stock_quantity), category: p.category_id || "",
      description: p.description || "", sku: p.sku || "",
      active: p.is_active, visible: p.storefront_visible,
      featured: p.is_featured, landing: landing ? landing.status === "published" : true,
    });
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Math.round(Number(form.price));
    const compare = form.compare ? Math.round(Number(form.compare)) : null;
    const stock = Math.trunc(Number(form.stock || 0));
    const slug = slugify(form.slug || form.name);
    if (!form.name.trim() || !(price > 0)) { setError("Nom et prix (> 0) obligatoires."); return; }
    if (!slug) { setError("Slug vide : ajoutez un slug en lettres latines."); return; }
    if (compare !== null && compare <= price) { setError("L’ancien prix doit être supérieur au prix."); return; }
    if (!(stock >= 0)) { setError("Stock invalide."); return; }
    setSaving(true); setError(""); setNotice("");
    const problems: string[] = [];
    try {
      const payload = {
        name: form.name.trim(), slug, price_dzd: price,
        compare_at_price_dzd: compare, stock_quantity: stock,
        category_id: form.category || null,
        description: form.description.trim() || null,
        sku: form.sku.trim() || null, is_featured: form.featured,
        is_active: form.active, storefront_visible: form.visible,
        updated_at: new Date().toISOString(),
      };
      const result = editing
        ? await supabase.from("products").update(payload).eq("id", editing.id).select("id").single()
        : await supabase.from("products").insert(payload).select("id").single();
      if (result.error) { setError(result.error.message); return; }
      const productId = result.data.id as string;

      const currentImages = [...(editing?.images || [])];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)
          || file.size > 10 * 1024 * 1024) {
          problems.push(`Image ${file.name} refusée (type ou > 10 Mo).`); continue;
        }
        const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
        const path = `${productId}/${Date.now()}-${i}-${safe}`;
        const up = await supabase.storage.from("product-images")
          .upload(path, file, { upsert: false, contentType: file.type });
        if (up.error) { problems.push("Upload : " + up.error.message); continue; }
        currentImages.push(supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl);
      }
      if (files.length && currentImages.length) {
        const { error: imgError } = await supabase.from("products")
          .update({ images: currentImages }).eq("id", productId);
        if (imgError) problems.push("Images non liées : " + imgError.message);
      }
      // Landing page row is created/synced by the DB trigger; here we only
      // set its publication status, never overwrite its headline.
      const { error: landingError } = await supabase.from("landing_pages")
        .update({ status: form.landing && form.active && form.visible ? "published" : "draft" })
        .eq("product_id", productId);
      if (landingError) problems.push("Page de vente : " + landingError.message);

      await load();
      if (problems.length) {
        setError("Produit enregistré avec problèmes : " + problems.join(" · "));
      } else {
        setEditing(null); setEditorOpen(false); setFiles([]);
        setNotice("Produit enregistré avec succès.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inattendue.");
    } finally { setSaving(false); }
  };

  const deleteProduct = async (p: Product) => {
    if (!window.confirm(
      `Supprimer définitivement « ${p.name} » ? Sa page de vente sera supprimée aussi. `
      + "Les anciennes commandes gardent le nom et le prix.")) return;
    setBusy("del-" + p.id); setError("");
    const { error: e } = await supabase.from("products").delete().eq("id", p.id);
    setBusy("");
    if (e) { setError(e.message); return; }
    await load(); setNotice("Produit supprimé.");
  };

  const duplicateProduct = async (p: Product) => {
    setBusy("dup-" + p.id); setError("");
    const { error: e } = await supabase.from("products").insert({
      name: p.name + " (copie)", slug: p.slug + "-copie-" + Date.now().toString(36),
      price_dzd: p.price_dzd, compare_at_price_dzd: p.compare_at_price_dzd,
      stock_quantity: 0, category_id: p.category_id, description: p.description,
      sku: null, images: p.images, is_featured: false,
      is_active: false, storefront_visible: false,
    });
    setBusy("");
    if (e) { setError(e.message); return; }
    await load(); setNotice("Produit dupliqué en brouillon.");
  };

  const removeImage = async (url: string) => {
    if (!editing) return;
    const next = (editing.images || []).filter((u) => u !== url);
    const { error: e } = await supabase.from("products")
      .update({ images: next }).eq("id", editing.id);
    if (e) { setError(e.message); return; }
    setEditing({ ...editing, images: next });
    await load(); setNotice("Image retirée du produit.");
  };

  /* ---- orders ---- */
  const updateStatus = async (o: Order, status: string) => {
    if (status === "cancelled" && !window.confirm(`Annuler la commande #${o.order_number} ?`)) {
      await load(); return;
    }
    setBusy("ord-" + o.id); setError("");
    // History row is written by the DB trigger order_status_history.
    const { error: e } = await supabase.from("orders")
      .update({ status, updated_at: new Date().toISOString() }).eq("id", o.id);
    setBusy("");
    if (e) { setError(e.message); await load(); return; }
    await load(); setNotice("Statut de commande mis à jour.");
  };

  /* ---- categories ---- */
  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = slugify(categoryName);
    if (!categoryName.trim() || !slug) { setError("Nom de catégorie invalide."); return; }
    const { error: e2 } = await supabase.from("categories")
      .insert({ name: categoryName.trim(), slug });
    if (e2) { setError(e2.message); return; }
    setCategoryName(""); await load(); setNotice("Catégorie ajoutée.");
  };
  const renameCategory = async (c: Category) => {
    const name = window.prompt("Nouveau nom (le slug/URL ne change pas)", c.name);
    if (!name || !name.trim() || name.trim() === c.name) return;
    const { error: e } = await supabase.from("categories")
      .update({ name: name.trim() }).eq("id", c.id);
    if (e) { setError(e.message); return; }
    await load(); setNotice("Catégorie renommée.");
  };
  const toggleCategory = async (c: Category) => {
    const { error: e } = await supabase.from("categories")
      .update({ is_active: !c.is_active }).eq("id", c.id);
    if (e) { setError(e.message); return; }
    await load();
  };
  const deleteCategory = async (c: Category) => {
    const used = products.filter((p) => p.category_id === c.id).length;
    if (!window.confirm(`Supprimer la catégorie « ${c.name} » ? ${used} produit(s) deviendront sans catégorie.`)) return;
    const { error: e } = await supabase.from("categories").delete().eq("id", c.id);
    if (e) { setError(e.message); return; }
    await load(); setNotice("Catégorie supprimée.");
  };

  /* ---- delivery rates ---- */
  const saveRate = async (r: Rate, patch: Partial<Rate>) => {
    setBusy("rate-" + r.id); setError("");
    const next = { ...r, ...patch };
    const { error: e } = await supabase.from("delivery_rates").update({
      home_fee_dzd: next.home_fee_dzd, stopdesk_fee_dzd: next.stopdesk_fee_dzd,
      fee_dzd: next.home_fee_dzd ?? next.fee_dzd ?? 0,
      is_active: next.is_active, rate_status: next.rate_status,
      updated_at: new Date().toISOString(),
    }).eq("id", r.id);
    setBusy("");
    if (e) { setError(e.message); return; }
    await load(); setNotice(`Tarif ${r.wilaya} enregistré.`);
  };

  /* ---- coupons ---- */
  const addCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponForm.code.trim().toUpperCase().replace(/\s+/g, "-");
    const value = Math.trunc(Number(couponForm.value));
    if (!code || !(value > 0) || (couponForm.type === "percent" && value > 100)) {
      setError("Code et valeur de remise valides obligatoires."); return;
    }
    const { error: e2 } = await supabase.from("coupons").insert({
      code, discount_type: couponForm.type, discount_value: value,
      min_subtotal_dzd: Math.max(0, Math.trunc(Number(couponForm.min || 0))),
      max_uses: couponForm.maxUses ? Math.trunc(Number(couponForm.maxUses)) : null,
    });
    if (e2) { setError(e2.message); return; }
    setCouponForm({ code: "", type: "percent", value: "10", min: "0", maxUses: "" });
    await load(); setNotice("Coupon créé.");
  };
  const toggleCoupon = async (c: Coupon) => {
    const { error: e } = await supabase.from("coupons")
      .update({ is_active: !c.is_active, updated_at: new Date().toISOString() }).eq("id", c.id);
    if (e) { setError(e.message); return; }
    await load();
  };
  const deleteCoupon = async (c: Coupon) => {
    if (!window.confirm(`Supprimer le coupon ${c.code} ?`)) return;
    const { error: e } = await supabase.from("coupons").delete().eq("id", c.id);
    if (e) { setError(e.message); return; }
    await load(); setNotice("Coupon supprimé.");
  };

  /* ---- landing / media / settings ---- */
  const toggleLanding = async (l: Landing) => {
    const next = l.status === "published" ? "draft" : "published";
    const { error: e } = await supabase.from("landing_pages")
      .update({ status: next, updated_at: new Date().toISOString() }).eq("id", l.id);
    if (e) { setError(e.message); return; }
    await load(); setNotice("Page de vente mise à jour.");
  };
  const uploadMedia = async (chosen: File[]) => {
    const problems: string[] = [];
    for (const f of chosen) {
      if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(f.type)
        || f.size > 10 * 1024 * 1024) { problems.push(f.name + " refusée"); continue; }
      const path = "library/" + Date.now() + "-" + f.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const { error: up } = await supabase.storage.from("product-images")
        .upload(path, f, { contentType: f.type });
      if (up) problems.push(f.name + " : " + up.message);
    }
    await loadMedia();
    if (problems.length) setError("Médiathèque : " + problems.join(" · "));
    else setNotice("Import de la médiathèque terminé.");
  };
  const deleteMedia = async (m: MediaFile) => {
    if (!window.confirm(`Supprimer le fichier ${m.name} ?`)) return;
    const { error: e } = await supabase.storage.from("product-images").remove([m.name]);
    if (e) { setError(e.message); return; }
    await loadMedia(); setNotice("Fichier supprimé.");
  };
  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy("settings"); setError("");
    const rows = Object.entries(settings).map(([key, value]) => ({
      key, value, updated_at: new Date().toISOString(),
    }));
    const { error: e2 } = await supabase.from("store_settings").upsert(rows, { onConflict: "key" });
    setBusy("");
    if (e2) { setError(e2.message); return; }
    setNotice("Paramètres enregistrés.");
  };

  const logout = async () => {
    await supabase.auth.signOut();
    router.replace("/admin/mp-studio/login");
  };
  if (!ready) return <main className="mp2-loading">Vérification sécurisée de votre accès…</main>;

  const navButtons = (onPick: (s: Section) => void) => nav.map((n) => (
    <button key={n.id} className={section === n.id ? "active" : ""}
      aria-current={section === n.id ? "page" : undefined} onClick={() => onPick(n.id)}>
      <i aria-hidden="true">{n.ico}</i>{n.label}
      {section === n.id && <span className="mp2-active-dot" />}
    </button>
  ));

  return (
    <main className="mp2-shell">
      <aside className="mp2-sidebar">
        <Link href="/admin/mp-studio" className="mp2-brand">
          <span className="mp2-mark">MP</span>
          <span><b>MEUBLE</b><small>PROFESSIONNEL</small></span>
        </Link>
        <div className="mp2-side-caption">ESPACE DE TRAVAIL</div>
        <nav aria-label="Sections MP Studio">{navButtons(go)}</nav>
        <div className="mp2-side-foot">
          <span /> Connexion sécurisée<br />
          <small>{email}</small><small className="mp2-role">admin</small>
        </div>
      </aside>

      {menuOpen && (
        <div className="mp2-drawer-wrap" role="dialog" aria-modal="true" aria-label="Menu MP Studio">
          <button className="mp2-drawer-backdrop" aria-label="Fermer le menu"
            onClick={() => setMenuOpen(false)} />
          <aside className="mp2-drawer">
            <div className="mp2-drawer-head">
              <b>MP Studio</b>
              <button onClick={() => setMenuOpen(false)} aria-label="Fermer">×</button>
            </div>
            <nav aria-label="Toutes les sections">{navButtons(go)}</nav>
            <small className="mp2-muted">{email}</small>
          </aside>
        </div>
      )}

      <section className="mp2-main">
        <header className="mp2-topbar">
          <button className="mp2-menu-btn" onClick={() => setMenuOpen(true)}
            aria-label="Ouvrir le menu des sections">☰</button>
          <div className="mp2-mobile-brand"><span className="mp2-mark">MP</span><b>MP Studio</b></div>
          <div className="mp2-search">
            <span aria-hidden="true">⌕</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)}
              aria-label="Rechercher produits, commandes"
              placeholder="Rechercher produits, commandes…" />
          </div>
          <button className="mp2-icon-btn" onClick={refresh} title="Actualiser" aria-label="Actualiser">↻</button>
          <button className="mp2-avatar" title={email} aria-label={email}>
            {(email[0] || "M").toUpperCase()}
          </button>
        </header>

        <div className="mp2-content">
          <div className="mp2-heading">
            <div>
              <div className="mp2-eyebrow">MP STUDIO / ADMINISTRATION</div>
              <h1>{nav.find((n) => n.id === section)?.label}</h1>
              <p>Un espace de gestion centralisé, rapide et sécurisé.</p>
            </div>
            <div className="mp2-heading-actions">
              <Link href="/boutique" target="_blank">Voir la boutique ↗</Link>
              <button onClick={logout}>Déconnexion</button>
            </div>
          </div>

          {error && <div className="mp2-alert" role="alert">{error}
            <button onClick={() => setError("")} aria-label="Fermer l’alerte">×</button></div>}
          {notice && <div className="mp2-notice" role="status">{notice}
            <button onClick={() => setNotice("")} aria-label="Fermer le message">×</button></div>}

          {section === "overview" && <>
            <section className="mp2-hero">
              <div>
                <div className="mp2-eyebrow">APERÇU COMMERCIAL</div>
                <h2>La maîtrise de votre boutique,<br />en toute simplicité.</h2>
                <p>Les indicateurs sont calculés depuis vos données réelles.
                  Paiement à la livraison (COD) dans toute l’Algérie.</p>
                <button className="mp2-primary" onClick={openNew}>＋ Ajouter un produit <span>↗</span></button>
              </div>
              <div className="mp2-hero-orbit"><div className="mp2-orbit-core">MP</div>
                <span className="orb-one">CATALOGUE</span><span className="orb-two">COMMANDES</span>
                <span className="orb-three">GESTION</span></div>
            </section>
            <section className="mp2-kpis">
              <article className="mp2-kpi mp2-kpi-dark"><span>Chiffre d’affaires livré</span>
                <b>{money(revenue)}</b><small>Commandes livrées uniquement</small></article>
              <article className="mp2-kpi"><span>Commandes</span><b>{orders.length}</b>
                <small>{pending.length} en attente</small></article>
              <article className="mp2-kpi"><span>Produits</span><b>{products.length}</b>
                <small>{published.length} publiés</small></article>
              <article className="mp2-kpi"><span>Clients identifiés</span><b>{customerCount}</b>
                <small>Dédupliqués par téléphone</small></article>
            </section>
            <div className="mp2-section-title">
              <div><div className="mp2-eyebrow">ACTIVITÉ RÉCENTE</div><h2>Dernières commandes</h2></div>
              <button onClick={() => go("orders")}>Toutes les commandes ↗</button>
            </div>
            <section className="mp2-panel">
              {orders.slice(0, 6).map((o) => (
                <div className="mp2-order" key={o.id}>
                  <div className="mp2-order-icon">↗</div>
                  <div className="mp2-order-info"><b>Commande #{o.order_number}</b>
                    <small>{o.customer_name || "Client"} · {o.wilaya || "—"}</small></div>
                  <b className="mp2-order-total">{money(o.total_dzd)}</b>
                  <span className="mp2-status">{statusLabel(o.status)}</span>
                </div>))}
              {!orders.length && <div className="mp2-empty">Aucune commande pour le moment.</div>}
            </section>
            <div className="mp2-section-title">
              <div><div className="mp2-eyebrow">SURVEILLANCE</div><h2>Stock à surveiller</h2></div>
              <button onClick={() => go("products")}>Ouvrir le catalogue ↗</button>
            </div>
            <section className="mp2-panel">
              <p className="mp2-muted">Stock 0 = fabriqué sur commande : le produit reste
                commandable en COD, le délai est confirmé au client par téléphone.</p>
              {low.slice(0, 5).map((p) => (
                <div className="mp2-stock-row" key={p.id}><b>{p.name}</b>
                  <span>{p.stock_quantity} en stock{p.stock_quantity === 0 ? " · sur commande" : ""}</span></div>))}
              {!low.length && <div className="mp2-empty">Aucune alerte de stock.</div>}
            </section>
          </>}

          {section === "products" && (
            <section className="mp2-panel">
              <div className="mp2-panel-head">
                <div><div className="mp2-eyebrow">INVENTAIRE / CATALOGUE</div>
                  <h2>{editorOpen ? (editing ? "Modifier le produit" : "Nouveau produit")
                    : `Tous les produits · ${products.length}`}</h2></div>
                {!editorOpen && <button className="mp2-primary" onClick={openNew}>
                  ＋ Nouveau produit <span>↗</span></button>}
              </div>
              {editorOpen ? (
                <form className="mp2-product-form" onSubmit={saveProduct}>
                  <div className="mp2-form-grid">
                    <label>Nom du produit *
                      <input required value={form.name} onChange={(e) => setForm({
                        ...form, name: e.target.value,
                        slug: form.slug || slugify(e.target.value) })} /></label>
                    <label>Slug URL
                      <input value={form.slug} onChange={(e) =>
                        setForm({ ...form, slug: slugify(e.target.value) })} /></label>
                    <label>Prix (DA) *
                      <input required type="number" min="1" step="1" value={form.price}
                        onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
                    <label>Ancien prix (DA)
                      <input type="number" min="0" step="1" value={form.compare}
                        onChange={(e) => setForm({ ...form, compare: e.target.value })} /></label>
                    <label>Stock (0 = sur commande)
                      <input type="number" min="0" step="1" value={form.stock}
                        onChange={(e) => setForm({ ...form, stock: e.target.value })} /></label>
                    <label>Référence SKU
                      <input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></label>
                    <label>Catégorie
                      <select value={form.category}
                        onChange={(e) => setForm({ ...form, category: e.target.value })}>
                        <option value="">Sans catégorie</option>
                        {categories.map((c) => <option key={c.id} value={c.id}>
                          {c.name}{c.is_active ? "" : " (inactive)"}</option>)}
                      </select></label>
                  </div>
                  <label>Description
                    <textarea rows={4} value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
                  {editing && (editing.images || []).length > 0 && (
                    <div className="mp2-thumbs">
                      {editing.images.map((url) => (
                        <figure key={url}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="" />
                          <button type="button" onClick={() => removeImage(url)}>Retirer</button>
                        </figure>))}
                    </div>)}
                  <label className="mp2-upload">
                    Photos du produit · JPG, PNG, WebP, AVIF · 10 Mo max
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple
                      onChange={(e) => setFiles(Array.from(e.target.files || []))} />
                    <small>{files.length ? files.map((f) => f.name).join(" · ")
                      : "Choisir plusieurs images depuis votre appareil"}</small>
                  </label>
                  <div className="mp2-checks">
                    <label><input type="checkbox" checked={form.active}
                      onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Produit actif</label>
                    <label><input type="checkbox" checked={form.visible}
                      onChange={(e) => setForm({ ...form, visible: e.target.checked })} /> Visible en boutique</label>
                    <label><input type="checkbox" checked={form.featured}
                      onChange={(e) => setForm({ ...form, featured: e.target.checked })} /> Produit vedette</label>
                    <label><input type="checkbox" checked={form.landing}
                      onChange={(e) => setForm({ ...form, landing: e.target.checked })} /> Page de vente publiée</label>
                  </div>
                  <div className="mp2-form-actions">
                    <button type="button" onClick={() => {
                      setEditing(null); setEditorOpen(false); setForm({ ...emptyForm }); setFiles([]);
                    }}>Annuler</button>
                    <button className="mp2-primary" disabled={saving}>
                      {saving ? "Enregistrement…" : editing ? "Enregistrer les modifications" : "Créer le produit"}
                      <span>↗</span></button>
                  </div>
                </form>
              ) : loading ? <div className="mp2-empty">Chargement du catalogue…</div>
                : filteredProducts.map((p) => (
                  <div className="mp2-product-row" key={p.id}>
                    <div className="mp2-product-thumb">
                      {p.images?.[0]
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={p.images[0]} alt="" /> : "MP"}
                    </div>
                    <div className="mp2-product-info"><b>{p.name}</b>
                      <small>/{p.slug} · {p.is_active && p.storefront_visible ? "Publié"
                        : p.is_active ? "Masqué" : "Inactif"}</small></div>
                    <b>{money(p.price_dzd)}</b>
                    <span className="mp2-status">{p.stock_quantity} unités</span>
                    <span className="mp2-row-actions">
                      <button onClick={() => openEdit(p)}>Modifier ↗</button>
                      <button disabled={busy === "dup-" + p.id}
                        onClick={() => duplicateProduct(p)}>Dupliquer</button>
                      <button className="mp2-danger" disabled={busy === "del-" + p.id}
                        onClick={() => deleteProduct(p)}>Supprimer</button>
                    </span>
                  </div>))}
            </section>
          )}

          {section === "orders" && (
            <section className="mp2-panel">
              <div className="mp2-panel-head">
                <div><div className="mp2-eyebrow">VENTES / SUIVI COD</div>
                  <h2>Commandes · {orders.length}</h2></div>
                <select value={orderFilter} aria-label="Filtrer par statut"
                  onChange={(e) => setOrderFilter(e.target.value)}>
                  <option value="all">Tous les statuts</option>
                  {statuses.map((s) => <option key={s[0]} value={s[0]}>{s[1]}</option>)}
                </select>
              </div>
              {filteredOrders.map((o) => (
                <div className="mp2-order mp2-order-edit" key={o.id}>
                  <div className="mp2-order-icon">↗</div>
                  <div className="mp2-order-info">
                    <b>#{o.order_number} · {o.customer_name || "Client"}</b>
                    <small>{o.phone || "—"} · {o.wilaya}, {o.commune} ·{" "}
                      {o.delivery_method === "stopdesk" ? "Stop Desk" : "Domicile"} ·{" "}
                      {new Date(o.created_at).toLocaleDateString("fr-FR")}
                      {o.coupon_code ? ` · Coupon ${o.coupon_code} (−${money(o.discount_dzd)})` : ""}
                    </small>
                  </div>
                  <b className="mp2-order-total">{money(o.total_dzd)}</b>
                  <select value={o.status} disabled={busy === "ord-" + o.id}
                    aria-label={`Statut commande ${o.order_number}`}
                    onChange={(e) => updateStatus(o, e.target.value)}>
                    {statuses.map((s) => <option key={s[0]} value={s[0]}>{s[1]}</option>)}
                  </select>
                </div>))}
              {!filteredOrders.length && <div className="mp2-empty">Aucune commande correspondante.</div>}
            </section>
          )}

          {section === "categories" && (
            <section className="mp2-panel">
              <div className="mp2-eyebrow">ORGANISATION DU CATALOGUE</div>
              <h2>Catégories · {categories.length}</h2>
              <form className="mp2-inline-form" onSubmit={addCategory}>
                <input placeholder="Nom de la nouvelle catégorie" aria-label="Nom de la nouvelle catégorie"
                  value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
                <button className="mp2-primary">Ajouter <span>＋</span></button>
              </form>
              {categories.map((c) => (
                <div className="mp2-stock-row" key={c.id}>
                  <div><b>{c.name}</b><small>/{c.slug} · {c.is_active ? "active" : "inactive"} ·{" "}
                    {products.filter((p) => p.category_id === c.id).length} produit(s)</small></div>
                  <span className="mp2-row-actions">
                    <button onClick={() => renameCategory(c)}>Renommer</button>
                    <button onClick={() => toggleCategory(c)}>{c.is_active ? "Désactiver" : "Activer"}</button>
                    <button className="mp2-danger" onClick={() => deleteCategory(c)}>Supprimer</button>
                  </span>
                </div>))}
            </section>
          )}

          {section === "customers" && (
            <section className="mp2-panel">
              <div className="mp2-eyebrow">RELATION CLIENT</div>
              <h2>Base clients · {customers.length}</h2>
              <section className="mp2-kpis">
                <article className="mp2-kpi"><span>Clients identifiés</span><b>{customerCount}</b></article>
                <article className="mp2-kpi"><span>Commandes</span><b>{orders.length}</b></article>
                <article className="mp2-kpi"><span>Commandes livrées</span><b>{delivered.length}</b></article>
              </section>
              {customers.map((c) => {
                const mine = orders.filter((o) => o.phone.replace(/\s/g, "") === c.phone.replace(/\s/g, "")
                  && o.status !== "cancelled");
                return (
                  <div className="mp2-stock-row" key={c.id}>
                    <div><b>{c.full_name}</b><small>{c.phone}</small></div>
                    <span>{mine.length} commande(s) · {money(mine.reduce((s, o) => s + o.total_dzd, 0))}</span>
                  </div>);
              })}
              {!customers.length && <div className="mp2-empty">Aucun client pour le moment.</div>}
            </section>
          )}

          {section === "media" && (
            <section className="mp2-panel">
              <div className="mp2-eyebrow">FICHIERS / ASSETS</div>
              <h2>Médiathèque · {media.length}</h2>
              <p className="mp2-muted">Bucket <b>product-images</b> : lecture publique pour
                l’affichage, écriture réservée aux admins (RLS).</p>
              <label className="mp2-upload">Ajouter des images à la médiathèque
                <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple
                  onChange={async (e) => {
                    await uploadMedia(Array.from(e.target.files || []));
                    e.target.value = "";
                  }} />
                <small>Images uniquement · 10 Mo maximum par fichier.</small>
              </label>
              <div className="mp2-thumbs">
                {media.map((m) => (
                  <figure key={m.name}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.url} alt="" />
                    <figcaption>{m.name}</figcaption>
                    <button type="button" onClick={() => {
                      void navigator.clipboard?.writeText(m.url); setNotice("URL copiée.");
                    }}>Copier l’URL</button>
                    <button type="button" className="mp2-danger"
                      onClick={() => deleteMedia(m)}>Supprimer</button>
                  </figure>))}
              </div>
              {!media.length && <div className="mp2-empty">Aucun fichier dans la médiathèque.</div>}
            </section>
          )}

          {section === "delivery" && (
            <section className="mp2-panel">
              <div className="mp2-eyebrow">LOGISTIQUE COD · 58 WILAYAS</div>
              <h2>Livraison · {rates.filter((r) => r.is_active && r.rate_status === "confirmed").length}
                /{rates.length} wilayas confirmées</h2>
              <p className="mp2-muted">Seules les wilayas <b>confirmées et actives</b> sont
                proposées au client et acceptées par le serveur. Renseignez les frais
                domicile / Stop Desk puis confirmez — aucun tarif n’est inventé.</p>
              {rates
                .filter((r) => r.wilaya.toLowerCase().includes(q))
                .map((r) => (
                  <RateRow key={r.id} rate={r} busy={busy === "rate-" + r.id}
                    onSave={(patch) => saveRate(r, patch)} />
                ))}
            </section>
          )}

          {section === "analytics" && (
            <section className="mp2-panel">
              <div className="mp2-eyebrow">PILOTAGE COMMERCIAL</div>
              <h2>Indicateurs</h2>
              <section className="mp2-kpis">
                <article className="mp2-kpi mp2-kpi-dark"><span>CA livré</span><b>{money(revenue)}</b></article>
                <article className="mp2-kpi"><span>Taux de livraison</span>
                  <b>{orders.length ? Math.round(delivered.length / orders.length * 100) : 0}%</b></article>
                <article className="mp2-kpi"><span>Annulations</span><b>{cancelled.length}</b></article>
                <article className="mp2-kpi"><span>Panier moyen livré</span>
                  <b>{delivered.length ? money(Math.round(revenue / delivered.length)) : money(0)}</b></article>
              </section>
              {statuses.map(([key, label]) => (
                <div className="mp2-stock-row" key={key}><b>{label}</b>
                  <span>{orders.filter((o) => o.status === key).length}</span></div>))}
              <p className="mp2-muted">Chiffre d’affaires calculé uniquement sur les
                commandes livrées, hors annulées.</p>
            </section>
          )}

          {section === "landing" && (
            <section className="mp2-panel">
              <div className="mp2-eyebrow">CONVERSION / PAGES PRODUITS</div>
              <h2>Pages de vente · {landings.length}</h2>
              <p className="mp2-muted">Une page par produit, créée automatiquement.
                Édition détaillée : <Link href="/admin/landing-pages">éditeur pages de vente ↗</Link></p>
              {landings.map((l) => (
                <div className="mp2-stock-row" key={l.id}>
                  <div><b>{l.headline || l.slug}</b><small>/l/{l.slug} · {l.status}</small></div>
                  <span className="mp2-row-actions">
                    <Link href={`/l/${l.slug}`} target="_blank">Voir ↗</Link>
                    <button onClick={() => toggleLanding(l)}>
                      {l.status === "published" ? "Passer en brouillon" : "Publier"}</button>
                  </span>
                </div>))}
              {!landings.length && <div className="mp2-empty">Aucune page de vente.</div>}
            </section>
          )}

          {section === "discounts" && (
            <section className="mp2-panel">
              <div className="mp2-eyebrow">OFFRES COMMERCIALES</div>
              <h2>Promotions &amp; coupons · {coupons.length}</h2>
              <p className="mp2-muted">Le client saisit le code au panier ou sur la fiche
                produit ; la remise est recalculée côté serveur, jamais par le navigateur.</p>
              <form className="mp2-inline-form mp2-coupon-form" onSubmit={addCoupon}>
                <input placeholder="CODE (ex. BIENVENUE10)" aria-label="Code coupon"
                  value={couponForm.code}
                  onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })} />
                <select aria-label="Type de remise" value={couponForm.type}
                  onChange={(e) => setCouponForm({ ...couponForm, type: e.target.value })}>
                  <option value="percent">Pourcentage %</option>
                  <option value="fixed">Montant fixe DA</option>
                </select>
                <input type="number" min="1" aria-label="Valeur" value={couponForm.value}
                  onChange={(e) => setCouponForm({ ...couponForm, value: e.target.value })} />
                <input type="number" min="0" aria-label="Minimum de commande DA"
                  placeholder="Min. DA" value={couponForm.min}
                  onChange={(e) => setCouponForm({ ...couponForm, min: e.target.value })} />
                <input type="number" min="1" aria-label="Utilisations max"
                  placeholder="Max utilisations" value={couponForm.maxUses}
                  onChange={(e) => setCouponForm({ ...couponForm, maxUses: e.target.value })} />
                <button className="mp2-primary">Créer <span>＋</span></button>
              </form>
              {coupons.map((c) => (
                <div className="mp2-stock-row" key={c.id}>
                  <div><b>{c.code}</b>
                    <small>{c.discount_type === "percent" ? `−${c.discount_value}%`
                      : `−${money(c.discount_value)}`}
                      {c.min_subtotal_dzd ? ` dès ${money(c.min_subtotal_dzd)}` : ""}
                      {" "}· utilisé {c.used_count}{c.max_uses ? `/${c.max_uses}` : ""}
                      {" "}· {c.is_active ? "actif" : "inactif"}</small></div>
                  <span className="mp2-row-actions">
                    <button onClick={() => toggleCoupon(c)}>{c.is_active ? "Désactiver" : "Activer"}</button>
                    <button className="mp2-danger" onClick={() => deleteCoupon(c)}>Supprimer</button>
                  </span>
                </div>))}
              {!coupons.length && <div className="mp2-empty">Aucun coupon. Créez le premier ci-dessus.</div>}
            </section>
          )}

          {section === "team" && (
            <section className="mp2-panel">
              <div className="mp2-eyebrow">SÉCURITÉ / AUTORISATIONS</div>
              <h2>Équipe &amp; accès · {admins.length} admin(s)</h2>
              <p className="mp2-muted">Utilisateur connecté : {email}</p>
              <p className="mp2-muted">L’accès est validé côté Supabase via
                <b> admin_users</b> et les politiques RLS. Aucun rôle n’est accordé
                depuis le navigateur ; l’ajout d’un admin se fait dans Supabase
                (Authentication + ligne admin_users).</p>
              {admins.map((a) => (
                <div className="mp2-stock-row" key={a.user_id}>
                  <b>{a.user_id.slice(0, 8)}…</b>
                  <span>admin depuis {new Date(a.created_at).toLocaleDateString("fr-FR")}</span>
                </div>))}
            </section>
          )}

          {section === "settings" && (
            <section className="mp2-panel">
              <div className="mp2-eyebrow">CONFIGURATION</div>
              <h2>Paramètres de la boutique</h2>
              <p className="mp2-muted">Stockés dans <b>store_settings</b>, lus par la
                boutique. Les secrets et clés serveur ne sont jamais exposés ici.</p>
              <form className="mp2-product-form" onSubmit={saveSettings}>
                <div className="mp2-form-grid">
                  {[
                    ["store_name", "Nom de la boutique"],
                    ["phone", "Téléphone (ex. 0553 18 66 50)"],
                    ["whatsapp", "WhatsApp (ex. +213553186650)"],
                    ["announcement", "Bandeau d’annonce"],
                    ["cod_note", "Note paiement à la livraison"],
                    ["made_to_order_note", "Note produit sur commande"],
                  ].map(([key, label]) => (
                    <label key={key}>{label}
                      <input value={settings[key] || ""}
                        onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} />
                    </label>))}
                </div>
                <div className="mp2-form-actions">
                  <button type="button" onClick={refresh}>Actualiser les données ↻</button>
                  <button className="mp2-primary" disabled={busy === "settings"}>
                    Enregistrer <span>↗</span></button>
                </div>
              </form>
            </section>
          )}

          {section === "activity" && (
            <section className="mp2-panel">
              <div className="mp2-eyebrow">TRAÇABILITÉ</div>
              <h2>Journal d’activité</h2>
              <p className="mp2-muted">Chaque changement de statut de commande est
                enregistré automatiquement (order_status_history).</p>
              {history.map((h) => (
                <div className="mp2-stock-row" key={h.id}>
                  <b>Commande #{orderNumber(h.order_id)}</b>
                  <span>{h.old_status ? statusLabel(h.old_status) + " → " : ""}
                    {statusLabel(h.new_status)}</span>
                  <small>{new Date(h.created_at).toLocaleString("fr-FR")}</small>
                </div>))}
              {!history.length && <div className="mp2-empty">
                Aucun historique pour le moment — il se remplira dès le prochain
                changement de statut.</div>}
            </section>
          )}

          <footer className="mp2-footer">MP · MEUBLE PROFESSIONNEL
            <span>MP Studio · Accès protégé par Supabase</span></footer>
        </div>

        {/* Floating pill shortcut bar (reference design): home / store /
            heart / orders / account. Full section list stays in the
            sidebar (desktop) and the ☰ drawer (mobile). */}
        <nav className="mp2-bottom" aria-label="Raccourcis MP Studio">
          {([
            { id: "overview", label: "Accueil", Icon: Home },
            { id: "products", label: "Produits", Icon: Store },
            { id: "landing", label: "Pages de vente", Icon: Heart },
            { id: "orders", label: "Commandes", Icon: ClipboardList },
            { id: "settings", label: "Paramètres", Icon: UserRound },
          ] as const).map(({ id, label, Icon }) => (
            <button key={id} type="button" title={label} aria-label={label}
              className={section === id ? "active" : ""}
              aria-current={section === id ? "page" : undefined}
              onClick={() => go(id)}>
              <Icon size={27} strokeWidth={1.9} aria-hidden="true" />
            </button>))}
        </nav>
      </section>
    </main>
  );
}

function RateRow({ rate, busy, onSave }: {
  rate: Rate; busy: boolean; onSave: (patch: Partial<Rate>) => void;
}) {
  const [home, setHome] = useState(rate.home_fee_dzd?.toString() ?? "");
  const [stop, setStop] = useState(rate.stopdesk_fee_dzd?.toString() ?? "");
  useEffect(() => {
    setHome(rate.home_fee_dzd?.toString() ?? "");
    setStop(rate.stopdesk_fee_dzd?.toString() ?? "");
  }, [rate.home_fee_dzd, rate.stopdesk_fee_dzd]);
  const confirmed = rate.is_active && rate.rate_status === "confirmed";
  return (
    <div className="mp2-rate-row">
      <div className="mp2-rate-name">
        <b>{rate.wilaya}</b>
        <small>{rate.carrier} · {confirmed ? "confirmée, visible client"
          : rate.rate_status === "unavailable" ? "indisponible" : "à confirmer"}</small>
      </div>
      <label>Domicile DA
        <input type="number" min="0" step="1" value={home} placeholder="—"
          onChange={(e) => setHome(e.target.value)} /></label>
      <label>Stop Desk DA
        <input type="number" min="0" step="1" value={stop} placeholder="—"
          onChange={(e) => setStop(e.target.value)} /></label>
      <span className="mp2-row-actions">
        <button disabled={busy} onClick={() => onSave({
          home_fee_dzd: home === "" ? null : Math.trunc(Number(home)),
          stopdesk_fee_dzd: stop === "" ? null : Math.trunc(Number(stop)),
        })}>Enregistrer</button>
        {confirmed
          ? <button disabled={busy} onClick={() => onSave({ is_active: false })}>Masquer</button>
          : <button disabled={busy || home === ""} title={home === "" ? "Renseignez le frais domicile" : ""}
              onClick={() => onSave({
                home_fee_dzd: Math.trunc(Number(home)),
                stopdesk_fee_dzd: stop === "" ? null : Math.trunc(Number(stop)),
                is_active: true, rate_status: "confirmed",
              })}>Confirmer</button>}
      </span>
    </div>
  );
}
