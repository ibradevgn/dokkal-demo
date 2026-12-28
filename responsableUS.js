// Espace responsable « Des États-Unis » (maquette du 28/12/2026) : voir les demandes, fixer le prix, faire avancer les étapes.
// Démo : tout reste sur ce téléphone. Mode réel : routes /v1/admin/achats-us… protégées par la double authentification
// (CONTRAT_FRONT_BACK.md) ; coût d'achat réel et marge restent côté serveur, jamais chez le client.
import { taux } from "./catalog.js";

const ETAPES = ["paye", "achete", "transitaire", "vol", "douane", "livraison", "livre"];
const SUIVANTE = { paye: "achete", achete: "transitaire", transitaire: "vol", vol: "douane", douane: "livraison", livraison: "livre" };
export const FILTRES_US = ["chiffrer", "paiement", "avancer", "termine"];
const filtreDe = (a) => a.statut === "preparation" ? "chiffrer" : a.statut === "devis" ? "paiement"
  : ["paye", "achete", "transitaire", "vol", "douane", "livraison"].includes(a.statut) ? "avancer" : "termine";

// Prix saisi en dollars par le responsable → lignes figées (USD et GNF arrondis aux 1 000), totaux, échéance de 48 h.
export function calculerDevisUS(saisie, maintenant = Date.now(), tx = taux.USD) {
  const cles = ["produit", "transport", "douane", "livraison", "service"];
  const lignes = cles.map((k) => {
    const usd = Math.max(0, Math.round((Number(String(saisie[k] ?? "").replace(",", ".")) || 0) * 100));
    return [k, usd, Math.round(usd / 100 * tx / 1000) * 1000 * 100];
  }).filter(([k, usd]) => usd > 0 || k === "produit");
  return { lignes, totaux: { USD: lignes.reduce((n, l) => n + l[1], 0), GNF: lignes.reduce((n, l) => n + l[2], 0) },
    expire: maintenant + 48 * 3600e3, moyens: ["carte", "om"] };
}
export const suggestionService = (produitUsd) => Math.round((Number(produitUsd) || 0) * 0.08 * 100) / 100;
export const etapeSuivanteUS = (statut) => SUIVANTE[statut] || "";

const depuis = (t, iso) => {
  const h = Math.max(0, Math.round((Date.now() - Date.parse(iso || Date.now())) / 36e5));
  return h < 1 ? t("à l’instant", "just now") : t(`il y a ${h} h`, `${h} h ago`);
};

// 1. La liste du responsable, par onglet.
export function adminUS(ctx, achats, filtre = "chiffrer") {
  const { t, e, b, heading, money, icon, api = false } = ctx;
  const noms = { chiffrer: t("À chiffrer", "To price"), paiement: t("Attente paiement", "Awaiting payment"), avancer: t("À faire avancer", "In progress"), termine: t("Terminés", "Done") };
  const compte = (f) => achats.filter((a) => a.statut !== "whatsapp" && filtreDe(a) === f).length;
  const liste = achats.filter((a) => a.statut !== "whatsapp" && filtreDe(a) === filtre);
  const carte = (a) => {
    const vignette = a.photo ? `<img class="respPhoto" src="${a.photo}" alt="">` : `<span class="respPhoto vide">${icon(a.vocal ? "micro" : "search")}</span>`;
    const reste = a.statut === "preparation" ? Math.max(0, 24 - Math.round((Date.now() - Date.parse(a.cree_le || Date.now())) / 36e5)) : null;
    const action = a.statut === "preparation" ? b("usaAdminPrix:" + a.id, t("Fixer le prix", "Set the price"), "wide")
      : a.statut === "devis" ? `<p class="respInfo">${t("Prix envoyé", "Price sent")} · ${money(a.devis.totaux?.GNF ?? 0, "GNF")} · ${money(a.devis.totaux?.USD ?? 0, "USD")}</p>`
      : etapeSuivanteUS(a.statut) ? b("usaAdminEtape:" + a.id, t("Faire avancer", "Move forward") + icon("chevron"), "wide soft") : "";
    return `<article class="respCarte">
      <div class="respTete">${vignette}<div><h2>${e(a.quoi || t("Article en photo", "Item in photo"))}${a.quantite > 1 ? " · ×" + a.quantite : ""}</h2>
        <small>${e(a.numero)} · ${e(a.ville)} · ${depuis(t, a.cree_le)}</small>
        ${a.lien ? `<a class="respLien" href="${e(a.lien)}" target="_blank" rel="noopener noreferrer">${t("Ouvrir le lien du client", "Open the customer's link")}</a>` : ""}
        ${a.vocal ? `<small class="respVocal">${icon("micro")}${t("Message vocal joint", "Voice note attached")}</small>` : ""}</div></div>
      ${reste !== null ? `<span class="demandeEtat ${reste <= 6 ? "urgent" : "recherche"}">${t(`Réponse promise : reste ${reste} h`, `Promised reply: ${reste} h left`)}</span>` : `<span class="demandeEtat trouve">${e(a.statut)}</span>`}
      ${action}
    </article>`;
  };
  return heading(t("Achats des États-Unis", "US purchases"), "account") +
    `<p class="demandeIntro"><strong class="respEspace">${t("Espace responsable", "Manager space")}</strong> · ${api ? t("réservé au responsable, connexion à double authentification.", "manager only, two-factor sign-in.")
      : t("démo : les demandes faites sur ce téléphone. Le prix que vous fixez apparaît chez le client.", "demo: requests made on this phone. The price you set appears for the customer.")}</p>
    <div class="filters respFiltres">${FILTRES_US.map((f) => `<button data-action="usaAdmin:${f}" aria-pressed="${f === filtre}">${f === filtre ? icon("check") : ""}${noms[f]}<b>${compte(f)}</b></button>`).join("")}</div>
    ${liste.map(carte).join("") || `<div class="videAccueil"><span>${icon("check")}</span><h2>${t("Rien ici", "Nothing here")}</h2><p>${t("Aucune demande dans cet onglet.", "No request in this tab.")}</p></div>`}`;
}

