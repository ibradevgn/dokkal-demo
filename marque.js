// Nom de l'application affiché aux clients et aux livreurs : le seul endroit à changer pour la renommer.
// Après un changement :
//   1. node marque.mjs           (met à jour le titre, le manifeste, les pages fixes et les applications natives) ;
//   2. npm test                  (vérifie qu'il ne reste aucun ancien nom affiché) ;
//   3. dessiner le nouveau logo  (debz.svg, debz-blanc.svg, debz-entete.svg, icon.svg et les PNG : lettres dessinées, pas du texte) ;
//   4. hors du code : domaine, libellé bancaire Stripe, e-mails Supabase, pages légales relues, charte.html.
// Noms techniques : clés debz.*, cache debz-v…, fichiers debz*.svg, identifiant com.debz.app. Restent liés au serveur ou au domaine :
// l'en-tête X-Dokkal-Ticket, le domaine dokkalapp.com et RELEVE_BANCAIRE (à changer en même temps que le serveur et Stripe).
export const MARQUE = "DEBZ";

// Nom tel qu'il est écrit pour les voix (lecture du téléphone, messages ElevenLabs) : un seul mot, jamais épelé.
// En majuscules, une voix française peut lire « D, E, B, Z » ; écrit « Debz », elle dit « debz » (décision du fondateur, 27/12/2026).
export const MARQUE_DITE = "Debz";

// Libellé qui apparaît sur le relevé bancaire du client : doit rester identique au réglage Stripe.
export const RELEVE_BANCAIRE = "DOKKAL MAMOU";
