import { photoJpeg } from "./photo.js";
// Reçu et photo de remise : même préparation que partout (photo.js), en français pour le livreur.
export const receipt = (file) => photoJpeg(file);
