import { SERVICES } from '../types';
import { FormField } from './FormField';

interface ServiceSelectProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

export function ServiceSelect({ value, onChange, error }: ServiceSelectProps) {
  return (
    <FormField
      type="select"
      label="Service Type"
      required
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={error}
    >
      <option value="">Select a service...</option>
      {SERVICES.map((service) => (
        <option key={service.id} value={service.id}>
          {service.name}
        </option>
      ))}
    </FormField>
  );
}