// 2. Fixer le prix : cinq montants en dollars, total en direct (USD et GNF), envoi au client.
export function prixAdminUS(ctx, a) {
  const { t, e, heading, money, icon } = ctx;
  const champ = (k, label, aide, valeur = "") => `<label class="respChamp"><span>${label}<small>${aide}</small></span>
    <span class="respDollar"><input name="${k}" inputmode="decimal" placeholder="0" value="${e(valeur)}" autocomplete="off"><span class="respDevise" aria-hidden="true">$</span></span></label>`;
  return heading(t("Fixer le prix", "Set the price"), "usaAdmin:chiffrer") +
    `<article class="respCarte"><div class="respTete">${a.photo ? `<img class="respPhoto" src="${a.photo}" alt="">` : `<span class="respPhoto vide">${icon("search")}</span>`}
      <div><h2>${e(a.quoi || t("Article en photo", "Item in photo"))}${a.quantite > 1 ? " · ×" + a.quantite : ""}</h2><small>${e(a.numero)} · ${t("livraison à ", "delivery to ")}${e(a.ville)}</small></div></div></article>
    <form data-action="usaAdminEnvoyer:${a.id}" class="respPrix">
      ${champ("produit", t("Prix de l’article", "Item price"), t("taxe américaine comprise", "US tax included"))}
      ${champ("transport", t("Avion et assurance", "Flight and insurance"), t("jusqu’à Conakry", "to Conakry"))}
      ${champ("douane", t("Douane à Conakry", "Conakry customs"), t("forfait annoncé au client", "flat fee shown to customer"))}
      ${champ("livraison", t("Livraison", "Delivery"), a.ville, a.ville === "Mamou" ? "15" : "5")}
      ${champ("service", t("Service DEBZ", "DEBZ service"), t("suggestion : 8 % du prix", "suggested: 8% of price"))}
      <div class="respTotal" aria-live="polite"><small>${t("Le client verra", "The customer will see")}</small><strong data-total-gnf>—</strong><span data-total-usd></span></div>
      <p class="respNote">${icon("shield")}${t("Le coût réel et votre marge ne sont jamais montrés au client : il ne voit que ces cinq lignes.", "Your real cost and margin are never shown to the customer: they only see these five lines.")}</p>
      <button class="wide">${t("Envoyer le prix au client", "Send the price to the customer")}</button>
      <small class="respNote">${t("Prix garanti 48 h. Le client choisit ensuite Orange Money ou la carte.", "Price held 48 h. The customer then chooses Orange Money or card.")}</small>
    </form>`;
}

// 3. Faire avancer : l'étape suivante, avec sa preuve (facture, photo du colis, numéro de vol).
export function etapeAdminUS(ctx, a) {
  const { t, e, heading, icon } = ctx;
  const suivante = etapeSuivanteUS(a.statut);
  const noms = { achete: t("Acheté aux États-Unis", "Bought in the US"), transitaire: t("Chez notre transitaire", "At our forwarder"), vol: t("En vol vers Conakry", "Flying to Conakry"),
    douane: t("Dédouanement", "Customs"), livraison: t("En livraison", "Out for delivery"), livre: t("Livré", "Delivered") };
  const preuve = { achete: [t("Numéro de commande ou facture du vendeur", "Seller order number or invoice"), "text"], transitaire: [t("Photo du colis reçu", "Photo of the received parcel"), "file"],
    vol: [t("Numéro de suivi du transport", "Freight tracking number"), "text"] }[suivante];
  return heading(t("Faire avancer", "Move forward"), "usaAdmin:avancer") +
    `<article class="respCarte"><div class="respTete">${a.photo ? `<img class="respPhoto" src="${a.photo}" alt="">` : `<span class="respPhoto vide">${icon("search")}</span>`}
      <div><h2>${e(a.quoi || t("Article en photo", "Item in photo"))}</h2><small>${e(a.numero)} · ${e(a.ville)}</small></div></div>
      <ol class="respEtapes">${ETAPES.map((k) => `<li class="${ETAPES.indexOf(k) <= ETAPES.indexOf(a.statut) ? "fait" : ""}${k === suivante ? " prochaine" : ""}"></li>`).join("")}</ol></article>
    <form data-action="usaAdminAvancer:${a.id}" class="respPrix">
      <p class="respProchaine"><small>${t("Étape suivante", "Next step")}</small><strong>${noms[suivante]}</strong></p>
      ${preuve ? `<label class="respChamp"><span>${preuve[0]}<small>${t("visible par le client", "visible to the customer")}</small></span>${preuve[1] === "file"
        ? `<span class="respFichier">${icon("camera")}<input type="file" name="preuve" accept="image/*"></span>` : `<input name="preuve" autocomplete="off">`}</label>` : ""}
      ${suivante === "livraison" ? `<p class="respNote">${icon("lock")}${t("Le code secret est envoyé au client à cette étape. Le livreur ne le voit jamais.", "The secret code is sent to the customer at this step. The driver never sees it.")}</p>` : ""}
      ${suivante === "livre" ? `<p class="respNote">${icon("lock")}${t("En vrai, « Livré » se valide par le livreur avec le code du client et la photo de remise.", "For real, “Delivered” is confirmed by the driver with the customer's code and the handover photo.")}</p>` : ""}
      <button class="wide">${t("Valider : ", "Confirm: ")}${noms[suivante]}</button>
    </form>`;
}
