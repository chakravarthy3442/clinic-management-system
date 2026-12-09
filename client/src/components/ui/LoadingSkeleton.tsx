import React from 'react';

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 bg-white rounded-2xl border border-[#E5DEC9] p-5">
            <div className="h-3 bg-[#E5DEC9] rounded w-1/2 mb-3" />
            <div className="h-7 bg-[#EDE7D5] rounded w-1/3" />
          </div>
        ))}
      </div>
      <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-10 bg-[#F8F5EC] rounded-xl" />
        ))}
      </div>
    </div>
  );
};
