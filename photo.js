// Photos envoyées au serveur (reçu, remise, demande, signalement) : contrat du 26/12.
// Le serveur n'accepte qu'un JPEG d'1 Mio au plus et de 4 mégapixels au plus : on le garantit ici,
// quel que soit le téléphone (HEIC de l'iPhone, photo de 48 Mpx, image tournée, PNG transparent).

export const PHOTO_MAX_OCTETS = 900000; // marge sous la limite du serveur (1 048 576 octets)
export const FICHIER_MAX_OCTETS = 25000000; // une photo de 48 Mpx d'iPhone dépasse souvent 12 Mo
const COTES = [1280, 1024, 800]; // 1280 × 1280 = 1,6 Mpx, loin des 4 Mpx du serveur
const QUALITES = [0.78, 0.66, 0.54];

// Octets réels d'une adresse data: en base64.
export const octets = (data) => {
  const i = data.indexOf(",");
  const b64 = data.slice(i + 1);
  return Math.floor((b64.length * 3) / 4) - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0);
};
export const jpegValide = (data) =>
  typeof data === "string" && data.startsWith("data:image/jpeg;base64,") && octets(data) <= PHOTO_MAX_OCTETS;

const fr = (texte) => texte;

async function ouvrir(file, t) {
  try {
    // Orientation lue dans la photo : le serveur ne reçoit pas les métadonnées, l'image doit être déjà droite.
    const image = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { image, largeur: image.width, hauteur: image.height, fermer: () => image.close() };
  } catch {
    // Repli : certains navigateurs décodent mieux la photo par une image classique.
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      URL.revokeObjectURL(url);
      throw Error(t("Photo illisible. Reprenez-la avec l’appareil photo du téléphone.", "Unreadable photo. Take it again with the phone’s camera."));
    }
    return { image, largeur: image.naturalWidth, hauteur: image.naturalHeight, fermer: () => URL.revokeObjectURL(url) };
  }
}

export async function photoJpeg(file, t = fr) {
  if (!file?.size) throw Error(t("Choisissez une photo.", "Choose a photo."));
  if (file.size > FICHIER_MAX_OCTETS) throw Error(t("Photo trop lourde (plus de 25 Mo). Choisissez-en une autre.", "Photo too large (over 25 MB). Choose another one."));
  if (file.type && !file.type.startsWith("image/")) throw Error(t("Ce fichier n’est pas une photo.", "This file is not a photo."));
  const source = await ouvrir(file, t);
  try {
    if (source.largeur < 16 || source.hauteur < 16) throw Error(t("Photo trop petite. Reprenez-la.", "Photo too small. Take it again."));
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    for (const cote of COTES) {
      const k = Math.min(1, cote / Math.max(source.largeur, source.hauteur));
      canvas.width = Math.max(16, Math.round(source.largeur * k));
      canvas.height = Math.max(16, Math.round(source.hauteur * k));
      ctx.fillStyle = "#fff"; // une image transparente ne devient pas noire
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(source.image, 0, 0, canvas.width, canvas.height);
      for (const q of QUALITES) {
        const data = canvas.toDataURL("image/jpeg", q);
        if (jpegValide(data)) return data;
      }
    }
    throw Error(t("Photo trop lourde. Reprenez-la de plus près, avec plus de lumière.", "Photo too heavy. Take it again closer, with more light."));
  } finally {
    source.fermer();
  }
}
