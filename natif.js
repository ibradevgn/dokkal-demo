// Réglages de l'adresse du serveur, pour le site dokkalapp.com et pour l'application installée (Capacitor).
export const natif = !!globalThis.Capacitor?.isNativePlatform?.();

// Adresse du serveur DEBZ (https://…, sans « / » final). Décision du 26/12/2026 : https://api.dokkalapp.com
// Vide tant que le serveur ne répond pas : le site et l'application installée restent alors en démo.
// Le jour où le serveur répond, écrire ici "https://api.dokkalapp.com" (déjà autorisée dans connect-src de index.html et legal.html).
export const SERVEUR = "https://api.dokkalapp.com";

// Le site public, servi par GitHub Pages : il n'héberge pas le serveur, il doit donc l'appeler à son adresse.
const SITES_PUBLICS = ["dokkalapp.com", "www.dokkalapp.com"];
export const sitePublic = (hote = globalThis.location?.hostname || "") => SITES_PUBLICS.includes(hote);
const distant = (natifActif, hote) => natifActif || sitePublic(hote);

export const urlApi = (path, natifActif = natif, serveur = SERVEUR, hote) =>
  (distant(natifActif, hote) ? serveur : "") + "/v1/" + path;
// Mode réel : « ?api » sur l'ordinateur de travail, ou site public et application installée dès que SERVEUR est rempli.
// Sur dokkalapp.com, plus aucune démo dès que le serveur existe : jamais de faux paiement devant un client.
export const modeApi = (recherche = globalThis.location?.search || "", natifActif = natif, serveur = SERVEUR, hote) =>
  new URLSearchParams(recherche).has("api") || (distant(natifActif, hote) && !!serveur);

// Identifiant aléatoire (28/12/2026) : crypto.randomUUID manque sans HTTPS et sur les téléphones anciens
// (iOS avant 15.4, Chrome Android avant 92) ; sinon la page client restait blanche. Repli au même format
// avec crypto.getRandomValues, disponible partout.
export const uuid = (c = globalThis.crypto) => c.randomUUID?.() ??
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (x) => (x ^ (c.getRandomValues(new Uint8Array(1))[0] & (15 >> (x / 4)))).toString(16));
