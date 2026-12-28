// « Des États-Unis » : achat à la demande (accord du fondateur, 28/12/2026). Le client montre l'article (photo,
// vocal ou lien), DEBZ envoie le prix complet, le client paie (Orange Money en GNF ou carte), DEBZ achète, expédie et livre.
// Démo seulement tant que le serveur n'a pas ses routes : montants d'exemple, aucune donnée envoyée.
import { taux } from "./catalog.js";

// Service visible pour tous les clients en Guinée (décision du fondateur du 28/12/2026 : « Ne cache rien dans l'application »).
// Démo : parcours complet simulé. Mode réel : tant que le serveur n'a pas ses routes, la demande part sur WhatsApp,
// sans aucun faux prix ni faux paiement. « ?usa » l'affiche aussi pour un essai, quelle que soit la devise.
export const ACHAT_US_OUVERT = true;
export const serviceUSVisible = ({ recherche = "" } = {}) => ACHAT_US_OUVERT || new URLSearchParams(recherche).has("usa");

export const VILLES_US = ["Conakry", "Mamou"];
const ETAPES = ["paye", "achete", "transitaire", "vol", "douane", "livraison", "livre"];
// Pictogrammes dessinés pour ce service (même trait que ui.js).
const traits = {
  plus: "M12 5v14 M5 12h14",
  lien: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1 M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
};
const dessin = (n) => `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="${traits[n]}"/></svg>`;

// Devis d'exemple : prix, taxe de New York, transport, assurance, douane, livraison et service DEBZ.
export function devisDemo(a) {
  const q = a.quantite || 1, texte = (a.quoi || "") + " " + (a.lien || "");
  const prix = (a.photo && !a.quoi ? 119900 : /iphone|téléphone|telephone|phone|samsung/i.test(texte) ? 119900 : /ordinateur|macbook|laptop/i.test(texte) ? 99900 : 8900) * q;
  const lignes = [
    ["produit", prix + Math.round(prix * 0.08875)],
    ["transport", 4500 * q + Math.round(prix * 0.02)],
    ["douane", prix >= 50000 ? 12000 : 1500],
    ["livraison", a.ville === "Mamou" ? 1500 : 500],
    ["service", Math.round(prix * 0.08)],
  ];
  return { lignes, expire: Date.now() + 48 * 3600e3 };
}
// Montants en centièmes, comme le reste de l'application ; en GNF, arrondis aux 1 000 GNF.
const conv = (cents, iso) => iso === "GNF" ? Math.round(cents / 100 * taux.USD / 1000) * 1000 * 100 : cents;
// Une ligne de devis : [clé, cents USD] en démo ; [clé, cents USD, centièmes GNF] quand le serveur fixe le prix.
const montantLigne = ([, usd, gnf], iso) => iso === "GNF" ? (Number.isFinite(gnf) ? gnf : conv(usd, iso)) : usd;
export const totalDevis = (a, iso) => a.devis.totaux?.[iso] ?? a.devis.lignes.reduce((n, l) => n + montantLigne(l, iso), 0);

