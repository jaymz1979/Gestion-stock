"use server";

import { revalidatePath } from "next/cache";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { creerLieu, desactiverLieu, renommerLieu } from "@/server/services/lieu-service";
import { champ, versEtat, type EtatFormulaire } from "./etat";

export async function creerLieuAction(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  await exigerSession();
  const resultat = await creerLieu(getDb(), { nom: champ(formData, "nom") });
  if (resultat.ok) revalidatePath("/lieux");
  return versEtat(resultat, "Lieu créé");
}

export async function renommerLieuAction(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  await exigerSession();
  const resultat = await renommerLieu(getDb(), champ(formData, "id") ?? "", champ(formData, "nom"));
  if (resultat.ok) revalidatePath("/lieux");
  return versEtat(resultat, "Lieu renommé");
}

export async function desactiverLieuAction(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  await exigerSession();
  const resultat = await desactiverLieu(getDb(), champ(formData, "id") ?? "");
  if (resultat.ok) revalidatePath("/lieux");
  return versEtat(resultat, "Lieu désactivé");
}
