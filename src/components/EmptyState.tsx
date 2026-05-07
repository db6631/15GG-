import React from 'react';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
}

export default function EmptyState({ icon, title, description }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center p-[40px] text-center w-full min-h-[200px] bg-[#111] rounded-[16px] border border-[#222]">
      <div className="text-[#666] mb-[12px] opacity-80">
        {icon}
      </div>
      <h3 className="text-[#E0E0E0] text-[15px] font-[800] mb-[4px]">{title}</h3>
      {description && <p className="text-[#888] text-[12px] max-w-[240px]">{description}</p>}
    </div>
  );
}
