import { PublicCatalog } from "./public-catalog";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pichangas y torneos en Lima", description: "Encuentra tu próximo partido o sigue un torneo sin crear cuenta." };

export default function HomePage() {
  return <PublicCatalog home />;
}