// --- Branchement sur le serveur (contrat « Des États-Unis » v2, CONTRAT_FRONT_BACK.md) ---
export const NUMERO_US = /^(?:DEBZ|DOK)-US-\d{4,}$/;
const STATUTS_US = ["preparation", "devis", "refuse", "expire", "whatsapp", ...ETAPES];
// Achat renvoyé par le serveur → forme utilisée par les écrans (miniature en data:, dates, devis figé).
export function normaliserAchatUS(x = {}) {
  const d = x.devis;
  const devis = d && Array.isArray(d.lignes) ? {
    lignes: d.lignes.filter((l) => Array.isArray(l) && typeof l[0] === "string" && Number.isFinite(l[1])),
    totaux: { USD: d.total_usd_cents, GNF: d.total_gnf_centiemes },
    expire: Date.parse(d.expire) || Date.now(),
    moyens: Array.isArray(d.moyens) ? d.moyens.filter((m) => ["carte", "om"].includes(m)) : ["carte"],
  } : null;
  const photo = typeof x.miniature === "string" && x.miniature.startsWith("data:image/") ? x.miniature : "";
  return { id: String(x.id ?? ""), numero: String(x.numero ?? ""), quoi: String(x.quoi ?? ""), lien: String(x.lien ?? ""),
    ville: VILLES_US.includes(x.ville) ? x.ville : "Conakry", quantite: Math.max(1, Math.min(5, Number(x.quantite) || 1)),
    statut: STATUTS_US.includes(x.statut) ? x.statut : "preparation", moyen: x.moyen || null, photo, vocal: !!x.vocal,
    cree_le: x.cree_le || "", dates: x.dates && typeof x.dates === "object" ? x.dates : {},
    code: x.statut === "livraison" && /^\d{4,6}$/.test(x.code || "") ? x.code : "", devis, serveur: true };
}
// Retour de Stripe : ?achatUS=retour|annule&numero=DEBZ-US-…
export function retourStripeUS(recherche = "") {
  const q = new URLSearchParams(recherche);
  const etat = q.get("achatUS"), numero = q.get("numero") || "";
  return ["retour", "annule"].includes(etat) && NUMERO_US.test(numero) ? { etat, numero } : null;
}
// Session gardée le temps du passage par Stripe, comme pour les courses (même clé, un passage à la fois).
const DUREE_PASSAGE_US_MS = 45 * 60 * 1000;
export function preparerPassageUS({ refresh, contact, numero, lang }, maintenant = Date.now()) {
  if (!refresh || !NUMERO_US.test(numero || "")) return "";
  return JSON.stringify({ refresh, contact, numero, lang, fin: maintenant + DUREE_PASSAGE_US_MS });
}
export function lirePassageUS(texte, numero, maintenant = Date.now()) {
  try {
    const p = JSON.parse(texte || "");
    return typeof p?.refresh === "string" && p.refresh && p.numero === numero && Number.isFinite(p.fin) && p.fin >= maintenant ? p : null;
  } catch { return null; }
}

export function nouvelAchat(d, b, uuid, photo = b.photo || "") {
  return { id: uuid().slice(0, 8), numero: "DEBZ-US-" + String(Math.floor(1000 + Math.random() * 9000)),
    lien: (d.lien || "").trim(), quoi: (d.quoi || "").trim(), photo, vocal: !!b.vocal,
    quantite: Math.max(1, Math.min(5, Number(d.quantite) || 1)),
    ville: VILLES_US.includes(d.ville) ? d.ville : "Conakry", statut: "preparation", cree_le: new Date().toISOString() };
}
// Miniature de 160 px pour la liste : la photo complète (jusqu'à 1 Mo) saturerait la mémoire de session du téléphone.
export function miniature(dataUrl, taille = 160) {
  if (!dataUrl) return Promise.resolve("");
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, taille / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      ok(c.toDataURL("image/jpeg", 0.7));
    };
    img.onerror = () => ok("");
    img.src = dataUrl;
  });
}
const titre = (t, a) => a.quoi || (a.photo ? t("Article en photo", "Item in photo") : a.vocal ? t("Article décrit au micro", "Item described by voice") : t("Article par lien", "Item from link"));
const vignette = (a, e) => a.photo ? `<img class="usaVignette" src="${a.photo}" alt="">` : `<span class="usaVignette vide" aria-hidden="true">${dessin(a.vocal ? "plus" : "lien")}</span>`;

