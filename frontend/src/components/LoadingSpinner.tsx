interface LoadingSpinnerProps {
  message?: string;
}

export function LoadingSpinner({ message = 'Generating your quote...' }: LoadingSpinnerProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      <div className="relative">
        {/* Outer ring */}
        <div className="w-16 h-16 border-4 border-green-200 rounded-full"></div>
        {/* Spinning ring */}
        <div className="w-16 h-16 border-4 border-green-600 rounded-full border-t-transparent animate-spin absolute top-0 left-0"></div>
      </div>
      <p className="mt-6 text-lg text-gray-600 font-medium">{message}</p>
      <p className="mt-2 text-sm text-gray-400">This may take a moment as we prepare your custom quote</p>
    </div>
  );
}
