import './services/auth.js' // API token handling, also for a shared quote opened without the form
import MultiStepForm from './components/MultiStepForm'
import InstallCalculatorButton from './components/InstallCalculatorButton'
import QuotePdfActions from './components/QuotePdfActions'
import { readQuotePage } from './utils/quote-transfer.js'
import { our_office_name, our_broker_name, our_brand_logo } from './config/company.js'

const quotePage = readQuotePage()

function App() {
  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <main className="flex-1 py-1 px-4 sm:px-6">
        <div className="container mx-auto max-w-3xl">
          <header className="brand-header text-center py-3 mb-4">
            <img
              className="brand-logo"
              src={our_brand_logo}
              alt={`${our_office_name} — ${our_broker_name}`}
            />
            <hr className="brand-sep" />
            <div className="calc-badge">
              <span className="calc-badge__title">Домът</span>
              <span className="calc-badge__ribbon">без завишение</span>
            </div>
          </header>
          {!quotePage && <InstallCalculatorButton />}
          <div className="transition-transform duration-300 ease-in-out hover:scale-[1.01]">
            {quotePage ? (
              <section className="mx-auto max-w-xl rounded-xl bg-white p-5 text-gray-900 shadow-sm sm:p-8">
                <h1 className="mb-2 text-2xl font-semibold text-primary">PDF оферта</h1>
                {quotePage.quote ? (
                  <>
                    <p className="mb-5 text-gray-700">{quotePage.quote.selectedTariff.name} · {quotePage.quote.property.settlement}</p>
                    <QuotePdfActions quote={quotePage.quote} standalone />
                  </>
                ) : <p>Офертата не се отвори. Върни се в калкулатора и я отвори отново.</p>}
              </section>
            ) : <MultiStepForm />}
          </div>
        </div>
      </main>
    </div>
  )
}

export default App
