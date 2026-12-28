// Paiement Stripe Checkout (lot C, CONTRAT_FRONT_BACK.md) : règles pures, testées dans paiement.test.js.
// Le serveur calcule le total et crée la page Stripe ; l'application ne fait qu'y conduire puis lire l'état.

export const NUMERO = /^(?:DEBZ|DOK)-\d{4,}$/; // DEBZ-… (nouveau préfixe) ; DOK-… tant que la base du serveur ne l’a pas changé

// N'ouvrir que la vraie page Stripe, jamais une adresse arbitraire renvoyée par erreur.
export function pageStripe(url) {
  try {
    const u = new URL(url);
    return u.origin === "https://checkout.stripe.com" && u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
}

// Retour de Stripe : ?paiement=retour|annule&numero=DEBZ-… (ou DOK-…)
export function retourStripe(recherche = "") {
  const q = new URLSearchParams(recherche);
  const etat = q.get("paiement"), numero = q.get("numero") || "";
  if (!["retour", "annule"].includes(etat) || !NUMERO.test(numero)) return null;
  return { etat, numero };
}

// Le passage par Stripe recharge la page : on garde la session le temps du paiement, dans cet onglet seulement.
export const CLE_PASSAGE = "debz.passage-stripe";
export const DUREE_PASSAGE_MS = 45 * 60 * 1000; // une page Stripe de DEBZ expire au bout de 30 min au plus
export function preparerPassage({ refresh, contact, numero, lang }, maintenant = Date.now()) {
  if (!refresh || !NUMERO.test(numero || "")) return "";
  return JSON.stringify({ refresh, contact, numero, lang, fin: maintenant + DUREE_PASSAGE_MS });
}
export function lirePassage(texte, numero, maintenant = Date.now()) {
  try {
    const p = JSON.parse(texte || "");
    if (typeof p?.refresh !== "string" || !p.refresh || p.numero !== numero) return null;
    if (!Number.isFinite(p.fin) || p.fin < maintenant) return null;
    return p;
  } catch {
    return null;
  }
}

// État renvoyé par /v1/paiement : open, processing, paid, expired, cancelled, review.
export const ATTENTE_MS = 3000, ATTENTE_MAX_MS = 60000;
export function suitePaiement(state) {
  if (state === "paid") return "paye";
  if (state === "open" || state === "processing") return "attendre";
  if (state === "expired" || state === "cancelled") return "perdu";
  return "verification";
}