// 1. La demande : photo d'abord, puis micro, puis lien (facultatif).
export function pageUS({ t, e, heading, b, icon, iso, api = false, retour = "shop" }, br, enregistre) {
  const guinee = iso === "GNF";
  const q = Math.max(1, Math.min(5, Number(br.quantite) || 1));
  const photo = br.photo
    ? `<div class="usaPhotoJointe"><img src="${br.photo}" alt="${t("Photo de l’article", "Item photo")}"><div><strong>${icon("check")}${t("Photo ajoutée", "Photo added")}</strong>
        <label class="link">${t("Changer", "Change")}<input type="file" name="usaPhoto" accept="image/*" hidden></label>${b("demandeSansPhoto", t("Retirer", "Remove"), "link")}</div></div>`
    : `<label class="usaPhoto">${icon("camera")}<strong>${t("Prendre une photo", "Take a photo")}</strong><span>${t("ou choisir une capture d’écran", "or pick a screenshot")}</span><input type="file" name="usaPhoto" accept="image/*" hidden></label>`;
  const vocal = enregistre
    ? `<button type="button" class="demandeMedia enCours" data-action="demandeMicro">${icon("micro")}<span>${t("J’écoute… touchez pour arrêter", "Listening… tap to stop")}</span></button>`
    : br.vocal
      ? `<div class="demandeJoint">${icon("micro")}<span>${t("Vocal enregistré", "Voice note recorded")} · ${Math.max(1, br.vocalDuree)} s</span>${b("demandeEcouter", t("Écouter", "Play"), "link")}${b("demandeSansVocal", t("Retirer", "Remove"), "link")}</div>`
      : `<button type="button" class="usaMicro" data-action="demandeMicro">${icon("micro")}<span>${br.photo
        ? t("<strong>Ajouter un vocal</strong> (facultatif)", "<strong>Add a voice note</strong> (optional)")
        : t("Pas de photo ? <strong>Dites-le au micro</strong>", "No photo? <strong>Say it out loud</strong>")}</span></button>`;
  return heading(t("Commander aux États-Unis", "Order from the US"), retour) +
    `<ol class="usaFil"><li class="actif"><span>1</span>${t("Montrez l’article", "Show the item")}</li><li><span>2</span>${guinee ? t("Prix en GNF", "Price in GNF") : t("Prix complet", "Full price")}</li><li><span>3</span>${t("Livraison", "Delivery")}</li></ol>
    <form data-action="usaEnvoyer" class="usaForm">
      ${photo}
      ${vocal}
      <details class="usaLien" ${br.lien ? "open" : ""}><summary>${dessin("lien")}${t("J’ai un lien internet", "I have a web link")}</summary>
        <input name="lien" type="url" inputmode="url" placeholder="https://…" autocapitalize="none" value="${e(br.lien || "")}"></details>
      <label class="usaPrecis">${t("Précisions", "Details")} <small>${t("(facultatif)", "(optional)")}</small><textarea name="quoi" rows="2" placeholder="${t("Couleur, taille, mémoire… ex. noir, 256 Go", "Colour, size, storage… e.g. black, 256 GB")}">${e(br.quoi || "")}</textarea></label>
      <div class="usaChoix">
        <fieldset class="usaVille"><legend>${t("Livrer à", "Deliver to")}</legend><div class="usaVilleLigne">
          ${VILLES_US.map((v) => `<label><input type="radio" name="ville" value="${v}" ${(br.ville || "Conakry") === v ? "checked" : ""}><span>${icon("check")}${v}</span></label>`).join("")}
        </div></fieldset>
        <div class="usaQte" role="group" aria-label="${t("Quantité", "Quantity")}"><span class="usaEtiquette">${t("Quantité", "Quantity")}</span>
          <div class="usaCompteur"><button type="button" data-action="usaQte:-1" aria-label="${t("Un de moins", "One less")}" ${q <= 1 ? "disabled" : ""}>−</button><output aria-live="polite">${q}</output><button type="button" data-action="usaQte:1" aria-label="${t("Un de plus", "One more")}" ${q >= 5 ? "disabled" : ""}>+</button></div>
          <input type="hidden" name="quantite" value="${q}"></div>
      </div>
      <button class="wide">${t("Recevoir mon prix", "Get my price")}</button>
      <p class="usaRassure clair">${t("Gratuit et sans engagement · Réponse sous 24 h", "Free, no commitment · Reply within 24 h")}</p>
    </form>
    ${api ? "" : b("usaWhatsApp", t("Ou envoyez la photo sur WhatsApp", "Or send the photo on WhatsApp"), "wide soft usaWa")}
    <details class="usaInterdits"><summary>${t("Articles que nous n’envoyons pas", "Items we don’t ship")}</summary>
      <p>${t("Médicaments, armes, produits inflammables, batteries seules, aliments frais, contrefaçons.", "Medicines, weapons, flammable products, loose batteries, fresh food, counterfeits.")}</p></details>
    ${api ? `<small class="demoNote">${t("Votre demande part sur WhatsApp, avec votre message déjà écrit. Envoyez ensuite la photo : notre équipe vous répond là-bas avec le prix.", "Your request goes to WhatsApp with your message already written. Then send the photo: our team replies there with the price.")}</small>`
      : `<small class="demoNote">${t("Démo : la demande reste sur ce téléphone, rien n’est envoyé.", "Demo: the request stays on this phone, nothing is sent.")}</small>`}`;
}

