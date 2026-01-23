import { useState, FormEvent, useRef } from 'react';
import { QuoteFormData, PropertyType, Urgency, PatioMaterialType, PATIO_MATERIALS, supportsVisualization } from '../types';
import { FormField } from './FormField';
import { ServiceSelect } from './ServiceSelect';

interface QuoteFormProps {
  onSubmit: (data: QuoteFormData) => void;
  isLoading: boolean;
}

interface FormErrors {
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerAddress?: string;
  serviceType?: string;
  jobDescription?: string;
  propertyType?: string;
}

const initialFormData: QuoteFormData = {
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  customerAddress: '',
  serviceType: '',
  jobDescription: '',
  propertyType: 'residential',
  urgency: 'standard',
  squareFootage: undefined,
  patioMaterialType: undefined,
  sitePhoto: undefined,
  preferredDate: '',
  specialRequests: '',
};

export function QuoteForm({ onSubmit, isLoading }: QuoteFormProps) {
  const [formData, setFormData] = useState<QuoteFormData>(initialFormData);
  const [errors, setErrors] = useState<FormErrors>({});
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check if current service supports visualization
  const showPatioOptions = supportsVisualization(formData.serviceType);

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.customerName.trim()) {
      newErrors.customerName = 'Name is required';
    }

    if (!formData.customerEmail.trim()) {
      newErrors.customerEmail = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.customerEmail)) {
      newErrors.customerEmail = 'Please enter a valid email address';
    }

    if (!formData.customerPhone.trim()) {
      newErrors.customerPhone = 'Phone is required';
    } else if (formData.customerPhone.replace(/\D/g, '').length < 10) {
      newErrors.customerPhone = 'Please enter a valid phone number';
    }

    if (!formData.customerAddress.trim()) {
      newErrors.customerAddress = 'Address is required';
    }

    if (!formData.serviceType) {
      newErrors.serviceType = 'Please select a service';
    }

    if (!formData.jobDescription.trim()) {
      newErrors.jobDescription = 'Job description is required';
    } else if (formData.jobDescription.trim().length < 10) {
      newErrors.jobDescription = 'Please provide more details (at least 10 characters)';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      const submitData: QuoteFormData = {
        ...formData,
        squareFootage: formData.squareFootage || undefined,
        preferredDate: formData.preferredDate || undefined,
        specialRequests: formData.specialRequests?.trim() || undefined,
      };
      onSubmit(submitData);
    }
  };

  const updateField = <K extends keyof QuoteFormData>(field: K, value: QuoteFormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }

    // Reset patio-specific fields when service changes
    if (field === 'serviceType') {
      setFormData((prev) => ({
        ...prev,
        [field]: value,
        patioMaterialType: undefined,
        sitePhoto: undefined,
      }));
      setImagePreview(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        alert('Please select an image file');
        return;
      }
      // Validate file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        alert('File size must be less than 10MB');
        return;
      }
      setFormData((prev) => ({ ...prev, sitePhoto: file }));

      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setFormData((prev) => ({ ...prev, sitePhoto: undefined }));
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Customer Information Section */}
      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-4 pb-2 border-b border-gray-200">
          Contact Information
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            type="text"
            label="Full Name"
            required
            value={formData.customerName}
            onChange={(e) => updateField('customerName', e.target.value)}
            error={errors.customerName}
            placeholder="John Smith"
          />
          <FormField
            type="email"
            label="Email Address"
            required
            value={formData.customerEmail}
            onChange={(e) => updateField('customerEmail', e.target.value)}
            error={errors.customerEmail}
            placeholder="john@example.com"
          />
          <FormField
            type="tel"
            label="Phone Number"
            required
            value={formData.customerPhone}
            onChange={(e) => updateField('customerPhone', e.target.value)}
            error={errors.customerPhone}
            placeholder="(555) 123-4567"
          />
          <div className="md:col-span-2">
            <FormField
              type="textarea"
              label="Property Address"
              required
              value={formData.customerAddress}
              onChange={(e) => updateField('customerAddress', e.target.value)}
              error={errors.customerAddress}
              placeholder="123 Main Street, Austin, TX 78701"
              rows={2}
            />
          </div>
        </div>
      </section>

      {/* Job Details Section */}
      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-4 pb-2 border-b border-gray-200">
          Job Details
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ServiceSelect
            value={formData.serviceType}
            onChange={(value) => updateField('serviceType', value)}
            error={errors.serviceType}
          />
          <FormField
            type="select"
            label="Property Type"
            required
            value={formData.propertyType}
            onChange={(e) => updateField('propertyType', e.target.value as PropertyType)}
          >
            <option value="residential">Residential</option>
            <option value="commercial">Commercial</option>
          </FormField>
          <div className="md:col-span-2">
            <FormField
              type="textarea"
              label="Job Description"
              required
              value={formData.jobDescription}
              onChange={(e) => updateField('jobDescription', e.target.value)}
              error={errors.jobDescription}
              placeholder="Please describe what you need done. Include details about the size of the area, any specific requirements, and any other relevant information."
              rows={4}
            />
          </div>
        </div>
      </section>

      {/* Patio Options Section - Only shown for patio-build-out */}
      {showPatioOptions && (
        <section>
          <h2 className="text-xl font-semibold text-gray-800 mb-4 pb-2 border-b border-gray-200">
            Patio Design Options
            <span className="text-sm font-normal text-green-600 ml-2">AI Visualization Available!</span>
          </h2>

          {/* Material Selection */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Select Your Patio Material
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PATIO_MATERIALS.map((material) => (
                <label
                  key={material.id}
                  className={`
                    relative flex cursor-pointer rounded-lg border p-4 shadow-sm focus:outline-none
                    ${formData.patioMaterialType === material.id
                      ? 'border-green-500 ring-2 ring-green-500 bg-green-50'
                      : 'border-gray-300 hover:border-gray-400'
                    }
                  `}
                >
                  <input
                    type="radio"
                    name="patioMaterial"
                    value={material.id}
                    checked={formData.patioMaterialType === material.id}
                    onChange={(e) => updateField('patioMaterialType', e.target.value as PatioMaterialType)}
                    className="sr-only"
                  />
                  <span className="flex flex-1">
                    <span className="flex flex-col">
                      <span className="block text-sm font-medium text-gray-900">{material.name}</span>
                      <span className="mt-1 text-xs text-gray-500">{material.description}</span>
                    </span>
                  </span>
                  {formData.patioMaterialType === material.id && (
                    <span className="absolute -top-2 -right-2 h-5 w-5 bg-green-500 rounded-full flex items-center justify-center">
                      <svg className="h-3 w-3 text-white" fill="currentColor" viewBox="0 0 12 12">
                        <path d="M3.707 5.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4a1 1 0 00-1.414-1.414L5 6.586 3.707 5.293z" />
                      </svg>
                    </span>
                  )}
                </label>
              ))}
            </div>
          </div>

          {/* Photo Upload */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Upload a Photo of Your Yard
              <span className="text-gray-500 font-normal ml-1">(for AI visualization)</span>
            </label>
            <p className="text-sm text-gray-500 mb-3">
              Upload a photo of where you want the patio built, and we'll generate an AI visualization of the finished project!
            </p>

            {!imagePreview ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer hover:border-green-500 hover:bg-green-50 transition-colors"
              >
                <div className="space-y-1 text-center">
                  <svg
                    className="mx-auto h-12 w-12 text-gray-400"
                    stroke="currentColor"
                    fill="none"
                    viewBox="0 0 48 48"
                    aria-hidden="true"
                  >
                    <path
                      d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="flex text-sm text-gray-600">
                    <span className="font-medium text-green-600 hover:text-green-500">
                      Upload a photo
                    </span>
                    <p className="pl-1">or drag and drop</p>
                  </div>
                  <p className="text-xs text-gray-500">PNG, JPG up to 10MB</p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </div>
            ) : (
              <div className="relative">
                <img
                  src={imagePreview}
                  alt="Preview of your yard"
                  className="w-full h-64 object-cover rounded-lg"
                />
                <button
                  type="button"
                  onClick={removeImage}
                  className="absolute top-2 right-2 bg-red-500 text-white p-2 rounded-full hover:bg-red-600 transition-colors"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 text-white px-3 py-1 rounded-full text-sm">
                  {formData.sitePhoto?.name}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Optional Details Section */}
      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-4 pb-2 border-b border-gray-200">
          Additional Information
          <span className="text-sm font-normal text-gray-500 ml-2">(Optional)</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            type="number"
            label="Square Footage"
            value={formData.squareFootage || ''}
            onChange={(e) => updateField('squareFootage', e.target.value ? Number(e.target.value) : undefined)}
            placeholder="e.g., 5000"
            min={0}
          />
          <FormField
            type="select"
            label="Urgency"
            value={formData.urgency}
            onChange={(e) => updateField('urgency', e.target.value as Urgency)}
          >
            <option value="standard">Standard</option>
            <option value="rush">Rush (+50%)</option>
            <option value="emergency">Emergency (+100%)</option>
          </FormField>
          <FormField
            type="date"
            label="Preferred Start Date"
            value={formData.preferredDate || ''}
            onChange={(e) => updateField('preferredDate', e.target.value)}
            min={new Date().toISOString().split('T')[0]}
          />
          <div className="md:col-span-2">
            <FormField
              type="textarea"
              label="Special Requests"
              value={formData.specialRequests || ''}
              onChange={(e) => updateField('specialRequests', e.target.value)}
              placeholder="Any additional notes or special requirements..."
              rows={3}
            />
          </div>
        </div>
      </section>

      {/* Submit Button */}
      <div className="pt-4">
        <button
          type="submit"
          disabled={isLoading}
          className={`
            w-full py-4 px-6 rounded-lg text-white font-semibold text-lg
            transition-all duration-200 transform
            ${isLoading
              ? 'bg-gray-400 cursor-not-allowed'
              : 'bg-green-600 hover:bg-green-700 hover:shadow-lg active:scale-[0.99]'
            }
          `}
        >
          {isLoading ? 'Generating Quote...' : 'Get Your Free Quote'}
        </button>
        <p className="text-center text-sm text-gray-500 mt-3">
          You'll receive a detailed quote via email within minutes
        </p>
      </div>
    </form>
  );
}
