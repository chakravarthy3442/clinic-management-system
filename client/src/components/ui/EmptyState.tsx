import React from 'react';
import { Leaf } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description, action }) => {
  return (
    <div className="bg-white rounded-2xl border border-dashed border-[#A8B99B] p-10 text-center">
      <div className="w-12 h-12 rounded-2xl bg-[#F8F5EC] text-[#245B43] flex items-center justify-center mx-auto mb-3">
        <Leaf className="w-6 h-6" />
      </div>
      <h4 className="text-base font-bold text-[#164B36]">{title}</h4>
      {description && <p className="text-sm text-[#80664A] mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};