const etatsUS = (t) => ({
  preparation: [t("Prix en préparation · sous 24 h", "Price in progress · within 24 h"), "recherche"],
  whatsapp: [t("Envoyée sur WhatsApp · réponse là-bas", "Sent on WhatsApp · reply there"), "recherche"],
  devis: [t("Prix prêt", "Price ready"), "trouve"],
  refuse: [t("Devis refusé", "Quote declined"), "introuvable"],
  expire: [t("Devis expiré", "Quote expired"), "introuvable"],
});
const nomEtape = (t, k) => ({
  paye: t("Payé", "Paid"), achete: t("Acheté aux États-Unis", "Bought in the US"), transitaire: t("Chez notre transitaire", "At our forwarder"),
  vol: t("En vol vers Conakry", "Flying to Conakry"), douane: t("Dédouanement", "Customs"), livraison: t("En livraison", "Out for delivery"), livre: t("Livré", "Delivered"),
})[k];

// 2. La liste des achats.
export function listeUS(ctx, achats) {
  const { t, e, b, heading, money, icon, iso, api = false } = ctx;
  const devise = iso === "GNF" ? "GNF" : "USD";
  const cartes = achats.map((a) => {
    const suivi = ETAPES.includes(a.statut);
    const [texte, cls] = suivi ? [nomEtape(t, a.statut), "trouve"] : etatsUS(t)[a.statut];
    return `<article class="demandeCarte usaCarte">
      <div class="usaTete">${vignette(a, e)}<div><h2>${e(titre(t, a))}${a.quantite > 1 ? " · ×" + a.quantite : ""}</h2>
      <small>${t("Livraison à ", "Deliver to ")}${e(a.ville)} · ${e(a.numero)}</small></div></div>
      <span class="demandeEtat ${cls}">${texte}${a.statut === "devis" ? " · " + money(totalDevis(a, devise), devise) : ""}</span>
      ${a.statut === "devis" ? b("usaDevis:" + a.id, t("Voir le prix et payer", "See price and pay") + icon("chevron"), "wide") : ""}
      ${suivi ? b("usaSuivi:" + a.id, t("Suivre mon achat", "Track my purchase") + icon("chevron"), "wide soft") : ""}
      ${a.statut === "preparation" && !api ? b("usaSimDevis:" + a.id, t("Démo · Simuler le prix de l’équipe", "Demo · Simulate the team’s price"), "link") : ""}
    </article>`;
  }).join("");
  return heading(t("Des États-Unis", "From the US"), "shop") +
    `<p class="demandeIntro">${t("Envoyez la photo d’un article : vous recevez le prix complet avant de payer.", "Send a photo of an item: you get the full price before paying.")}</p>` +
    (cartes
      ? `<h2 class="usaTitreListe">${t("Vos achats", "Your purchases")}</h2>${cartes}` + b("usa", icon("camera") + t("Envoyer une autre photo", "Send another photo"), "wide soft usaAutre")
      : b("usa", icon("camera") + t("Envoyer une photo", "Send a photo"), "wide usaAutre"));
}

