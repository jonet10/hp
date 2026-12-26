export default function AProposPage() {
  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="container-page py-12">
        <h1 className="text-3xl font-bold text-neutral-900 mb-8">À propos de Haïti Première</h1>

        <div className="max-w-3xl mx-auto prose text-neutral-800 leading-relaxed">
          <p>Haïti Première est un média généraliste indépendant destiné au public haïtien, à la diaspora haïtienne et au public international.</p>
          <p>Notre mission : fournir une information vérifiée, équilibrée et accessible, en français et en créole haïtien.</p>
          <h2 className="mt-8 text-xl font-bold text-neutral-900">Nos valeurs</h2>
          <ul className="list-disc pl-6 mt-4 space-y-2">
            <li>Indépendance éditoriale</li>
            <li>Vérification des faits</li>
            <li>Respect de la déontologie journalistique</li>
            <li>Accessibilité de l'information</li>
          </ul>
        </div>
      </div>
    </div>
  )
}
