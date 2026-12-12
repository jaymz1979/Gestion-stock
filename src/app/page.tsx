import { redirect } from "next/navigation";
import { PAGE_ACCUEIL } from "@/server/auth/routes";

export default function Accueil() {
  redirect(PAGE_ACCUEIL);
}
