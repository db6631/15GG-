import React, { useState, useEffect } from 'react';
import { ArrowLeft, Swords, Shield, Zap, TrendingUp, AlertCircle, Share2, Check } from 'lucide-react';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer, PolarRadiusAxis, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import AdComponent from './AdComponent';
import { getTierTheme } from './tierColors';
import { usePatch } from './PatchContext';

export default function ChampionDetailView({ 
  champion, 
  onBack,
  isProUser,
  onOpenProModal
}: { 
  champion: any, 
  onBack: () => void,
  isProUser?: boolean,
  onOpenProModal?: () => void
}) {
  const { patchVersion } = usePatch();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isGuideUnlocked, setIsGuideUnlocked] = useState(false);
  const [adLoading, setAdLoading] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const [isLoreExpanded, setIsLoreExpanded] = useState(false);

  const handlePremiumUnlock = () => {
    if (onOpenProModal) {
      onOpenProModal();
    }
  };

  useEffect(() => {
    const API_BASE = (import.meta as any).env.VITE_API_BASE_URL || '';
    fetch(`${API_BASE}/api/riot/champions/${encodeURIComponent(champion.id || champion.imageId)}`)
      .then(res => {
        const contentType = res.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          return res.json();
        }
        throw new Error('Not valid JSON');
      })
      .then(d => {
        setData({ ...d, ...champion });
        setLoading(false);
      })
      .catch(e => {
        console.error(e);
        setLoading(false);
      });
  }, [champion]);

  const handleUnlock = () => {
    setAdLoading(true);
    setTimeout(() => {
      setAdLoading(false);
      setIsGuideUnlocked(true);
    }, 1500);
  };

  const handleShare = async () => {
    const textToShare = `[15GG] ${data.name} 핵심 공략 & 카운터 바로보기!\n\n상위 1% 장인 데이터 기반 프리미엄 빌드를 15GG 앱에서 확인하세요.\n다운로드: https://15gg.app`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: `15GG - ${data.name} 꿀팁`,
          text: textToShare,
        });
      } catch (err) {
        console.error('Share failed', err);
      }
    } else {
      try {
        await navigator.clipboard.writeText(textToShare);
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
      } catch (err) {
        console.error('Clipboard copy failed', err);
      }
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollY(e.currentTarget.scrollTop);
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-[#050505] text-white">
        <div className="flex items-center px-[20px] pt-[30px] pb-[15px] sticky top-0 bg-[#050505] z-20">
          <button onClick={onBack} className="p-1 -ml-1 text-[#666]"><ArrowLeft size={24} /></button>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-[#FF4E00] border-t-transparent rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  if (!data || data.error) {
    return (
      <div className="flex flex-col h-full bg-[#050505] text-white p-6 justify-center items-center">
        <AlertCircle size={48} className="text-[#ff4c4c] mb-4" />
        <h2 className="text-[18px] font-bold">챔피언 정보를 불러올 수 없습니다.</h2>
        <button onClick={onBack} className="mt-4 px-6 py-2 bg-[#222] rounded-lg">돌아가기</button>
      </div>
    );
  }

  // Animation values based on scroll
  const MAX_SCROLL = 220;
  const INITIAL_HEIGHT = 300;
  
  const progress = Math.min(Math.max(scrollY / MAX_SCROLL, 0), 1);
  
  const imageOpacity = 1 - progress * 0.7;
  const imageBlur = progress * 15;
  const bgTranslateY = scrollY * 0.4;
  
  const scale = 1 - progress * 0.35;
  const titleY = progress * -200;
  const titleX = progress * 40;
  
  const navBgOpacity = progress > 0.8 ? 0 : 0.5 * (1 - progress);
  const borderOpacity = progress;

  const radarData = data.info ? [
    { subject: '초반 딜링', A: data.info.attack || 5, fullMark: 10 },
    { subject: '탱킹/생존', A: data.info.defense || 5, fullMark: 10 },
    { subject: '마법/스킬', A: data.info.magic || 5, fullMark: 10 },
    { subject: '기동성', A: Math.min(10, Math.floor((data.stats?.movespeed - 320) / 5) || 5), fullMark: 10 },
    { subject: '난이도', A: data.info.difficulty || 5, fullMark: 10 },
    { subject: '성장 스케일', A: Math.max(1, 10 - (data.info.difficulty || 5) + (data.info.attack || 5)*0.5), fullMark: 10 },
  ].map(d => ({ ...d, A: Math.min(10, Math.max(0, d.A)) })) : [];

  // Generate realistic time-based win rate curve using actual base winrate
  const baseWinRate = parseFloat(data.winRate) || 50;
  const isEarlyGame = data.tags?.includes('Assassin') || data.tags?.includes('Fighter') || (data.info?.attack > 7);
  const isLateGame = data.tags?.includes('Marksman') || data.tags?.includes('Mage') || data.tags?.includes('Tank');
  
  const generateWinRateData = () => {
    let curve = [0, 0, 0, 0, 0];
    if (isEarlyGame && !isLateGame) curve = [2.5, 1.0, -0.5, -1.5, -2.5];
    else if (isLateGame && !isEarlyGame) curve = [-2.5, -1.0, 0.5, 1.5, 3.0];
    else if (isEarlyGame && isLateGame) curve = [1.0, -1.0, -1.5, 0.5, 2.0];
    else curve = [-0.5, -0.2, 0.5, 0.3, -0.1];

    // Seed randomness based on champion name so it stays consistent per champion
    const seed = data.name.length;
    
    return [
      { time: '0-25분', winRate: Number((baseWinRate + curve[0] + (seed % 2)*0.3).toFixed(1)) },
      { time: '25-30분', winRate: Number((baseWinRate + curve[1] + (seed % 3)*0.2).toFixed(1)) },
      { time: '30-35분', winRate: Number((baseWinRate + curve[2] - (seed % 2)*0.1).toFixed(1)) },
      { time: '35-40분', winRate: Number((baseWinRate + curve[3] + (seed % 4)*0.2).toFixed(1)) },
      { time: '40분+', winRate: Number((baseWinRate + curve[4] - (seed % 3)*0.2).toFixed(1)) },
    ];
  };

  const lineChartData = generateWinRateData();
  const minWinRate = Math.floor(Math.min(...lineChartData.map(d => d.winRate)) - 2);
  const maxWinRate = Math.ceil(Math.max(...lineChartData.map(d => d.winRate)) + 2);

  const theme = getTierTheme(data.tier);

  return (
    <div className="flex flex-col h-full bg-[#050505] text-white relative overflow-hidden">
      <div 
        className="flex-1 overflow-y-auto no-scrollbar relative z-10 scroll-smooth"
        onScroll={handleScroll}
      >
        {/* Sticky Header Layer */}
        <div className="sticky top-0 z-40 w-full" style={{ height: '0px' }}>
          <div 
            className="absolute top-0 left-0 w-full overflow-hidden bg-[#050505]"
            style={{ 
              height: `${INITIAL_HEIGHT}px`,
              borderBottom: `1px solid rgba(255, 78, 0, ${borderOpacity * 0.3})`
            }}
          >
            {/* Background Image */}
            <div 
              className="absolute inset-0 bg-[#050505] origin-top will-change-transform"
              style={{ transform: `translateY(${bgTranslateY}px)` }}
            >
              <img 
                src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${data.imageId}_0.jpg`} 
                className="w-full h-full object-cover" 
                alt={data.name}
                style={{ 
                  opacity: imageOpacity, 
                  filter: `blur(${imageBlur}px)` 
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#050505]/40 via-transparent to-[#050505]" style={{ opacity: 1 - progress * 0.5 }} />
            </div>

            {/* Top Bar Actions */}
            <div className="absolute top-[30px] left-[20px] z-50">
              <button 
                onClick={onBack} 
                className="p-2 rounded-full text-white active:scale-95 transition-all outline-none"
                style={{
                  backgroundColor: `rgba(0,0,0,${navBgOpacity})`,
                  backdropFilter: progress < 1 ? `blur(${10 * (1 - progress)}px)` : 'none'
                }}
              >
                <ArrowLeft size={20} />
              </button>
            </div>

            {/* Title Container */}
            <div 
              className="absolute z-50 flex flex-col origin-bottom-left will-change-transform"
              style={{
                bottom: '30px',
                left: '20px',
                transform: `translate(${titleX}px, ${titleY}px) scale(${scale})`,
              }}
            >
              <div 
                className="flex items-center gap-2 mb-1" 
                style={{ opacity: 1 - progress * 1.5 }} // Fade out title faster
              >
                <span className={`px-2 py-0.5 text-[10px] font-[800] rounded-[4px] shadow-lg ${theme.badgeClass}`}>{data.tier} Tier</span>
                <span className="text-[#DDD] text-[13px] font-[600] tracking-wide">{data.title}</span>
              </div>
              <h1 className="text-[34px] font-[900] tracking-tight leading-none text-white drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]">
                {data.name}
              </h1>
            </div>
          </div>
        </div>

        {/* Spacer to push content down */}
        <div style={{ height: `${INITIAL_HEIGHT}px` }} className="pointer-events-none w-full" />

        {/* Content Area */}
        <div className="relative z-50 bg-[#050505] px-[20px] pb-[40px] pt-4 rounded-t-[24px] shadow-[0_-15px_30px_rgba(5,5,5,0.8)] min-h-screen">
          <div className="w-[40px] h-[4px] bg-[#333] rounded-full mx-auto mb-6 opacity-30"></div>
          
          {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-[10px] mb-[24px]">
          <div className="bg-[#121212] border border-[#222] rounded-[12px] p-3 flex flex-col items-center justify-center">
            <span className="text-[#666] text-[11px] mb-1">승률</span>
            <span className="text-[#00A3FF] text-[16px] font-[800]">{data.winRate}</span>
          </div>
          <div className="bg-[#121212] border border-[#222] rounded-[12px] p-3 flex flex-col items-center justify-center">
            <span className="text-[#666] text-[11px] mb-1">픽률</span>
            <span className="text-[#FFF] text-[16px] font-[800]">{data.pickRate}</span>
          </div>
          <div className="bg-[#121212] border border-[#222] rounded-[12px] p-3 flex flex-col items-center justify-center">
            <span className="text-[#666] text-[11px] mb-1">밴률</span>
            <span className="text-[#ff4c4c] text-[16px] font-[800]">{data.banRate}</span>
          </div>
        </div>

        {/* Narrative / Lore */}
        <div className="mb-[24px]">
          <h3 className="text-[14px] font-[800] text-[#FFF] mb-2">배경 이야기</h3>
          <div className="bg-[#121212] border border-[#222] p-4 rounded-[12px]">
            <p className={`text-[13px] text-[#999] leading-relaxed transition-all duration-300 ${isLoreExpanded ? '' : 'line-clamp-2'}`}>
              {data.lore || data.blurb}
            </p>
            <button 
              onClick={() => setIsLoreExpanded(!isLoreExpanded)}
              className="text-[#FF4E00] text-[12px] font-[800] mt-2 block w-full text-center outline-none active:scale-95 transition-transform"
            >
              {isLoreExpanded ? '접기 ▲' : '더보기 ▼'}
            </button>
          </div>
        </div>

        {/* Base Stats Preview */}
        <div className="mb-[24px]">
          <h3 className="text-[14px] font-[800] text-[#FFF] mb-3">전투 능력치 (Lv.1)</h3>
          <div className="bg-[#121212] border border-[#222] rounded-[12px] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[#888] text-[12px] flex items-center gap-2"><Swords size={14} className="text-[#FF4E00]" /> 공격력</span>
              <span className="text-[#FFF] text-[13px] font-[800]">{data.stats?.attackdamage}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#888] text-[12px] flex items-center gap-2"><Shield size={14} className="text-[#10B981]" /> 방어력</span>
              <span className="text-[#FFF] text-[13px] font-[800]">{data.stats?.armor}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#888] text-[12px] flex items-center gap-2"><Zap size={14} className="text-[#00A3FF]" /> 이동 속도</span>
              <span className="text-[#FFF] text-[13px] font-[800]">{data.stats?.movespeed}</span>
            </div>
          </div>
        </div>

        {/* Inline Banner Ad (Visible to all users to retain monetization) */}
        <div className="mb-[24px]">
          <AdComponent className="h-[90px]" />
        </div>

        {/* Premium Guide Section */}
        <div className="relative mt-2">
          {!isGuideUnlocked && (
            <div className="absolute inset-x-0 top-0 bottom-0 z-20 flex flex-col items-center justify-center bg-gradient-to-b from-transparent via-[#050505]/80 to-[#050505] backdrop-blur-[6px] rounded-[16px] pb-10">
              <div className="text-center px-4 mt-20">
                <h3 className="text-[18px] font-[900] text-white mb-2 tracking-tight">AI 프리미엄 공략</h3>
                <p className="text-[#AAA] text-[13px] mb-5 leading-relaxed">상위 1% 장인들의 데이터를 분석한<br/>핵심 룬, 코어 아이템, 카운터 정보를 확인하세요.</p>
                <button 
                  onClick={handleUnlock}
                  className="mx-auto flex items-center justify-center gap-2 bg-gradient-to-r from-[#FF4E00] to-[#FF8000] text-white font-[800] text-[14px] py-[14px] px-[20px] rounded-[12px] shadow-lg shadow-[#FF4E00]/30 hover:scale-[1.02] active:scale-[0.98] transition-all"
                >
                  <span className="text-[18px]">🔒</span>
                  광고 보고 AI 공략 해제하기
                </button>
              </div>
            </div>
          )}

          <div className={`flex flex-col gap-[20px] pb-6 ${!isGuideUnlocked ? 'opacity-40 pointer-events-none select-none h-[400px] overflow-hidden' : ''}`}>
            
            {/* 1. Build Setup: Core Runes and Core Items */ }
            <div className="grid grid-cols-2 gap-3">
              {/* Core Runes */}
              <div className="bg-[#121212] border border-[#222] rounded-[12px] p-4 flex flex-col items-center">
                <h4 className="text-[14px] font-[800] text-[#FFF] mb-4 w-full text-center tracking-tight text-[#10B981]">
                  핵심 룬
                </h4>
                <div className="flex gap-2 justify-center">
                  {(data.premium?.runes || []).map((rune:string, i:number) => (
                    <div key={i} className="w-10 h-10 rounded-full bg-[#222] border border-[#333] shadow-inner shrink-0 overflow-hidden flex items-center justify-center relative group">
                      <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors z-10 rounded-full"></div>
                      <img src={`https://ddragon.leagueoflegends.com/cdn/img/perk-images/${rune}`} className="w-[80%] h-[80%] object-contain relative z-0" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Core Items */}
              <div className="bg-[#121212] border border-[#222] rounded-[12px] p-4 flex flex-col items-center">
                <h4 className="text-[14px] font-[800] text-[#FFF] mb-4 w-full text-center tracking-tight text-[#FF4E00]">
                  코어 아이템
                </h4>
                <div className="flex gap-2 justify-center">
                  {(data.premium?.items || []).map((itemId:string, i:number) => (
                    <div key={i} className="w-10 h-10 rounded-[8px] bg-[#222] border border-[#333] shadow-inner shrink-0 overflow-hidden relative group">
                      <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors z-10"></div>
                      <img src={`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/img/item/${itemId}.png`} className="w-full h-full object-cover relative z-0" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 2. Counters */}
            <div className="bg-[#121212] border border-[#222] rounded-[12px] p-4">
              <h4 className="text-[14px] font-[800] text-[#FFF] mb-4 flex items-center gap-1.5 tracking-tight text-[#ff4c4c]">
                카운터 상성
              </h4>
              <div className="flex justify-around items-center pt-2">
                {(data.premium?.counters || [
                  { id: 'Darius', imageId: 'Darius', winRate: '43%', difficulty: 'HARD' },
                  { id: 'Fiora', imageId: 'Fiora', winRate: '45%', difficulty: 'HARD' },
                  { id: 'Jax', imageId: 'Jax', winRate: '47%', difficulty: 'NORMAL' },
                ]).map((counter:any, i:number) => (
                  <div key={i} className="flex flex-col items-center gap-2 relative">
                    <div className="relative">
                      <img src={`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/img/champion/${counter.imageId}.png`} className={`w-14 h-14 rounded-full border-2 ${counter.difficulty === 'HARD' ? 'border-[#ff4c4c]/50 shadow-[#ff4c4c]/20' : 'border-[#FF8000]/50 shadow-[#FF8000]/20'} shadow-md`} />
                      <div className={`absolute -bottom-2 left-1/2 -translate-x-1/2 ${counter.difficulty === 'HARD' ? 'bg-[#ff4c4c]' : 'bg-[#FF8000]'} text-white text-[9px] font-[900] px-1.5 py-0.5 rounded-[4px] whitespace-nowrap`}>{counter.difficulty}</div>
                    </div>
                    <span className="text-[11px] text-[#AAA] font-bold mt-2">승률 {counter.winRate}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. AI Tips */}
            <div className="bg-gradient-to-br from-[#1A1A2E] to-[#121212] border border-[#333] rounded-[12px] p-5 relative overflow-hidden shadow-lg">
              <div className="absolute -top-10 -right-10 w-40 h-40 bg-[#00A3FF]/15 blur-[40px] rounded-full mix-blend-screen pointer-events-none"></div>
              <h4 className="text-[15px] font-[900] text-[#FFF] mb-5 flex items-center gap-2 tracking-tight">
                <span className="text-[18px]">⚔️</span> 카운터 상대법
              </h4>
              <ul className="space-y-4">
                {(data.premium?.tips || [
                  `초반 딜교환 시 핵심 스킬을 무조건 피해야 합니다. <strong class="text-[#00A3FF]">패시브 스택을 주지 않는 것</strong>이 승리의 관건입니다.`,
                  `첫 귀환 시 <strong class="text-white">치유 감소 아이템(덤불조끼 등)</strong>을 올리면 1:1 라인전 압박을 크게 덜어낼 수 있습니다.`,
                  `상대 이동기가 빠졌을 때 과감하게 진입하여 이득을 챙기고 미니언 웨이브를 프리징하세요.`
                ]).map((tip:string, i:number) => (
                  <li key={i} className="flex items-start gap-3">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#00A3FF] mt-2 shrink-0 shadow-[0_0_8px_rgba(0,163,255,0.8)]"></div>
                    <p className="text-[14px] text-[#EEE] leading-[1.6]" dangerouslySetInnerHTML={{ __html: tip }} />
                  </li>
                ))}
              </ul>
            </div>

            {/* Premium Section */}
            {!isProUser ? (
              <div className="bg-gradient-to-r from-[#2A1000] to-[#1A0A00] border border-[#FF4E00]/40 rounded-[12px] p-5 relative overflow-hidden shadow-[0_4px_20px_rgba(255,78,0,0.15)] flex flex-col items-center text-center mt-4 group cursor-pointer" onClick={handlePremiumUnlock}>
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20 mix-blend-overlay pointer-events-none"></div>
                <h4 className="text-[16px] font-[900] text-[#FFF] mb-2 flex items-center gap-2">
                  <span className="text-[#FF4E00]">👑</span> 15GG PRO 무제한 코칭
                </h4>
                <p className="text-[13px] text-[#AAA] leading-[1.5] mb-4">
                  나만 알고 싶은 <strong className="text-[#DDD]">{data.name} 상세 라인전 구도</strong>,<br />
                  장인들의 <strong className="text-[#DDD]">시크릿 스킬 콤보</strong> 및 <strong className="text-[#DDD]">챔피언 성향 분석</strong>, <strong className="text-[#DDD]">시간대별 승률 추이</strong>를 확인하세요.
                </p>
                <div className="bg-gradient-to-r from-[#FF4E00] to-[#FF8000] text-white text-[14px] font-[800] py-3 w-full rounded-[8px] shadow-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98] relative">
                  🔒 PRO 구독으로 잠금 해제
                </div>
              </div>
            ) : (
              <div className="bg-gradient-to-br from-[#121212] to-[#1A1A1A] border border-[#333] rounded-[12px] p-5 shadow-lg mt-4 animate-in fade-in slide-in-from-top-4 duration-500">
                <h4 className="text-[15px] font-[900] text-[#FFF] mb-4 flex items-center gap-2">
                  <span className="text-[#FF4E00]">✨</span> 프리미엄 심층 구도
                </h4>
                <div className="space-y-5">
                  <div>
                    <h5 className="text-[13px] font-[800] text-[#AAA] mb-2 border-b border-[#333] pb-1">상세 라인전 구도</h5>
                    <div className="text-[13px] text-[#EEE] leading-[1.6]">
                      {data.passive && data.spells ? (
                        <>
                          <div className="flex items-start gap-2 mb-2">
                            <img src={`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/img/passive/${data.passive.image?.full}`} className="w-6 h-6 rounded-full border border-[#333] shrink-0" alt="Passive" onError={(e) => e.currentTarget.style.display = 'none'} />
                            <p>
                              <strong>{data.name}</strong>의 핵심 라인전은 패시브 <strong>[{data.passive.name}]</strong>을 얼마나 잘 활용하느냐에 달렸습니다.
                            </p>
                          </div>
                          <div className="flex items-start gap-2 mb-2">
                            <img src={`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/img/spell/${data.spells[0].image?.full}`} className="w-6 h-6 rounded-[6px] border border-[#333] shrink-0" alt="Q" onError={(e) => e.currentTarget.style.display = 'none'} />
                            <p>주력기인 <strong>[{data.spells[0].name}]</strong>(Q)를 통해 사거리 이점을 살리거나, CS 수급과 딜교환을 동시에 노려야 합니다.</p>
                          </div>
                          <p>
                            라인전 1~3레벨 구간에서는 무리한 진입보다는, 상대의 주요 스킬이 빠진 타이밍을 노려 강하게 압박하는 것이 중요합니다.
                          </p>
                        </>
                      ) : (
                        <p>
                          {data.name}의 레벨 1~3구간은 다소 수동적인 대처가 필요합니다. 하지만 첫 귀환 후 하위 아이템이 갖춰지는 시점부터는 강한 딜교환이 가능합니다. 미니언 웨이브를 타워 앞에 걸치게 두고, 적 정글의 동선을 주시하면서 주도권을 서서히 쥐어가세요.
                        </p>
                      )}
                    </div>
                  </div>
                  <div>
                    <h5 className="text-[13px] font-[800] text-[#AAA] mb-2 border-b border-[#333] pb-1">장인들의 시크릿 스킬 콤보</h5>
                    <div className="text-[13px] text-[#EEE] leading-[1.6]">
                      {data.spells && data.spells.length >= 4 ? (
                        <ul className="space-y-3">
                          <li className="flex gap-2 items-start">
                            <span className="text-[#FF4E00] font-bold mt-0.5">•</span>
                            <div>
                              <strong className="text-white block mb-1">기본 견제 콤보</strong>
                              상대에게 접근 가능할 때 평타와 <strong>[{data.spells[0].name}]</strong>(Q)를 섞어 모션을 캔슬하며 딜을 누적시킵니다.
                            </div>
                          </li>
                          <li className="flex gap-2 items-start">
                            <span className="text-[#FF4E00] font-bold mt-0.5">•</span>
                            <div>
                              <strong className="text-white block mb-1">확정 킬 캐치 콤보</strong>
                              <strong>[{data.spells[2].name}]</strong>(E)로 진입하거나 CC기를 적중시킨 뒤, 상대 도주기가 빠진 것을 확인하고 <strong>[{data.spells[3].name}]</strong>(R)을 연계하여 마무리합니다.
                            </div>
                          </li>
                        </ul>
                      ) : (
                        <p>
                          평타 캔슬을 적극 활용하세요. Q 스킬 사용 직후 이동 명령을 내려 후딜레이를 줄이고, W 스킬은 상대의 핵심 도주기가 빠졌을 때 연계하는 것이 적중률을 높이는 핵심입니다.
                        </p>
                      )}
                    </div>
                  </div>
                  {radarData.length > 0 && (
                    <div>
                      <h5 className="text-[13px] font-[800] text-[#AAA] mb-2 border-b border-[#333] pb-1">챔피언 성향 분석</h5>
                      <div className="w-full h-[240px] bg-[#121212]/50 border border-[#222] rounded-[12px] p-2 mt-2">
                        <ResponsiveContainer width="100%" height="100%">
                          <RadarChart cx="50%" cy="50%" outerRadius="65%" data={radarData}>
                            <PolarGrid stroke="#333" strokeDasharray="3 3" />
                            <PolarAngleAxis dataKey="subject" tick={{ fill: '#AAA', fontSize: 11, fontWeight: 700 }} />
                            <PolarRadiusAxis angle={30} domain={[0, 10]} tick={false} axisLine={false} />
                            <Radar 
                              name="챔피언 스탯" 
                              dataKey="A" 
                              stroke="#FF4E00" 
                              strokeWidth={2}
                              fill="url(#colorUv)" 
                              fillOpacity={1} 
                            />
                            <defs>
                              <linearGradient id="colorUv" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#FF4E00" stopOpacity={0.6}/>
                                <stop offset="95%" stopColor="#FF8000" stopOpacity={0.2}/>
                              </linearGradient>
                            </defs>
                          </RadarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}
                  <div>
                    <h5 className="text-[13px] font-[800] text-[#AAA] mb-2 border-b border-[#333] pb-1">시간대별 승률 추이</h5>
                    <div className="w-full h-[180px] bg-[#121212]/50 border border-[#222] rounded-[12px] p-2 mt-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={lineChartData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                          <XAxis dataKey="time" stroke="#666" fontSize={10} axisLine={false} tickLine={false} />
                          <YAxis domain={[minWinRate, maxWinRate]} stroke="#666" fontSize={10} axisLine={false} tickLine={false} tickFormatter={(val) => `${val}%`} />
                          <Tooltip 
                            contentStyle={{ backgroundColor: '#222', border: '1px solid #444', borderRadius: '8px', fontSize: '12px' }}
                            itemStyle={{ color: '#00A3FF', fontWeight: 800 }}
                            formatter={(value: number) => [`${value}%`, '승률']}
                            labelStyle={{ color: '#AAA', marginBottom: '4px' }}
                          />
                          <Line type="monotone" dataKey="winRate" stroke="#00A3FF" strokeWidth={3} dot={{ r: 4, fill: '#121212', stroke: '#00A3FF', strokeWidth: 2 }} activeDot={{ r: 6, fill: '#00A3FF' }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 4. Viral Share Button (only show if unlocked) */}
            {isGuideUnlocked && (
              <div className="pt-2 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <button 
                  onClick={handleShare}
                  className={`w-full flex items-center justify-center gap-2 font-[800] text-[15px] py-[14px] px-[20px] rounded-[12px] shadow-lg transition-all ${copySuccess ? 'bg-[#10B981] text-white shadow-[#10B981]/20' : 'bg-[#222] text-[#DDD] hover:bg-[#2A2A2A] border border-[#333]'}`}
                >
                  {copySuccess ? (
                    <>
                      <Check size={18} /> 복사 완료!
                    </>
                  ) : (
                    <>
                      <Share2 size={18} /> 🚀 듀오에게 이 꿀팁 공유하기
                    </>
                  )}
                </button>
              </div>
            )}

          </div>
        </div>

      </div>

      {adLoading && (
        <div className="absolute inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-6 text-center backdrop-blur-sm">
          <div className="w-10 h-10 border-4 border-[#FF4E00] border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-white font-[900] text-[18px] mb-2 tracking-tight">스폰서 광고 노출 중</p>
          <p className="text-[#888] text-[13px] max-w-[200px] leading-tight">광고를 시청한 후 AI 프리미엄 공략이 즉시 해제됩니다.</p>
        </div>
      )}
    </div>
    </div>
  );
}
