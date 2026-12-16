"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { formatRate } from "@/lib/money";
import {
  Package,
  BarChart3,
  FileText,
  CreditCard,
  Gift,
  LifeBuoy,
  Settings,
  ExternalLink,
  type LucideIcon,
} from "lucide-react";
import { apiAuthed, apiHandoffToken, getToken, getWorkspace, getSessionName, clearSession, PROFILE_EVENT } from "@/lib/api";
import { PaymentMethod } from "@/components/payment-method";
import { OrderCheckout } from "@/components/order-checkout";
import { PaymentReturn } from "@/components/payment-return";
import { ConsumptionSection } from "@/components/consumption-section";
import { ReferralsSection } from "@/components/referrals-section";
import { ACCOUNT_TAB_EVENT } from "@/lib/account-events";
import { SettingsSection } from "@/components/settings-section";
import { SupportSection } from "@/components/support-section";
import { InvoicePayBox } from "@/components/invoice-pay-box";
import { PlanManagement } from "@/components/plan-management";
import { type Money } from "@/lib/catalog";
import { appHref, appLabel, harmonyHref, harmonyConfigured } from "@/lib/harmony";

type Dict = Record<string, string>;
type AddonOpt = { code: string; label: string; prices: Money[] };
// Lien + libellé de l'espace Harmony : cf. lib/harmony.ts (URL bakée NEXT_PUBLIC_HARMONY_URL,
// avec fallback sous-domaine <workspace>.<NEXT_PUBLIC_APP_DOMAIN>).

type Invoice = {
  id: number;
  period_start: string;
  period_end: string;
  currency: string;
  total: number;
  paid: number;
  outstanding: number;
  status: string;
};

