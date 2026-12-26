export default function ContactPage() {
  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="container-page py-12">
        <h1 className="text-3xl font-bold text-neutral-900 mb-8">Contactez-nous</h1>

        <div className="max-w-2xl mx-auto">
          <form className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">Nom</label>
              <input type="text" className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">Email</label>
              <input type="email" className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">Message</label>
              <textarea rows={5} className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
            <button type="submit" className="btn-primary">Envoyer le message</button>
          </form>
        </div>
      </div>
    </div>
  )
}
