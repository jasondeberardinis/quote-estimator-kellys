import { Quote, DeliveryInfo } from '../types';

interface QuoteResultProps {
  quote: Quote;
  delivery?: DeliveryInfo;
  onNewQuote: () => void;
}

export function QuoteResult({ quote, delivery, onNewQuote }: QuoteResultProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <div className="space-y-8">
      {/* Success Header */}
      <div className="text-center py-6 bg-green-50 rounded-xl border border-green-200">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-full mb-4">
          <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-green-800">Quote Generated Successfully!</h2>
        <p className="text-green-600 mt-2">
          {delivery?.emailSent
            ? `A copy has been sent to ${quote.customer.email}`
            : 'Your quote is ready'}
        </p>
      </div>

      {/* Quote Summary Card */}
      <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
        <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-sm text-gray-500">Quote Number</p>
              <p className="font-mono text-lg font-semibold text-gray-800">{quote.id.slice(0, 8).toUpperCase()}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Valid Until</p>
              <p className="font-medium text-gray-800">{formatDate(quote.validUntil)}</p>
            </div>
          </div>
        </div>

        {/* Customer Info */}
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-800 mb-2">Prepared For</h3>
          <p className="text-gray-700">{quote.customer.name}</p>
          <p className="text-gray-600 text-sm">{quote.customer.email}</p>
          <p className="text-gray-600 text-sm">{quote.customer.phone}</p>
          <p className="text-gray-600 text-sm mt-1">{quote.customer.address}</p>
        </div>

        {/* Line Items */}
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-800 mb-4">Quote Details</h3>
          <div className="space-y-3">
            {quote.lineItems.map((item, index) => (
              <div key={index} className="flex justify-between items-start py-2 border-b border-gray-100 last:border-0">
                <div className="flex-1">
                  <p className="font-medium text-gray-800">{item.description}</p>
                  <p className="text-sm text-gray-500">
                    {item.quantity} {item.unit} @ {formatCurrency(item.unitPrice)} each
                  </p>
                </div>
                <p className="font-medium text-gray-800 ml-4">{formatCurrency(item.total)}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Totals */}
        <div className="px-6 py-4 bg-gray-50">
          <div className="space-y-2">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>{formatCurrency(quote.subtotal)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Tax ({(quote.taxRate * 100).toFixed(2)}%)</span>
              <span>{formatCurrency(quote.taxAmount)}</span>
            </div>
            <div className="flex justify-between text-xl font-bold text-gray-800 pt-2 border-t border-gray-300">
              <span>Total</span>
              <span className="text-green-600">{formatCurrency(quote.total)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Scope of Work Preview */}
      <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
        <h3 className="font-semibold text-gray-800 mb-3">Scope of Work</h3>
        <p className="text-gray-600 whitespace-pre-line">{quote.proposalContent.scopeOfWork}</p>
      </div>

      {/* Timeline */}
      <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
        <h3 className="font-semibold text-gray-800 mb-3">Timeline</h3>
        <p className="text-gray-600 whitespace-pre-line">{quote.proposalContent.timeline}</p>
      </div>

      {/* Email Confirmation */}
      {delivery?.emailSent && (
        <div className="bg-blue-50 rounded-xl border border-blue-200 p-6">
          <div className="flex items-start">
            <svg className="w-6 h-6 text-blue-600 mt-0.5 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <div>
              <h4 className="font-semibold text-blue-800">Check Your Email</h4>
              <p className="text-blue-600 mt-1">
                A detailed quote with PDF attachment has been sent to <strong>{quote.customer.email}</strong>.
                Please check your spam folder if you don't see it within a few minutes.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-4 pt-4">
        <button
          onClick={onNewQuote}
          className="flex-1 py-3 px-6 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg transition-colors duration-200"
        >
          Request Another Quote
        </button>
        {delivery?.pdfUrl && (
          <a
            href={delivery.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-3 px-6 bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold rounded-lg text-center transition-colors duration-200"
          >
            Download PDF
          </a>
        )}
      </div>
    </div>
  );
}
