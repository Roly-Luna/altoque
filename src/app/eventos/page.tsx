import { PublicCatalog, type CatalogParams } from "../public-catalog";

export const metadata = { title: "Explorar eventos", description: "Busca partidos y torneos en Lima por distrito y fecha. Paga tu cupo con Yape o Plin." };

export default async function EventsPage({ searchParams }: { searchParams: Promise<CatalogParams> }) {
  return <PublicCatalog params={await searchParams} />;
}
