export const getTierTheme = (tier: number | string) => {
  const t = Number(tier);
  if (t === 1) return {
    badgeClass: 'bg-gradient-to-r from-[#FF4E00] to-[#FF8000] text-white shadow-[#FF4E00]/20',
    text: 'text-[#FF4E00]',
    border: 'border-[#FF4E00]',
    hex: '#FF4E00',
    hexEnd: '#FF8000',
    rgb: '255, 78, 0'
  };
  if (t === 2) return {
    badgeClass: 'bg-gradient-to-r from-[#B357FF] to-[#D494FF] text-white shadow-[#B357FF]/20',
    text: 'text-[#B357FF]',
    border: 'border-[#B357FF]',
    hex: '#B357FF',
    hexEnd: '#D494FF',
    rgb: '179, 87, 255'
  };
  if (t === 3) return {
    badgeClass: 'bg-gradient-to-r from-[#00A3FF] to-[#60A5FA] text-white shadow-[#00A3FF]/20',
    text: 'text-[#00A3FF]',
    border: 'border-[#00A3FF]',
    hex: '#00A3FF',
    hexEnd: '#60A5FA',
    rgb: '0, 163, 255'
  };
  if (t === 4) return {
    badgeClass: 'bg-gradient-to-r from-[#10B981] to-[#34D399] text-white shadow-[#10B981]/20',
    text: 'text-[#10B981]',
    border: 'border-[#10B981]',
    hex: '#10B981',
    hexEnd: '#34D399',
    rgb: '16, 185, 129'
  };
  return { // Fallback
    badgeClass: 'bg-gradient-to-r from-[#666666] to-[#888888] text-white shadow-[#666666]/20',
    text: 'text-[#AAAAAA]',
    border: 'border-[#888888]',
    hex: '#888888',
    hexEnd: '#AAAAAA',
    rgb: '136, 136, 136'
  };
};
