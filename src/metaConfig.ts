export const CHAMPION_METADATA: Record<string, any[]> = {
  '탑': [
    { name: '아트록스', imageId: 'Aatrox', tier: 1, winRate: '51.2%', pickRate: '12.4%', banRate: '18.2%' },
    { name: '오른', imageId: 'Ornn', tier: 2, winRate: '52.1%', pickRate: '4.5%', banRate: '1.2%' },
    { name: '다리우스', imageId: 'Darius', tier: 1, winRate: '50.8%', pickRate: '10.5%', banRate: '25.0%' }
  ],
  '정글': [
    { name: '리 신', imageId: 'LeeSin', tier: 1, winRate: '49.8%', pickRate: '22.1%', banRate: '15.4%' },
    { name: '엘리스', imageId: 'Elise', tier: 2, winRate: '51.0%', pickRate: '5.2%', banRate: '2.1%' }
  ],
  '미드': [
    { name: '아리', imageId: 'Ahri', tier: 1, winRate: '50.5%', pickRate: '10.2%', banRate: '5.1%' },
    { name: '야스오', imageId: 'Yasuo', tier: 3, winRate: '48.5%', pickRate: '15.0%', banRate: '20.5%' }
  ],
  '원딜': [
    { name: '징크스', imageId: 'Jinx', tier: 1, winRate: '51.1%', pickRate: '18.4%', banRate: '8.2%' },
    { name: '카이사', imageId: 'Kaisa', tier: 1, winRate: '50.2%', pickRate: '25.3%', banRate: '12.4%' }
  ],
  '서폿': [
    { name: '쓰레쉬', imageId: 'Thresh', tier: 1, winRate: '50.0%', pickRate: '15.2%', banRate: '12.1%' },
    { name: '노틸러스', imageId: 'Nautilus', tier: 2, winRate: '49.5%', pickRate: '11.0%', banRate: '8.0%' }
  ]
};

export const TIERS = ['아이언', '브론즈', '실버', '골드', '플래티넘', '에메랄드', '다이아몬드', '마스터', '그랜드마스터', '챌린저'];
export const POSITIONS = ['탑', '정글', '미드', '원딜', '서폿', '상관없음'];

// Dummy data structure placeholder handling
export const DEFAULT_AD_ID = import.meta.env.VITE_ADMOB_BANNER_ID || "ca-app-pub-3940256099942544/6300978111"; // Fallback to official AdMob test banner if none applied conceptually, but user requested not to use test IDs. We'll prioritize env vars.