function StatusChip({ status, label }: { status: string; label: string }) {
  const cls: Record<string, string> = {
    paid: "bg-ok-bg text-ok-fg",
    issued: "bg-info-bg text-info-fg",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cls[status] ?? "bg-mist text-muted"}`}>
      {label}
    </span>
  );
}

// Factures tab — invoice list + per-row PDF download (#6, base64 → Blob → download).
export function InvoicesTab({ dict }: { dict: Dict }) {
  const lang = (usePathname() || "").split("/")[1] === "en" ? "en" : "fr";
  const money = (n: number, c: string) => formatRate(n, c, lang);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [state, setState] = useState<"loading" | "error" | "ready">("loading");
  const [downloading, setDownloading] = useState<number | null>(null);
  const [paying, setPaying] = useState<{ id: number; secret: string; pub: string } | null>(null);
  const [payErr, setPayErr] = useState<string | null>(null);

  function load() {
    apiAuthed("my_invoices").then((res) => {
      if (!res.ok) {
        setState("error");
        return;
      }
      setInvoices((res.data?.invoices as Invoice[]) ?? []);
      setState("ready");
    });
  }
  useEffect(() => {
    load();
  }, []);

  async function pay(id: number) {
    setPayErr(null);
    const res = await apiAuthed("pay_invoice", { invoice_id: id });
    const d = res.data || {};
    // Rail Afrique (Flutterwave, mobile money) : checkout HÉBERGÉ → on sort vers la page du PSP
    // (l'utilisateur vient de cliquer « Payer », la redirection est donc attendue). Rail carte
    // (Stripe) : on monte Elements avec le client_secret.
    if (res.ok && typeof d.redirect_url === "string" && d.redirect_url) {
      window.location.href = d.redirect_url as string;
      return;
    }
    if (!res.ok || !d.client_secret || !d.publishable_key) {
      setPayErr(dict.payError);
      return;
    }
    setPaying({ id, secret: d.client_secret as string, pub: d.publishable_key as string });
  }

  async function download(id: number) {
    setDownloading(id);
    const res = await apiAuthed("my_invoice_pdf", { id });
    setDownloading(null);
    const b64 = res.data?.pdf_base64 as string | undefined;
    if (!res.ok || !b64) return;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = (res.data?.filename as string) || `facture-${id}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  if (state === "loading") return <p className="text-muted">{dict.loading}</p>;
  if (state === "error") return <p className="text-sm text-err-fg">{dict.payError}</p>;
  if (invoices.length === 0) return <p className="text-muted">{dict.empty}</p>;

  return (
    <>
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-sm">
        <thead className="bg-mist text-left text-xs uppercase text-muted">
          <tr>
            <th className="px-4 py-2.5 font-semibold">{dict.colPeriod}</th>
            <th className="px-4 py-2.5 text-right font-semibold">{dict.colTotal}</th>
            <th className="px-4 py-2.5 text-right font-semibold">{dict.colPaid}</th>
            <th className="px-4 py-2.5 text-right font-semibold">{dict.colDue}</th>
            <th className="px-4 py-2.5 font-semibold">{dict.colStatus}</th>
            <th className="px-4 py-2.5 text-right font-semibold" />
          </tr>
        </thead>
        <tbody>
          {invoices.map((inv) => (
            <tr key={inv.id} className="border-t border-line">
              <td className="whitespace-nowrap px-4 py-2.5">
                {inv.period_start} → {inv.period_end}
              </td>
              <td className="px-4 py-2.5 text-right">{money(inv.total, inv.currency)}</td>
              <td className="px-4 py-2.5 text-right text-muted">{money(inv.paid, inv.currency)}</td>
              <td className="px-4 py-2.5 text-right font-semibold">{money(inv.outstanding, inv.currency)}</td>
              <td className="px-4 py-2.5">
                <StatusChip status={inv.status} label={dict[`invStatus_${inv.status}`] ?? inv.status} />
              </td>
              <td className="px-4 py-2.5 text-right">
                <div className="flex justify-end gap-3">
                  {inv.outstanding > 0 && (
                    <button onClick={() => pay(inv.id)} className="font-semibold text-sky-text hover:underline">
                      {dict.invPay}
                    </button>
                  )}
                  <button
                    onClick={() => download(inv.id)}
                    disabled={downloading === inv.id}
                    className="font-semibold text-sky-text hover:underline disabled:opacity-50"
                  >
                    {downloading === inv.id ? dict.paySaving : dict.invDownload}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    {payErr && <p className="mt-3 text-sm text-err-fg">{payErr}</p>}
    {paying && (
      <div className="mt-4 rounded-xl border border-warn-border bg-warn-bg p-5">
        <p className="font-semibold text-heading">
          {dict.invPayTitle} #{paying.id}
        </p>
        <InvoicePayBox
          dict={dict}
          clientSecret={paying.secret}
          publishableKey={paying.pub}
          onPaid={() => {
            setPaying(null);
            load();
          }}
        />
      </div>
    )}
    </>
  );
}

const TABS = [
  { key: "plan", anchor: "plan" },
  { key: "consumption", anchor: "consumption" },
  { key: "invoices", anchor: "invoices" },
  { key: "payment", anchor: "payment" },
  { key: "referrals", anchor: "referrals" },
  { key: "support", anchor: "support" },
  { key: "settings", anchor: "settings" },
];

export function AccountPortal({ lang, dict, addons = [] }: { lang: string; dict: Dict; addons?: AddonOpt[] }) {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "out" | "ready">("loading");
  const [workspace, setWorkspace] = useState<string | null>(null);
  const [firstName, setFirstName] = useState<string | null>(null);
  const [tab, setTab] = useState("plan");
  const [opening, setOpening] = useState(false);
  // Remonte OrderCheckout après un règlement mobile money confirmé (la bannière commande se met à jour).
  const [payRefresh, setPayRefresh] = useState(0);

  useEffect(() => {
    setWorkspace(getWorkspace());
    // Greeting name comes from the JWT `name` claim (first word only); falls back to the
    // generic title when the token carries no name.
    setFirstName((getSessionName() || "").trim().split(/\s+/)[0] || null);
    if (!getToken()) {
      setState("out");
      return;
    }
    setState("ready");
    // Dropdown deep-links (#invoices, #payment, …) open the matching tab.
    const h = window.location.hash.replace("#", "");
    const match = TABS.find((t) => t.anchor === h);
    if (match) setTab(match.key);
  }, []);

  // Ouverture d'onglet DEPUIS le portail lui-même. L'effet de montage ci-dessus ne joue qu'à
  // l'arrivée : déjà sur /account, cliquer « Factures » / « Moyen de paiement » / « Parrainage »
  // dans le menu avatar ne changeait que le fragment, sans remonter ce composant — l'onglet ne
  // bougeait pas et le clic semblait mort (c'est ce qui rendait le parrainage introuvable).
  // On écoute l'événement émis par le menu ET `hashchange`, qui couvre les accès directs, les
  // favoris et les boutons précédent/suivant.
  useEffect(() => {
    const openFromHash = () => {
      const h = window.location.hash.replace("#", "");
      const match = TABS.find((t) => t.anchor === h);
      if (match) setTab(match.key);
    };
    window.addEventListener("hashchange", openFromHash);
    window.addEventListener(ACCOUNT_TAB_EVENT, openFromHash);
    return () => {
      window.removeEventListener("hashchange", openFromHash);
      window.removeEventListener(ACCOUNT_TAB_EVENT, openFromHash);
    };
  }, []);

  // Live-refresh the greeting when the profile name changes (Settings → Display name).
  useEffect(() => {
    const onProfile = () => setFirstName((getSessionName() || "").trim().split(/\s+/)[0] || null);
    window.addEventListener(PROFILE_EVENT, onProfile);
    return () => window.removeEventListener(PROFILE_EVENT, onProfile);
  }, []);

  function logout() {
    clearSession();
    router.push(`/${lang}/login`);
  }

  // Continuité vitrine → app (skyrh RH OU CRM Harmony, selon le bouton) : on demande un token de handoff
  // court (usage unique) et on ouvre <base>/sso?t= qui l'échange contre une session — sans re-login.
  // Ouverture dans un NOUVEL ONGLET : on reste sur le portail. L'onglet est ouvert SYNCHRONEMENT au clic
  // (avant l'await du token) sinon le bloqueur de pop-ups l'annule ; on y pose l'URL une fois le token reçu.
  // Fallback lien nu (reconnexion) si le handoff échoue ; pop-up bloqué → on bascule sur le même onglet.
  async function openWith(base: string) {
    if (!workspace || opening || !base || base === "#") return;
    const dest = base.replace(/\/+$/, "");
    const win = window.open("", "_blank"); // synchrone = préserve le geste utilisateur (anti pop-up-blocker)
    setOpening(true);
    try {
      const t = await apiHandoffToken();
      // ⚠️ `/sso`, PAS `/auth/sso` : le SPA RH monte le module auth à la RACINE (login=`/`,
      // sso=`/sso`) — `/auth/sso` tombe dans le joker `**` → `/404` (mesuré bange 2026-08-30,
      // même piège que le lien de reset). Le docstring de SsoComponent dit `/auth/sso` mais la
      // route réelle est `/sso`.
      const url = t ? `${dest}/sso?t=${encodeURIComponent(t)}&company=${encodeURIComponent(workspace)}` : dest;
      if (win) win.location.href = url;
      else window.location.href = url; // pop-up bloqué → même onglet (dégradation)
    } catch {
      if (win) win.location.href = dest;
      else window.location.href = dest;
    } finally {
      setOpening(false); // nouvel onglet : la page reste montée → il faut réarmer le bouton
    }
  }

  if (state === "loading") return <p className="text-muted">{dict.loading}</p>;
  if (state === "out") {
    return (
      <div>
        <p className="text-muted">{dict.signedOut}</p>
        <Link
          href={`/${lang}/login`}
          className="mt-4 inline-flex rounded-full bg-sky-strong px-6 py-3 text-sm font-semibold text-white"
        >
          {dict.signin}
        </Link>
      </div>
    );
  }

  const NAV: { group: string; items: { key: string; label: string; icon: LucideIcon }[] }[] = [
    {
      group: dict.groupSubscription,
      items: [
        { key: "plan", label: dict.tabPlan, icon: Package },
        { key: "consumption", label: dict.tabConsumption, icon: BarChart3 },
        { key: "invoices", label: dict.invoicesTitle, icon: FileText },
        { key: "payment", label: dict.payTitle, icon: CreditCard },
      ],
    },
    {
      group: dict.groupAccount,
      items: [
        { key: "referrals", label: dict.tabReferrals, icon: Gift },
        { key: "support", label: dict.tabSupport, icon: LifeBuoy },
        { key: "settings", label: dict.tabSettings, icon: Settings },
      ],
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-tight text-heading">
            {firstName ? `${dict.acctGreeting}, ${firstName}` : dict.title}
          </h1>
          <p className="mt-1 text-[15px] text-muted">
            {dict.acctSubline}
            {workspace ? (
              <>
                {" · "}
                <span className="font-semibold text-ink">{appLabel(workspace)}</span>
              </>
            ) : (
              ""
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={logout} className="text-sm text-muted hover:text-ink">
            {dict.logout}
          </button>
          {workspace && (
            <button
              onClick={() => openWith(appHref(workspace))}
              disabled={opening}
              className="inline-flex items-center gap-1.5 rounded-full bg-sky-strong px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#08607f] disabled:opacity-60"
            >
              <ExternalLink size={15} /> {dict.openWorkspace}
            </button>
          )}
          {workspace && harmonyConfigured() && (
            <button
              onClick={() => openWith(harmonyHref(workspace))}
              disabled={opening}
              className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm font-semibold text-heading transition-colors hover:border-sky disabled:opacity-60"
            >
              <ExternalLink size={15} /> {dict.openCrm ?? "Ouvrir Harmony (CRM)"}
            </button>
          )}
        </div>
      </div>

      {/* Retour du checkout hébergé (mobile money) : vérifie côté serveur + émet le purchase GA4 —
          angle mort du rail hosted, dont le règlement se conclut hors de la page (webhook). */}
      <div className="mt-6">
        <PaymentReturn dict={dict} onSettled={() => setPayRefresh((k) => k + 1)} />
      </div>

      {/* pay_first / dunning banner — always visible while the order is pending */}
      <div className="mt-6">
        <OrderCheckout key={payRefresh} dict={dict} />
      </div>

      <div className="mt-6 grid gap-[30px] md:grid-cols-[228px_1fr]">
        <aside className="md:sticky md:top-[84px] md:self-start">
          {NAV.map((g) => (
            <div key={g.group} className="mb-5">
              <p className="mb-2 px-3 text-[11px] font-extrabold uppercase tracking-wide text-muted">{g.group}</p>
              <nav className="flex flex-col gap-0.5">
                {g.items.map((it) => {
                  const Icon = it.icon;
                  const active = tab === it.key;
                  return (
                    <button
                      key={it.key}
                      onClick={() => setTab(it.key)}
                      className={`flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-sm transition ${
                        active ? "bg-tint-sky font-extrabold text-sky-text" : "text-ink hover:bg-mist"
                      }`}
                    >
                      <Icon size={17} className="flex-none" />
                      {it.label}
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}
        </aside>

        <div className="min-w-0">
          {tab === "plan" && <PlanManagement dict={dict} addons={addons} />}
          {tab === "consumption" && <ConsumptionSection dict={dict} />}
          {tab === "invoices" && <InvoicesTab dict={dict} />}
          {tab === "payment" && <PaymentMethod dict={dict} />}
          {tab === "referrals" && <ReferralsSection dict={dict} />}
          {tab === "support" && <SupportSection dict={dict} />}
          {tab === "settings" && <SettingsSection dict={dict} />}
        </div>
      </div>
    </div>
  );
}
