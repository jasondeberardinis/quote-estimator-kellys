import { useState } from 'react';
import { QuoteForm } from './components/QuoteForm';
import { QuoteResult } from './components/QuoteResult';
import { LoadingSpinner } from './components/LoadingSpinner';
import { submitQuote } from './api';
import { QuoteFormData, Quote, DeliveryInfo } from './types';

type AppState = 'form' | 'loading' | 'success' | 'error';

function App() {
  const [state, setState] = useState<AppState>('form');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [delivery, setDelivery] = useState<DeliveryInfo | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (formData: QuoteFormData) => {
    setState('loading');
    setError(null);

    try {
      const response = await submitQuote(formData);

      if (response.success && response.quote) {
        setQuote(response.quote);
        setDelivery(response.delivery);
        setState('success');
      } else {
        setError(response.error || 'Failed to generate quote. Please try again.');
        setState('error');
      }
    } catch (err) {
      console.error('Quote submission error:', err);
      setError('Unable to connect to the server. Please check your connection and try again.');
      setState('error');
    }
  };

  const handleNewQuote = () => {
    setQuote(null);
    setDelivery(undefined);
    setError(null);
    setState('form');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-green-700">Kelly's Landscaping</h1>
              <p className="text-gray-500 text-sm">Professional Landscaping Services</p>
            </div>
            <div className="text-right hidden sm:block">
              <p className="text-gray-600 font-medium">(555) 123-4567</p>
              <p className="text-gray-500 text-sm">quotes@kellyslandscaping.com</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6 md:p-8">
          {state === 'form' && (
            <>
              <div className="text-center mb-8">
                <h2 className="text-3xl font-bold text-gray-800">Get Your Free Quote</h2>
                <p className="text-gray-600 mt-2">
                  Fill out the form below and receive a detailed estimate within minutes
                </p>
              </div>
              <QuoteForm onSubmit={handleSubmit} isLoading={false} />
            </>
          )}

          {state === 'loading' && (
            <LoadingSpinner message="Generating your personalized quote..." />
          )}

          {state === 'success' && quote && (
            <QuoteResult
              quote={quote}
              delivery={delivery}
              onNewQuote={handleNewQuote}
            />
          )}

          {state === 'error' && (
            <div className="text-center py-12">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-red-100 rounded-full mb-4">
                <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-800 mb-2">Something Went Wrong</h3>
              <p className="text-gray-600 mb-6 max-w-md mx-auto">{error}</p>
              <button
                onClick={handleNewQuote}
                className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg transition-colors duration-200"
              >
                Try Again
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-4xl mx-auto px-4 py-8 text-center text-gray-500 text-sm">
        <p>&copy; {new Date().getFullYear()} Kelly's Landscaping. All rights reserved.</p>
        <p className="mt-1">Licensed & Insured | Serving Austin and Surrounding Areas</p>
      </footer>
    </div>
  );
}

export default App;