// 3. Le devis : le total d'abord, dans la monnaie du client, puis le détail.
export function devisUS(ctx, a) {
  const { t, e, b, heading, money, icon, consent, iso, api = false } = ctx;
  const devise = iso === "GNF" ? "GNF" : "USD", autre = devise === "GNF" ? "USD" : "GNF";
  const noms = { produit: t("Prix de l’article, taxe américaine comprise", "Item price, US tax included"), transport: t("Avion jusqu’à Conakry et assurance", "Flight to Conakry and insurance"),
    douane: t("Douane à Conakry", "Conakry customs"), livraison: t("Livraison à ", "Delivery to ") + e(a.ville), service: t("Service DEBZ", "DEBZ service") };
  const fin = new Date(a.devis.expire);
  const quand = fin.toLocaleString(t("fr-FR", "en-US"), { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  const iphone = /iphone/i.test(a.quoi + " " + a.lien) || (a.photo && !a.quoi);
  const alertes = [
    iphone && t("<strong>iPhone américain :</strong> il marche seulement avec une eSIM (pas de puce). Demandez à Orange ou MTN si votre ligne peut passer en eSIM.", "<strong>US iPhone:</strong> it works only with an eSIM (no SIM card). Ask Orange or MTN whether your line can move to eSIM."),
    iphone && t("<strong>Garantie Apple :</strong> pas de réparateur agréé en Guinée.", "<strong>Apple warranty:</strong> no authorised repairer in Guinea."),
  ].filter(Boolean);
  const permis = a.devis.moyens || ["carte", "om"];
  const moyens = [["om", `<span class="omLogo" aria-hidden="true">OM</span>`, "Orange Money", money(totalDevis(a, "GNF"), "GNF")],
    ["carte", icon("card"), t("Carte bancaire", "Bank card"), money(totalDevis(a, "USD"), "USD")]];
  if (devise === "USD") moyens.reverse();
  const offerts = moyens.filter(([v]) => permis.includes(v));
  return heading(t("Votre prix", "Your price"), "usaListe") +
    `<article class="demandeCarte usaDevis">
      <div class="usaTete">${vignette(a, e)}<div><h2>${e(titre(t, a))}${a.quantite > 1 ? " · ×" + a.quantite : ""}</h2><small>${e(a.numero)}</small></div></div>
      <div class="usaTotal"><small>${t("Total, tout compris", "Total, all included")}</small><strong>${money(totalDevis(a, devise), devise)}</strong>
        <span>${t("Soit ", "That is ")}${money(totalDevis(a, autre), autre)} · 1 $ = ${taux.USD.toLocaleString("fr-FR")} GNF</span></div>
      <details class="usaDetail" open><summary>${t("Ce que comprend ce prix", "What this price includes")}</summary>
        <dl class="usaLignes">${a.devis.lignes.map((l) => `<dt>${noms[l[0]] || e(l[0])}</dt><dd>${money(montantLigne(l, devise), devise)}</dd>`).join("")}</dl></details>
    </article>
    <ul class="usaInfos">
      <li>${icon("clock")}<span>${t("Prix garanti jusqu’au ", "Price held until ")}<strong>${quand}</strong></span></li>
      <li>${icon("route")}<span>${t("Livré en <strong>2 à 3 semaines</strong> après le paiement", "Delivered in <strong>2–3 weeks</strong> after payment")}</span></li>
      <li>${icon("shield")}<span>${t("Remboursé si l’article est perdu, abîmé ou différent", "Refunded if the item is lost, damaged or different")}</span></li>
    </ul>
    ${alertes.length ? `<div class="usaAlerte" role="note">${alertes.map((x) => `<p>${x}</p>`).join("")}</div>` : ""}
    <form data-action="usaAccepter:${a.id}" class="usaPaiement">
      <fieldset><legend>${t("Comment payez-vous ?", "How will you pay?")}</legend>
        ${offerts.map(([v, logo, nom, montant], i) => `<label class="usaMoyen"><input type="radio" name="moyen" value="${v}" ${i ? "" : "checked"}>${logo}<span>${nom}<small>${montant}</small></span></label>`).join("")}
      </fieldset>
      ${consent(t("J’ai compris : une fois l’article acheté, je ne peux plus annuler.", "I understand: once the item is bought, I can no longer cancel."))}
      <button class="wide">${t("Accepter et payer", "Accept and pay")}</button>
    </form>
    ${b("usaRefuser:" + a.id, t("Non merci, refuser ce prix", "No thanks, decline this price"), "link usaRefus")}
    ${api ? "" : `<small class="demoNote">${t("Démo : montants d’exemple, aucun paiement réel.", "Demo: sample amounts, no real payment.")}</small>`}`;
}

// 4. Paiement Orange Money (démo), même principe que pour les courses.
export function paiementOMUS(ctx, a, numero) {
  const { t, e, b, heading, money, api = false } = ctx;
  const montant = money(totalDevis(a, "GNF"), "GNF");
  if (numero)
    return heading(t("Validez sur votre téléphone", "Confirm on your phone"), "usaListe") +
      `<article class="omCarte"><span class="omLogo" aria-hidden="true">OM</span>
        <p>${t(`Une demande de paiement de <strong>${montant}</strong> a été envoyée au <strong>+224 ${e(numero)}</strong>.`, `A payment request for <strong>${montant}</strong> was sent to <strong>+224 ${e(numero)}</strong>.`)}</p>
        <ol class="omEtapes"><li>${t("Regardez votre téléphone", "Check your phone")}</li><li>${t("Tapez votre code secret Orange Money", "Enter your Orange Money PIN")}</li><li>${t("L’achat passe à « Payé » tout seul", "The purchase switches to “Paid” by itself")}</li></ol>
        <small>${t("DEBZ ne voit jamais votre code secret.", "DEBZ never sees your PIN.")}</small>
        ${api ? b("usaActualiser:" + a.id, t("J’ai validé · voir mon achat", "I confirmed · see my purchase"), "wide")
          : b("usaOMValide:" + a.id, t("Démo · Simuler la validation", "Demo · Simulate confirmation"), "wide")}
      </article>`;
  return heading(t("Payer avec Orange Money", "Pay with Orange Money"), "usaListe") +
    `<article class="omCarte"><span class="omLogo" aria-hidden="true">OM</span>
      <small>${t("Total à payer, livraison comprise", "Total due, delivery included")}</small><h2>${montant}</h2>
      <form data-action="usaOM:${a.id}"><label>${t("Numéro Orange Money", "Orange Money number")}<span class="guineaPhone"><span>+224</span><input required name="om" type="tel" inputmode="numeric" placeholder="620 00 00 00" pattern="6[0-9]{8}" autocomplete="tel-national"></span></label><button class="wide">${t("Payer maintenant", "Pay now")}</button></form>
      ${api ? "" : `<small>${t("Démo : aucun paiement réel.", "Demo: no real payment.")}</small>`}
    </article>`;
}

// 5. Le suivi (v2, 28/12/2026) : répond d'abord aux trois questions du client.
// Où est mon article ? (le trajet) · Quand vais-je le recevoir ? (la date) · Dois-je faire quelque chose ? (l'encadré).
// Les 7 étapes restent disponibles, repliées, avec leur date.
const POSITION = { paye: 4, achete: 12, transitaire: 20, vol: 35, douane: 50, livraison: 76, livre: 100 };
const JOUR = 864e5;
export function payerUS(a, moyen, maintenant = Date.now()) {
  a.moyen = moyen; a.statut = "paye";
  a.dates = { paye: new Date(maintenant).toISOString() };
  a.code ||= String(1000 + Math.floor(Math.random() * 9000));
}
export const etapeSuivante = (a, maintenant = Date.now()) => {
  a.statut = ETAPES[Math.min(ETAPES.length - 1, ETAPES.indexOf(a.statut) + 1)];
  (a.dates ||= {})[a.statut] = new Date(maintenant).toISOString();
};
// Animation du suivi (28/12/2026), comme le suivi des courses : à la première ouverture d'un état, la barre se remplit
// depuis la dernière position vue et le véhicule avance ; à la livraison, la maison s'allume et une fête éclate une fois.
// Le respect de « réduire les animations » est assuré par la feuille de style (prefers-reduced-motion).
const vuUS = new Map(), dernierePos = new Map();
function depuisUS(a, p, maintenant = Date.now()) {
  const k = a.numero + ":" + a.statut;
  let v = vuUS.get(k);
  if (!v) { v = { t: maintenant, depuis: dernierePos.get(a.numero) ?? 0 }; vuUS.set(k, v); dernierePos.set(a.numero, p); }
  return maintenant - v.t < 1500 ? v.depuis : null;
}
// Gerbe vers le haut et vers l'intérieur de la carte (la maison est au bord droit) : prune, menthe et or, couleurs de la marque.
const CONFETTIS = [[-150,-70,"#58226E"],[-128,-118,"#6FD9B4"],[-104,-46,"#E3A500"],[-92,-140,"#58226E"],[-76,-96,"#6FD9B4"],[-60,-150,"#E3A500"],
  [-52,-60,"#58226E"],[-38,-124,"#6FD9B4"],[-24,-88,"#E3A500"],[-14,-150,"#58226E"],[-4,-54,"#6FD9B4"],[6,-112,"#E3A500"],[12,-80,"#58226E"],
  [-170,-108,"#E3A500"],[-116,-82,"#58226E"],[-84,-34,"#6FD9B4"],[-30,-40,"#E3A500"],[-140,-150,"#6FD9B4"]];
export function suiviUS(ctx, a, tous = [a]) {
  const { t, e, b, heading, icon, api = false } = ctx;
  const rang = ETAPES.indexOf(a.statut), fini = a.statut === "livre";
  // Premier achat des États-Unis livré à ce client : un message à part.
  const premier = fini && !tous.some((x) => x !== a && x.statut === "livre" && Date.parse(x.dates?.livre || 0) <= Date.parse(a.dates?.livre || 0));
  const lang = t("fr-FR", "en-US");
  const jour = (iso, opt = { day: "numeric", month: "long" }) => new Date(iso).toLocaleDateString(lang, opt);
  const heure = (iso) => new Date(iso).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
  const depart = Date.parse(a.dates?.paye || a.cree_le);
  const phrase = {
    paye: t("Paiement reçu. Nous achetons votre article.", "Payment received. We are buying your item."),
    achete: t("Article acheté. Il part chez notre transitaire à New York.", "Item bought. It is heading to our forwarder in New York."),
    transitaire: t("Votre colis est à New York, prêt à partir.", "Your parcel is in New York, ready to leave."),
    vol: t("Votre colis est dans l’avion pour Conakry.", "Your parcel is on the plane to Conakry."),
    douane: t("Arrivé à Conakry. Passage en douane, droits déjà payés.", "Arrived in Conakry. Going through customs, duties already paid."),
    livraison: t("Le livreur vous apporte votre colis aujourd’hui.", "The driver brings your parcel today."),
    livre: premier ? t("Votre premier achat des États-Unis est arrivé !", "Your first purchase from the US has arrived!") : t("Livré. Merci de votre confiance !", "Delivered. Thank you for your trust!"),
  }[a.statut];
  const quand = fini ? t("Livré le ", "Delivered on ") + jour(a.dates?.livre || Date.now()) + " · " + heure(a.dates?.livre || Date.now())
    : a.statut === "livraison" ? t("Arrive <strong>aujourd’hui</strong>", "Arrives <strong>today</strong>")
    : t("Arrivée prévue <strong>entre le ", "Expected <strong>between ") + jour(depart + 14 * JOUR, { day: "numeric" }) + t(" et le ", " and ") + jour(depart + 21 * JOUR) + "</strong>";
  const p = POSITION[a.statut] ?? 0;
  const depuis = depuisUS(a, p);
  const vehicule = p >= 76 ? icon("moto") : `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>`;
  const lieux = [[0, "🇺🇸", t("États-Unis", "United States")], [50, "🇬🇳", "Conakry"], [100, "🏠", t("Chez vous", "Your home")]];
  const trajet = `<div class="usaTrajet" role="img" aria-label="${t("Avancement : ", "Progress: ")}${p} %">
      <div class="usaPiste"><i style="width:${p}%"></i>${lieux.map(([x]) => `<span class="usaRepere${p >= x ? " atteint" : ""}${x === 100 ? " maison" : ""}" style="left:${x}%"></span>`).join("")}
        ${fini ? "" : `<span class="usaVehicule" style="left:${p}%">${vehicule}</span>`}
        ${fini && depuis !== null ? `<span class="usaFete" aria-hidden="true">${CONFETTIS.map(([x, y, c], i) => `<i style="--x:${x}px;--y:${y}px;--c:${c};--d:${(i % 6) * 35}ms"></i>`).join("")}</span>` : ""}</div>
      <div class="usaLieux">${lieux.map(([x, drapeau, nom]) => `<span class="${p >= x ? "atteint" : ""}">${drapeau} ${nom}</span>`).join("")}</div>
    </div>`;
  const aFaire = fini
    ? `<section class="usaAFaire fini">${icon("check")}<div><strong>${t("Tout est en ordre ?", "Is everything fine?")}</strong><p>${t("Un souci avec l’article ? Écrivez-nous dans les 48 h : nous réglons le problème ou nous vous remboursons.", "A problem with the item? Message us within 48 h: we fix it or refund you.")}</p></div></section>`
    : a.statut === "livraison"
      ? `<section class="usaCode"><small>${t("Votre code secret", "Your secret code")}</small><strong aria-label="${[...(a.code || "")].join(" ")}">${[...(a.code || "····")].map((c) => `<span>${c}</span>`).join("")}</strong>
          <p>${t("Donnez-le au livreur <strong>seulement quand l’article est dans vos mains</strong>. DEBZ ne vous le demandera jamais par téléphone.", "Give it to the driver <strong>only once the item is in your hands</strong>. DEBZ will never ask for it by phone.")}</p></section>`
      : `<section class="usaAFaire">${icon("alerts")}<div><strong>${t("Vous n’avez rien à faire", "Nothing for you to do")}</strong><p>${t("Nous nous occupons de tout et vous prévenons à chaque étape.", "We handle everything and notify you at each step.")}</p></div></section>`;
  const preuves = { achete: t("Facture du vendeur", "Seller invoice"), transitaire: t("Photo du colis", "Parcel photo"), vol: t("Numéro de vol", "Flight number"), livre: t("Photo de la remise", "Handover photo") };
  const pictos = { paye: "card", achete: "cart", transitaire: "orders", vol: "globe", douane: "shield", livraison: "moto", livre: "shop" };
  const etapes = ETAPES.map((k, i) => {
    const passe = i < rang || fini, actuel = i === rang && !fini, date = a.dates?.[k];
    return `<li class="${passe ? "passed" : ""}" ${actuel ? 'aria-current="step"' : ""}><span>${icon(pictos[k])}${passe ? `<em>${icon("check")}</em>` : ""}</span>
      <div>${nomEtape(t, k)}${date ? `<small class="usaDetailEtape">${jour(date, { day: "numeric", month: "short" })} · ${heure(date)}${preuves[k] && (passe || actuel) ? " · " + preuves[k] : ""}</small>` : ""}</div></li>`;
  }).join("");
  return heading(t("Suivi de votre achat", "Purchase tracking"), "usaListe") +
    `<article class="usaSuiviCarte${fini ? " fini" : ""}${depuis !== null ? " anime" : ""}" data-etat="${a.statut}" style="--depuis:${depuis ?? p}%;--vers:${p}%">
      <div class="usaTete">${vignette(a, e)}<div><h2>${e(titre(t, a))}</h2><small>${e(a.numero)}</small></div></div>
      <p class="usaPhrase">${phrase}</p>${premier ? `<p class="usaBienvenue">${t("Bienvenue dans la famille DEBZ. Merci de votre confiance !", "Welcome to the DEBZ family. Thank you for your trust!")}</p>` : ""}
      <p class="usaQuand">${icon(fini ? "check" : "calendar")}<span>${quand}</span></p>
      ${trajet}
    </article>
    ${aFaire}
    <details class="usaEtapes"><summary>${t("Toutes les étapes", "All steps")} <small>${t("étape", "step")} ${fini ? ETAPES.length : rang + 1} ${t("sur", "of")} ${ETAPES.length}</small></summary>
      <ol class="orderSteps pictos usaSuivi">${etapes}</ol></details>
    ${fini ? b("usa", icon("camera") + t("Commander un autre article", "Order another item"), "wide usaAutre") : ""}
    ${b("aideContact", icon("help") + t("Une question ? Écrivez-nous", "A question? Message us"), "wide soft usaAutre")}
    ${fini || api ? "" : b("usaSimEtape:" + a.id, t("Démo · Passer à l’étape suivante", "Demo · Go to the next step"), "link")}`;
}
export const messageWhatsAppUS = (t, br) => {
  const q = Math.max(1, Number(br.quantite) || 1), lien = (br.lien || "").trim(), quoi = (br.quoi || "").trim();
  return t(`Bonjour DEBZ, je voudrais commander cet article des États-Unis${quoi ? " : " + quoi : ""}.${q > 1 ? ` Quantité : ${q}.` : ""} Livraison à ${br.ville || "Conakry"}.${lien ? " Lien : " + lien : ""} Je vous envoie la photo juste après.`,
    `Hello DEBZ, I would like to order this item from the US${quoi ? ": " + quoi : ""}.${q > 1 ? ` Quantity: ${q}.` : ""} Delivery to ${br.ville || "Conakry"}.${lien ? " Link: " + lien : ""} I will send the photo right after.`);
};
