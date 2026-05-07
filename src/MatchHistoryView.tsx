import React from 'react';
import { Star, RefreshCw, ChevronRight, Bot } from 'lucide-react';
import { usePatch } from './PatchContext';

export const DEFAULT_AVATAR_SVG = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%23666666"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>';
export const DEFAULT_CHAMP_SVG = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%23666666"><path d="M3 14c0 3.09 1.49 5.8 3.75 7.5.42.3 1.03.11 1.25-.36.43-.91 1.01-1.74 1.7-2.45.22-.22.56-.25.82-.08 1.63 1.07 3.59 1.15 5.34.1.32-.2.72-.11.96.18.57.71 1.07 1.48 1.43 2.33.18.42.7.63 1.11.38C21.68 19.98 23 17.15 23 14c0-3.6-1.92-6.75-4.82-8.49L17.5 4H6.5L5.82 5.51C2.92 7.25 1 10.4 1 14zm12.5-3a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z"/></svg>';

const SPELL_MAP: Record<number, string> = {
  21: 'SummonerBarrier', 1: 'SummonerBoost', 14: 'SummonerDot',
  3: 'SummonerExhaust', 4: 'SummonerFlash', 6: 'SummonerHaste',
  7: 'SummonerHeal', 13: 'SummonerMana', 11: 'SummonerSmite',
  12: 'SummonerTeleport', 32: 'SummonerSnowball', 2202: 'SummonerCherryFlash',
  2201: 'SummonerCherryHold', 39: 'SummonerSnowURFSnowball_Mark',
};

// Perks Cache using lazy load
let perksLoading = false;
const loadPerks = async () => {
    if ((window as any).__PERKS_MAP) return;
    if (perksLoading) return;
    perksLoading = true;
    try {
        const [perksRes, stylesRes] = await Promise.all([
            fetch('/api/meta/perks'),
            fetch('/api/meta/perkstyles')
        ]);
        const perksInfo = await perksRes.json();
        const stylesInfo = await stylesRes.json();
        
        const pMap: any = {};
        const pNameMap: any = {};
        const sMap: any = {};
        const sNameMap: any = {};
        perksInfo.forEach((p: any) => {
            pMap[p.id] = p.iconPath.toLowerCase().replace('/lol-game-data/assets/', 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/');
            pNameMap[p.id] = p.name;
        });
        stylesInfo.styles.forEach((s: any) => {
            sMap[s.id] = s.iconPath.toLowerCase().replace('/lol-game-data/assets/', 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/');
            sNameMap[s.id] = s.name;
        });
        (window as any).__PERKS_MAP = pMap;
        (window as any).__STYLES_MAP = sMap;
        (window as any).__PERKS_NAME_MAP = pNameMap;
        (window as any).__STYLES_NAME_MAP = sNameMap;
        window.dispatchEvent(new Event('perksLoaded'));
    } catch(e) {
      console.error('Failed to load perks', e);
    } finally {
        perksLoading = false;
    }
}
loadPerks();

const SkeletonImage = ({ src, alt, className, onError, ...props }: any) => {
  const [loaded, setLoaded] = React.useState(false);
  return (
    <div className={`relative overflow-hidden bg-[#333] ${className}`}>
      {!loaded && <div className="absolute inset-0 bg-[#444] animate-pulse"></div>}
      <img
        src={src}
        alt={alt}
        className={`w-full h-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        onLoad={() => setLoaded(true)}
        onError={(e) => { setLoaded(true); if (onError) onError(e); }}
        {...props}
      />
    </div>
  );
};

interface MatchHistoryViewProps {
  playerData: any; // We'll expand this based on the mock data
  onSearch: (query: string, forceRefresh?: boolean) => void;
  showToast: (msg: string) => void;
  setCurrentView: (view: string) => void;
  isLoading: boolean;
  isSaved?: boolean;
  onToggleSave?: () => void;
}

// Dummy latest matches to populate the "Recycler View" list
const generateDummyMatches = () => {
  const matches = [];
  for (let i = 0; i < 20; i++) {
    const isWin = Math.random() > 0.45;
    
    // Random K/D/A
    const kills = Math.floor(Math.random() * 15);
    const deaths = Math.floor(Math.random() * 10);
    const assists = Math.floor(Math.random() * 20);
    
    matches.push({
      id: `match-${i}`,
      isWin,
      championId: [23, 64, 51, 84, 157, 222][Math.floor(Math.random() * 6)],
      kills,
      deaths,
      assists,
      spells: [4, 14], // Flash, Ignite
      items: [
        [3031, 3046, 3006][Math.floor(Math.random() * 3)],
        [3072, 3026, 3033][Math.floor(Math.random() * 3)],
        [3089, 3157, 3020][Math.floor(Math.random() * 3)],
        0, 0, 0
      ],
      gameMode: '솔랭',
      timeAgo: `${i + 1}시간 전`,
      isPlaying: i === 0 && Math.random() > 0.5 // Simulate isPlaying on first match sometimes
    });
  }
  return matches;
};

export default function MatchHistoryView({ playerData, onSearch, showToast, setCurrentView, isLoading, isSaved, onToggleSave }: MatchHistoryViewProps) {
  const { patchVersion } = usePatch();
  // 1. Data Calculation Logic (데이터 연산 로직 무결성 확보)
  const [expandedMatchId, setExpandedMatchId] = React.useState<string | null>(null);

  const calcWinRate = (wins: number, losses: number) => {
    if (wins + losses === 0) return 0;
    return Math.floor((wins / (wins + losses)) * 100);
  };

  const getKdaRatio = (kills: number, deaths: number, assists: number) => {
    if (deaths === 0) return 'Perfect';
    return ((kills + assists) / deaths).toFixed(2);
  };

  const getKdaStatus = (kdaRatio: string | number) => {
    if (kdaRatio === 'Perfect') return { text: 'Excellent', color: 'text-[#10B981]' };
    const num = Number(kdaRatio);
    if (num < 2.0) return { text: 'Bad', color: 'text-[#FF4C4C]' };
    if (num < 3.0) return { text: 'Normal', color: 'text-[#A0A0A0]' };
    if (num < 4.0) return { text: 'Good', color: 'text-[#3B82F6]' };
    return { text: 'Excellent', color: 'text-[#10B981]' };
  };

  const [queueFilter, setQueueFilter] = React.useState<'ALL' | '420' | '450'>('ALL');
  const matches = React.useMemo(() => {
    const rawMatches = playerData.matches || [];
    if (queueFilter === 'ALL') return rawMatches;
    if (queueFilter === '420') return rawMatches.filter((m: any) => m.queueId === 420);
    if (queueFilter === '450') return rawMatches.filter((m: any) => m.queueId === 450);
    return rawMatches;
  }, [playerData.matches, queueFilter]);
  
  // Aggregate recent stats based on matches (dynamically updating with tab)
  let totalWins = 0, totalLosses = 0;
  let tKills = 0, tDeaths = 0, tAssists = 0;
  let posCount: Record<string, number> = {};

  if (matches.length > 0) {
    matches.forEach((m: any) => {
      if (m.isWin) totalWins++;
      else totalLosses++;
      
      tKills += m.kills;
      tDeaths += m.deaths;
      tAssists += m.assists;

      const pos = m.position || '없음';
      if (pos !== '없음') {
        posCount[pos] = (posCount[pos] || 0) + 1;
      }
    });
  } else {
     totalWins = playerData.recentWins || 0;
     totalLosses = playerData.recentLosses || 0;
  }

  const winRate = (totalWins + totalLosses) === 0 ? 0 : Math.round((totalWins / (totalWins + totalLosses)) * 100);
  const overallKda = matches.length === 0 ? (playerData.kda || '0.00') : (tDeaths === 0 ? (tKills > 0 ? 'Perfect' : '0.00') : ((tKills + tAssists) / tDeaths).toFixed(2));
  const kdaStatus = getKdaStatus(overallKda);
  
  // Calculate average KDA
  let avgKills = '0.0', avgDeaths = '0.0', avgAssists = '0.0';
  if (matches.length > 0) {
    avgKills = (tKills / matches.length).toFixed(1);
    avgDeaths = (tDeaths / matches.length).toFixed(1);
    avgAssists = (tAssists / matches.length).toFixed(1);
  }

  let preferredPosition = '없음';
  let positionRate = 0;
  if (Object.keys(posCount).length > 0) {
    preferredPosition = Object.keys(posCount).reduce((a, b) => posCount[a] > posCount[b] ? a : b);
    positionRate = Math.round((posCount[preferredPosition] / matches.length) * 100);
  }

  const getPositionIcon = (pos: string) => {
    switch(pos) {
      case '탑': return '🛡️';
      case '정글': return '⚔️';
      case '미드': return '🔥';
      case '원딜': return '🏹';
      case '서포터': return '❤️';
      default: return '❓';
    }
  };
  const getPositionEn = (pos: string) => {
    switch(pos) {
      case '탑': return 'TOP';
      case '정글': return 'JUNGLE';
      case '미드': return 'MID';
      case '원딜': return 'ADC';
      case '서포터': return 'SUP';
      default: return 'NONE';
    }
  };

  const isPlayingNow = playerData.isPlaying || false;

  const handleRefreshClick = () => {
    if (isLoading) return;
    showToast('전적을 강제 갱신 중입니다...');
    onSearch(`${playerData.gameName}#${playerData.tagLine}`, true);
  };

  return (
    <div className="flex flex-col gap-[16px] animate-in fade-in slide-in-from-bottom-4">
      {/* 2. [프로필 영역] */}
      <section className="bg-[#1A1A1A] p-[20px] rounded-[16px] border border-[#282828]">
        <div className="flex items-start gap-[16px]">
          <div className="relative shrink-0">
            <SkeletonImage src={`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/profile-icons/${playerData.iconId || 29}.jpg`} 
                 alt="icon" 
                 className="w-[72px] h-[72px] rounded-[20px] border border-[#333] shadow-lg" 
                 onError={(e: any) => { e.currentTarget.src = DEFAULT_AVATAR_SVG; }} />
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-[#FF4E00] text-white text-[11px] px-2.5 py-0.5 rounded-full font-bold shadow-md">
              {playerData.level || 342}
            </span>
          </div>
          <div className="flex-1 flex flex-col justify-center overflow-hidden pr-2">
            <div className="flex items-center gap-3">
              <h3 className="font-[800] text-[22px] text-white tracking-[-0.5px] truncate">
                {playerData.gameName}
              </h3>
              <div className="flex items-center gap-2 pt-[2px] shrink-0">
                <button onClick={onToggleSave} className={`transition-colors p-1 ${isSaved ? 'text-[#FFC700]' : 'text-[#888] hover:text-[#FFC700]'}`}>
                  <Star size={15} fill={isSaved ? "currentColor" : "none"} strokeWidth={2.5} />
                </button>
                <button onClick={handleRefreshClick} className={`text-[#888] hover:text-white transition-all p-1 ${isLoading ? 'animate-spin cursor-not-allowed text-[#00A3FF]' : ''}`} disabled={isLoading}>
                  <RefreshCw size={15} strokeWidth={2.5} />
                </button>
              </div>
            </div>
            <span className="text-[#888] font-[500] text-[14px] mt-0.5">#{playerData.tagLine}</span>
            <div className="flex items-center gap-2 mt-2 flex-nowrap whitespace-nowrap overflow-visible">
              {isLoading ? (
                <div className="w-[120px] h-[20px] bg-[#333] animate-pulse rounded"></div>
              ) : (
                <>
                  {playerData.tier && !['언랭크', 'UNRANKED'].includes(playerData.tier.toUpperCase()) && (
                    <img 
                      src={`https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-shared-components/global/default/${playerData.tier.toLowerCase()}.png`} 
                      alt={playerData.tier} 
                      className="w-[24px] h-[24px] object-cover drop-shadow-md"
                      onError={(e: any) => e.currentTarget.style.display = 'none'}
                    />
                  )}
                  <span 
                    className="text-[14px] font-[800] uppercase tracking-wider whitespace-nowrap"
                    style={{
                      color: playerData.tier && ['CHALLENGER'].includes(playerData.tier.toUpperCase()) ? '#00E5FF' 
                           : playerData.tier && ['MASTER', 'GRANDMASTER'].includes(playerData.tier.toUpperCase()) ? '#B357FF'
                           : playerData.tier && ['EMERALD', 'PLATINUM'].includes(playerData.tier.toUpperCase()) ? '#10B981'
                           : '#FFC700',
                      filter: playerData.tier && ['CHALLENGER'].includes(playerData.tier.toUpperCase()) ? 'drop-shadow(0 0 8px rgba(0, 229, 255, 0.4))'
                            : playerData.tier && ['MASTER', 'GRANDMASTER'].includes(playerData.tier.toUpperCase()) ? 'drop-shadow(0 0 8px rgba(179, 87, 255, 0.4))'
                            : 'none'
                    }}
                  >
                    {playerData.tier && !['언랭크', 'UNRANKED'].includes(playerData.tier.toUpperCase()) ? playerData.tier.toUpperCase() : 'UNRANKED'} {playerData.tier && !['언랭크', 'UNRANKED', 'MASTER', 'GRANDMASTER', 'CHALLENGER'].includes((playerData.tier || '').toUpperCase()) && playerData.rank}
                  </span>
                  {playerData.tier && !['언랭크', 'UNRANKED'].includes(playerData.tier.toUpperCase()) && (
                    <>
                      <span className="text-[#666] text-[10px]">•</span>
                      <span className="text-[#A0A0A0] text-[13px] font-medium whitespace-nowrap pr-2 flex-shrink-0">{playerData.lp || 0} LP</span>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. [인게임 상태 배너] */}
      {isPlayingNow && (
        <div 
          onClick={() => showToast('상세 관전 정보가 준비중입니다.')}
          className="bg-[#1E3A8A] rounded-[12px] p-[16px] border border-[#2563EB] flex items-center justify-between cursor-pointer active:scale-[0.98] transition-transform shadow-[0_4px_16px_rgba(30,58,138,0.4)]"
        >
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-[#10B981] animate-pulse relative">
              <div className="absolute inset-0 rounded-full bg-[#10B981] animate-ping opacity-75"></div>
            </div>
            <span className="text-[#FFFFFF] text-[14px] font-[700] tracking-tight">현재 게임 중</span>
          </div>
          <span className="text-[#93C5FD] text-[12px] font-medium">상세정보 &gt;</span>
        </div>
      )}

      {/* 4. [요약 데이터 영역 (2x2 Grid)] */}
      <section className="bg-[#1A1A1A] p-[16px] rounded-[16px] border border-[#282828] grid grid-cols-2 gap-[12px]">
        {/* Box 1: 승률 */}
        <div className="bg-[#222] p-[16px] rounded-[12px] flex flex-col justify-center gap-[6px]">
          <div className="text-[11px] text-[#A0A0A0] font-bold">최근 20전 승률</div>
          <div className="font-[800] text-white text-[24px] tracking-tight">
            <span className={winRate >= 50 ? 'text-[#3B82F6]' : 'text-[#FF4C4C]'}>{winRate}%</span>
          </div>
          <div className="text-[12px] text-[#888] font-medium">{totalWins}승 {totalLosses}패</div>
        </div>

        {/* Box 2: KDA */}
        <div className="bg-[#222] p-[16px] rounded-[12px] flex flex-col justify-center gap-[6px]">
          <div className="text-[11px] text-[#A0A0A0] font-bold">최근 20전 KDA</div>
          <div className="font-[800] text-[#FFFFFF] text-[24px] tracking-tight flex items-baseline gap-2">
            <span className={kdaStatus.color}>{overallKda}</span>
          </div>
          <div className="text-[12px] text-[#888] font-medium">
            <span className={kdaStatus.color}>{kdaStatus.text}</span> • {avgKills}/{avgDeaths}/{avgAssists}
          </div>
        </div>

        {/* Box 3: 주 포지션 */}
        <div className="bg-[#222] p-[16px] rounded-[12px] flex flex-col justify-center gap-[6px]">
          <div className="text-[11px] text-[#A0A0A0] font-bold">주 포지션</div>
          <div className="flex items-center gap-3">
             <div className="w-[32px] h-[32px] bg-[#333] rounded-full flex items-center justify-center border border-[#444] shrink-0">
               {getPositionIcon(preferredPosition)}
             </div>
             <div className="flex flex-col gap-[2px]">
               <span className="text-[#FFF] font-[800] text-[15px] whitespace-nowrap">{preferredPosition} ({getPositionEn(preferredPosition)})</span>
               <span className="text-[#3B82F6] font-[700] text-[12px] whitespace-nowrap">{positionRate}% 점유율</span>
             </div>
          </div>
        </div>

        {/* Box 4: 모스트 챔피언 3개 */}
        <div className="bg-[#222] p-[16px] rounded-[12px] flex flex-col justify-center gap-[6px]">
          <div className="text-[11px] text-[#A0A0A0] font-bold">모스트 챔피언</div>
          <div className="flex gap-2">
            {[playerData.topChampions?.[0], playerData.topChampions?.[1], playerData.topChampions?.[2]].filter(c => c).map((champ: any, idx) => {
              const champId = typeof champ === 'object' ? champ.id : champ;
              const champWinRate = typeof champ === 'object' ? champ.winRate : 50;
              const champGames = typeof champ === 'object' ? champ.games : 0;
              return (
                <div key={idx} className="flex flex-col items-center gap-[2px]">
                  <img 
                    src={`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/${champId || 23}.png`} 
                    className="w-[32px] h-[32px] rounded-full border border-[#444] bg-[#111] object-cover mb-[2px]" 
                    alt="champion" 
                    onError={(e: any) => { e.currentTarget.src = DEFAULT_CHAMP_SVG; }} 
                  />
                  <span className="text-[10px] text-white font-bold whitespace-nowrap">{champWinRate}%</span>
                  <span className="text-[9.5px] text-[#888] whitespace-nowrap tracking-tight">{champGames}게임</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. [전적 필터 탭] */}
      <div className="flex bg-[#1A1A1A] p-1 rounded-[12px] border border-[#282828] mb-1">
        <button 
          onClick={() => setQueueFilter('ALL')} 
          className={`flex-1 py-2 rounded-[8px] text-[13px] font-bold transition-colors ${queueFilter === 'ALL' ? 'bg-[#333] text-white' : 'text-[#888] hover:text-[#CCC]'}`}
        >
          전체
        </button>
        <button 
          onClick={() => setQueueFilter('420')} 
          className={`flex-1 py-2 rounded-[8px] text-[13px] font-bold transition-colors ${queueFilter === '420' ? 'bg-[#333] text-white' : 'text-[#888] hover:text-[#CCC]'}`}
        >
          솔로랭크
        </button>
        <button 
          onClick={() => setQueueFilter('450')} 
          className={`flex-1 py-2 rounded-[8px] text-[13px] font-bold transition-colors ${queueFilter === '450' ? 'bg-[#333] text-white' : 'text-[#888] hover:text-[#CCC]'}`}
        >
          무작위 총력전
        </button>
      </div>

      {/* 6. [매치 히스토리 리스트 (Match-V5 API 연동)] */}
      <section className="flex flex-col gap-[12px]">
        {matches.map((match: any, idx: number) => {
          // KDA logic for each match
          const matchKda = getKdaRatio(match.kills, match.deaths, match.assists);
          // Insert native ad at every 5th item (idx = 4, 9, 14...)
          if ((idx + 1) % 5 === 0) {
            return (
              <React.Fragment key={`ad-${idx}`}>
                <div className="w-full bg-[#1A1A1A] rounded-[12px] border border-[#333] p-[16px] flex cursor-pointer relative overflow-hidden active:bg-[#222]" onClick={() => window.open('https://coupang.com', '_blank')}>
                  <span className="absolute top-[8px] right-[8px] text-[9px] px-[6px] py-[2px] bg-[#333] border border-[#444] text-[#888] rounded-[4px] font-bold tracking-wider">스폰서</span>
                  <div className="flex items-center gap-[16px] w-[100%]">
                    <div className="w-[48px] h-[48px] bg-[#222] rounded-full border border-[#444] flex items-center justify-center text-[20px] shadow-inner">🎮</div>
                    <div className="flex flex-col flex-1">
                      <div className="text-[14px] text-[#FFFFFF] font-[800] mb-[2px] tracking-[-0.3px] truncate pr-10">롤 티어 올리는 궁극의 장비 세팅</div>
                      <div className="text-[12px] text-[#888]">15GG 유저 특별 20% 즉시 할인 혜택</div>
                    </div>
                    <ChevronRight size={16} className="text-[#666]" />
                  </div>
                </div>
                <MatchRow 
                  match={match} 
                  matchKda={matchKda} 
                  isExpanded={expandedMatchId === match.id} 
                  onToggle={() => setExpandedMatchId(expandedMatchId === match.id ? null : match.id)}
                  playerGameName={playerData.gameName}
                  playerPuuid={playerData.puuid || ''}
                  playerTier={playerData.tier || ''}
                  playerRank={playerData.rank || ''}
                  onSearch={onSearch}
                />
              </React.Fragment>
            );
          }
          
          return (
            <MatchRow 
              key={match.id} 
              match={match} 
              matchKda={matchKda} 
              isExpanded={expandedMatchId === match.id} 
              onToggle={() => setExpandedMatchId(expandedMatchId === match.id ? null : match.id)}
              playerGameName={playerData.gameName}
              playerPuuid={playerData.puuid || ''}
              playerTier={playerData.tier || ''}
              playerRank={playerData.rank || ''}
              onSearch={onSearch}
              setCurrentView={setCurrentView}
              patchVersion={patchVersion}
            />
          );
        })}
      </section>
    </div>
  );
}

const MatchRow: React.FC<{ match: any, matchKda: string, isExpanded: boolean, onToggle: () => void, playerGameName: string, playerPuuid?: string, playerTier?: string, playerRank?: string, onSearch: (query: string) => void, setCurrentView?: (view: string) => void, patchVersion?: string }> = (props) => {
  const { match, matchKda, isExpanded, onToggle, playerGameName, playerPuuid = '', playerTier = '', playerRank = '', onSearch, setCurrentView, patchVersion = '14.9.1' } = props;
  const [perksLoaded, setPerksLoaded] = React.useState(!!(window as any).__PERKS_MAP);
  React.useEffect(() => {
    if (perksLoaded) return;
    const handler = () => setPerksLoaded(!!(window as any).__PERKS_MAP);
    window.addEventListener('perksLoaded', handler);
    return () => window.removeEventListener('perksLoaded', handler);
  }, [perksLoaded]);

  // Win = #1A2B4C, Loss = #3E1F21
  const bgClass = match.isWin ? 'bg-[#1A2B4C]/80 border-[#2A437C]' : 'bg-[#3E1F21]/80 border-[#6B3135]';
  const labelColor = match.isWin ? 'text-[#3B82F6]' : 'text-[#FF4C4C]';

  const teams = (match.participants || []).reduce((acc: any, p: any) => {
    if (!acc[p.teamId]) acc[p.teamId] = [];
    acc[p.teamId].push(p);
    return acc;
  }, {});

  const getMvp = (team: any[]) => {
    let mvp = null;
    let maxScore = -1;
    team.forEach(p => {
      const score = (p.kills + p.assists) / Math.max(1, p.deaths);
      if (score > maxScore) {
        maxScore = score;
        mvp = p.puuid;
      }
    });
    return mvp;
  };

  const mvpPuuid = React.useMemo(() => getMvp(match.participants?.filter((p:any) => p.win) || []), [match.participants]);
  const acePuuid = React.useMemo(() => getMvp(match.participants?.filter((p:any) => !p.win) || []), [match.participants]);

  const [tiers, setTiers] = React.useState<Record<string, {tier: string, rank: string}>>({});
  
  React.useEffect(() => {
    if (isExpanded) {
       const summonerIds = (match.participants || []).map((p: any) => p.summonerId).filter(Boolean);
       if (summonerIds.length > 0) {
           fetch('/api/riot/tiers/batch', {
               method: 'POST',
               headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify({ summonerIds })
           }).then(r => r.json()).then(data => {
               if (data && !data.error) setTiers(data);
           }).catch(console.error);
       }
    }
  }, [isExpanded, match.participants]);

  const handleAnalyzeClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (setCurrentView) {
      // Store current match for analysis view using localStorage (hybrid app way)
      localStorage.setItem('15gg_analysis_match', JSON.stringify({
        kills: match.kills, deaths: match.deaths, assists: match.assists,
        championId: match.championId, gameMode: match.gameMode,
        championName: match.championName, summonerName: playerGameName
      }));
      setCurrentView('AI 심층 패배 분석 리포트');
    }
  };

  return (
    <div className={`w-full rounded-[12px] border shadow-sm transition-all overflow-hidden ${match.isWin ? 'border-[#2A437C]' : 'border-[#6B3135]'} ${isExpanded ? 'bg-[#111]' : bgClass}`}>
      <div 
        className={`p-[12px] flex items-center justify-between cursor-pointer active:brightness-90 transition-all ${isExpanded ? bgClass : ''}`}
        onClick={onToggle}
      >
        {/* Left: Champ & Spells */}
        <div className="flex flex-col items-center gap-[6px] shrink-0 w-[60px]">
          <SkeletonImage 
            src={`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/${match.championId || 23}.png`} 
            alt="champ" 
            className="w-[48px] h-[48px] rounded-full border-[2px] border-black/50 shadow-sm"
            onError={(e: any) => { e.currentTarget.src = DEFAULT_CHAMP_SVG; }}
          />
          <div className="text-[9px] font-[800] text-[#A0A0A0] text-center w-full truncate whitespace-nowrap">
            {match.timeAgo}
          </div>
        </div>

        {/* Center: KDA */}
        <div className="flex-1 px-[10px] flex flex-col justify-center gap-0.5">
          <div className={`text-[12px] font-[800] tracking-wider ${labelColor} flex items-center gap-2 mb-0.5`}>
            {match.isWin ? 'WIN' : 'DEFEAT'} <span className="text-[#888] font-normal text-[11px]">{match.gameMode}</span>
            {!match.isWin && (
              <button 
                onClick={handleAnalyzeClick} 
                className="ml-auto w-7 h-7 bg-gradient-to-br from-[#FF4E00] to-[#E33E00] text-white rounded-full flex items-center justify-center shadow-md hover:brightness-110 active:scale-95 transition-all outline outline-2 outline-offset-1 outline-transparent hover:outline-[#FF4E00]/30"
                title="AI 패배 요인 분석"
              >
                <Bot size={14} />
              </button>
            )}
          </div>
          <div className="flex flex-col gap-0.5">
            <div className="text-[17px] font-[800] tracking-tight text-white flex items-center gap-1.5 leading-none">
              <span>{match.kills}</span><span className="text-[#666] text-[13px]">/</span>
              <span className="text-[#FF4C4C]">{match.deaths}</span><span className="text-[#666] text-[13px]">/</span>
              <span>{match.assists}</span>
            </div>
            <div className="text-[11px] text-[#A0A0A0] font-[700] tracking-wide mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
              <span>평점 <span className="text-white">{matchKda}</span></span>
              <span>CS {match.cs || 0} <span className="text-[#888]">({(match.cs / (Math.max(match.gameDuration, 60) / 60)).toFixed(1)})</span></span>
              <span>킬관여 <span className="text-[#FFC700]">{Math.round((match.killParticipation || 0) * 100)}%</span></span>
            </div>
            {/* Damage Bar */}
            <div className="mt-1 flex flex-col gap-0.5 w-full pr-[20px]">
              <div className="w-full h-1.5 bg-[#222] rounded-full overflow-hidden flex">
                <div 
                  className={`h-full rounded-full ${match.damageDealt === match.teamMaxDamage && match.damageDealt > 0 ? 'bg-[#FF4E00]' : 'bg-[#666]'}`}
                  style={{ width: `${Math.min(100, (match.damageDealt / (match.teamMaxDamage || 1)) * 100)}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[9px] font-bold">
                <span className="text-[#A0A0A0]">딜량 {match.damageDealt?.toLocaleString() || 0}</span>
                {match.damageDealt === match.teamMaxDamage && match.damageDealt > 0 && (
                  <span className="text-[#FF4E00] flex animate-pulse">딜량 1등</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Items 3x2 Grid */}
        <div className="shrink-0 flex items-center gap-2">
          <div className="grid grid-cols-3 gap-1">
            {match.items.map((imgUrl: number | string, i: number) => (
              imgUrl !== 0 ? (
                <img 
                  key={i} 
                  src={`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/img/item/${imgUrl}.png`} 
                  className="w-[22px] h-[22px] rounded-[4px] bg-[#111] border border-black/40 object-cover" 
                  alt="item" 
                  onError={(e: any) => { e.currentTarget.style.display = 'none' }}
                />
              ) : (
                <div key={i} className="w-[22px] h-[22px] rounded-[4px] bg-black/30 border border-black/10"></div>
              )
            ))}
          </div>
          <ChevronRight size={16} className={`text-[#888] transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
        </div>
      </div>

      {isExpanded && Object.keys(teams).length > 0 && (() => {
        const matchParticipants = Object.values(teams).flat();
        const allMaxDamage = Math.max(1, ...matchParticipants.map((p: any) => p.totalDamageDealtToChampions || 0));

        return (
        <div className="flex flex-col bg-[#0A0A0A] w-full">
          {Object.entries(teams).map(([teamId, players]: any, teamIndex: number) => {
            const isWin = players[0].win;
            const teamKills = players.reduce((sum: number, p: any) => sum + p.kills, 0);
            const teamDeaths = players.reduce((sum: number, p: any) => sum + p.deaths, 0);
            const teamAssists = players.reduce((sum: number, p: any) => sum + p.assists, 0);

            return (
            <div key={teamId} className={`flex flex-col ${isWin ? 'bg-blue-900/10' : 'bg-red-900/10'}`}>
              <div className="flex items-center px-2 py-1.5 border-b border-black/20 bg-black/20 justify-between">
                <span className={`text-[11px] font-bold ${isWin ? 'text-blue-400' : 'text-red-400'}`}>
                  {isWin ? '승리' : '패배'} (팀 {teamId === '100' ? '블루' : teamId === '200' ? '레드' : teamId})
                </span>
                <span className="text-[10px] xl:text-[11px] text-gray-400 font-medium">
                  {teamKills} / {teamDeaths} / {teamAssists}
                </span>
              </div>
              
              {teamIndex === 0 && (
                <div className="grid grid-cols-[28px_28px_minmax(40px,1fr)_46px_50px_72px] xl:grid-cols-[36px_28px_minmax(100px,1fr)_100px_120px_140px] items-center gap-1 xl:gap-2 pl-3 pr-1 xl:px-4 py-1 border-b border-white/5 text-[9px] font-bold text-gray-500 text-center">
                  <div className="flex justify-center">챔피언</div>
                  <div>스펠/룬</div>
                  <div className="text-left pl-1">소환사</div>
                  <div>KDA</div>
                  <div className="text-left">피해량/CS/골드</div>
                  <div className="text-left pl-1">아이템</div>
                </div>
              )}

              <div className="flex flex-col">
                {players.map((p: any, i: number) => {
                  const spell1 = SPELL_MAP[p.summoner1Id] || 'SummonerFlash';
                  const spell2 = SPELL_MAP[p.summoner2Id] || 'SummonerFlash';
                  const primaryRune = p.perks?.styles?.[0]?.selections?.[0]?.perk;
                  const subStyle = p.perks?.styles?.[1]?.style;
                  const primaryRuneName = (window as any).__PERKS_NAME_MAP?.[primaryRune] || '주 룬';
                  const subStyleName = (window as any).__STYLES_NAME_MAP?.[subStyle] || '보조 룬';
                  const isVIP = (p.puuid && playerPuuid && p.puuid === playerPuuid) || (p.riotIdGameName && playerGameName && p.riotIdGameName.toLowerCase().replace(/\s/g, '') === playerGameName.toLowerCase().replace(/\s/g, ''));
                  const isMvp = p.puuid && p.puuid === mvpPuuid;
                  const isAce = p.puuid && p.puuid === acePuuid;

                  const loadedTier = tiers[p.summonerId];
                  let tierStr = isVIP && playerTier && playerTier !== 'UNRANKED' ? playerTier : (loadedTier?.tier ? loadedTier.tier : p.highestAchievedSeasonTier);
                  const tier = tierStr && tierStr !== 'UNRANKED' ? tierStr.toUpperCase() : '';
                  const rankStr = isVIP && playerRank ? playerRank : (loadedTier?.rank ? loadedTier.rank : 'I');
                  const rankNum = rankStr === 'I' ? '1' : rankStr === 'II' ? '2' : rankStr === 'III' ? '3' : rankStr === 'IV' ? '4' : '1';
                  
                  let badgeClass = 'bg-gray-800 text-gray-300 border-gray-600/50';
                  if (['CHALLENGER', 'GRANDMASTER'].includes(tier)) {
                    badgeClass = 'bg-red-900/80 text-red-100 border-red-500/50';
                  } else if (['MASTER', 'DIAMOND'].includes(tier)) {
                    badgeClass = 'bg-blue-900/80 text-blue-100 border-blue-500/50';
                  } else if (['EMERALD', 'PLATINUM'].includes(tier)) {
                    badgeClass = 'bg-teal-900/80 text-teal-100 border-teal-500/50';
                  } else if (tier && tier !== 'UNRANKED') {
                    badgeClass = 'bg-gray-700/80 text-gray-200 border-gray-500/50';
                  }

                  const kda = p.deaths === 0 ? 99 : ((p.kills + p.assists) / p.deaths);
                  let kdaColor = 'text-gray-500';
                  if (kda >= 5.0) kdaColor = 'text-orange-400';
                  else if (kda >= 4.0) kdaColor = 'text-blue-400';
                  else if (kda >= 3.0) kdaColor = 'text-green-400';

                  const dmgPercentage = Math.max(1, Math.min(100, ((p.totalDamageDealtToChampions || 0) / allMaxDamage) * 100));
                  const killParticipation = teamKills > 0 ? Math.round(((p.kills + p.assists) / teamKills) * 100) : 0;

                  return (
                    <div key={i} className={`box-border grid grid-cols-[28px_28px_minmax(40px,1fr)_46px_50px_72px] xl:grid-cols-[36px_28px_minmax(100px,1fr)_100px_120px_140px] items-center gap-1 xl:gap-2 pl-3 pr-1 xl:px-4 py-1 border-b border-white/5 last:border-0 ${isVIP ? 'border-l-[3px] border-indigo-500 bg-gradient-to-r from-indigo-900/40 to-transparent' : 'border-l-[3px] border-transparent hover:bg-white/5 disabled'} cursor-pointer`} onClick={() => { if(!isVIP) onSearch(`${p.riotIdGameName}#${p.riotIdTagline || 'KR1'}`) }}>
                      
                      {/* 1. 챔피언 */}
                      <div className="relative shrink-0 flex justify-center w-[26px] h-[26px] xl:w-[32px] xl:h-[32px]">
                        {isMvp && <div className="absolute -top-2 -left-1 z-10 bg-yellow-500 text-white text-[9px] font-bold px-1 rounded shadow-sm">MVP</div>}
                        {!isMvp && isAce && <div className="absolute -top-2 -left-1 z-10 bg-gray-500 text-white text-[9px] font-bold px-1 rounded shadow-sm">ACE</div>}
                        <img src={`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/${p.championId}.png`} className="w-full h-full rounded-full bg-black shadow-sm object-cover" alt="champ" onError={(e: any) => { e.currentTarget.src = DEFAULT_CHAMP_SVG; }} />
                        <div className="absolute -bottom-0 -right-0 bg-gray-900 text-white min-w-[12px] h-[12px] flex items-center justify-center rounded-full text-[9px] leading-none px-[2px] border border-gray-700 shadow-sm">{p.champLevel || 0}</div>
                      </div>

                      {/* 2. 스펠 & 룬 */}
                      <div className="flex shrink-0">
                        <div className="flex flex-col gap-[1px]">
                          <img src={`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/img/spell/${spell1}.png`} className="w-[12px] h-[12px] rounded-[2px] bg-black object-cover" alt="spell1" title={spell1} onError={(e: any) => { e.currentTarget.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; }} />
                          <img src={`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/img/spell/${spell2}.png`} className="w-[12px] h-[12px] rounded-[2px] bg-black object-cover" alt="spell2" title={spell2} onError={(e: any) => { e.currentTarget.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; }} />
                        </div>
                        <div className="flex flex-col gap-[1px] ml-[2px]">
                          {perksLoaded && (window as any).__PERKS_MAP?.[primaryRune] ? <img src={(window as any).__PERKS_MAP?.[primaryRune]} className="w-[12px] h-[12px] rounded-full bg-black p-[1px] object-cover" alt="rune1" title={primaryRuneName} /> : <div className="w-[12px] h-[12px] rounded-full bg-gray-800"></div>}
                          {perksLoaded && (window as any).__STYLES_MAP?.[subStyle] ? <img src={(window as any).__STYLES_MAP?.[subStyle]} className="w-[12px] h-[12px] rounded-full bg-black p-[2px] object-cover" alt="rune2" title={subStyleName} /> : <div className="w-[12px] h-[12px] rounded-full bg-gray-800"></div>}
                        </div>
                      </div>

                      {/* 3. 닉네임 */}
                      <div className="flex items-center pl-1 overflow-hidden min-w-0">
                        {tier && tier !== 'UNRANKED' ? (
                          <span className={`flex-shrink-0 text-[10px] px-1 py-[2px] rounded mr-1 uppercase font-bold leading-none border flex items-center justify-center ${badgeClass}`}>
                            {tier.charAt(0)}{['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(tier) ? '' : rankNum}
                          </span>
                        ) : (
                          <span className="flex-shrink-0 text-[10px] bg-gray-800 text-gray-500 border border-gray-600/50 px-1 py-[2px] rounded mr-1 font-bold leading-none flex items-center justify-center">
                            U
                          </span>
                        )}
                        <span className={`truncate text-[11px] xl:text-[12px] ${isVIP ? 'text-white font-bold' : 'text-gray-300'}`}>
                          {p.riotIdGameName || '알 수 없는 소환사'}
                        </span>
                      </div>

                      {/* 4. KDA & 평점 */}
                      <div className="flex flex-col items-center justify-center shrink-0 w-full gap-[2px]">
                        <div className="text-[9px] xl:text-[11px] tracking-tight whitespace-nowrap leading-none flex items-center justify-center">
                          <span className="text-white font-bold">{p.kills}</span><span className="text-gray-600 px-1">/</span><span className="text-red-400 font-bold">{p.deaths}</span><span className="text-gray-600 px-1">/</span><span className="text-white font-bold">{p.assists}</span>
                        </div>
                        <div className={`text-[9px] xl:text-[10px] font-bold mt-[1px] leading-none ${kdaColor}`}>
                          {p.deaths === 0 ? 'Perfect' : ((p.kills + p.assists) / p.deaths).toFixed(2)} 평점
                        </div>
                        <div className="text-red-400 text-[10px] font-medium leading-none whitespace-nowrap">
                          (관여 {killParticipation}%)
                        </div>
                      </div>

                      {/* 5. 딜량 & CS */}
                      <div className="flex flex-col items-start justify-center gap-[1px] w-full shrink-0">
                        <div className="flex flex-col w-full text-left">
                          <div className="text-[9px] xl:text-[10px] text-gray-300 font-bold tracking-tight leading-none text-left mb-[2px]">
                            {p.totalDamageDealtToChampions?.toLocaleString() || 0}
                          </div>
                          <div className="w-full h-[4px] bg-gray-800 rounded-sm overflow-hidden flex">
                            <div className={`h-full ${p.win ? 'bg-blue-500' : 'bg-red-500'}`} style={{ width: `${dmgPercentage}%` }}></div>
                          </div>
                        </div>
                        <div className="text-[8px] xl:text-[9px] text-gray-500 leading-none flex items-center justify-start gap-1.5 w-full mt-[1px]">
                          <span className="flex items-center gap-[2px]">
                            <svg className="w-2.5 h-2.5 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" x2="19" y1="19" y2="13"/><line x1="16" x2="20" y1="16" y2="20"/><line x1="19" x2="21" y1="21" y2="19"/><polyline points="14.5 14.5 19 10 21 10 21 12 17.5 16.5"/></svg>
                            {((p.totalMinionsKilled || 0) + (p.neutralMinionsKilled || 0))}
                          </span>
                          <span className="flex items-center gap-[2px] text-yellow-500 font-medium tracking-tight">
                            <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 256 256"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm32-88a32,32,0,1,1-32-32A32,32,0,0,1,160,128Z"></path></svg>
                            {(p.goldEarned ? (p.goldEarned / 1000).toFixed(1) + 'k' : '0')}
                          </span>
                        </div>
                      </div>

                      {/* 6. 아이템 */}
                      <div className="flex items-center gap-1 shrink-0 w-max pl-1">
                        <div className="grid grid-cols-3 gap-[1px]">
                          {p.items.slice(0, 6).map((item: number, j: number) => 
                            item !== 0 ? <img key={j} src={`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/img/item/${item}.png`} className="w-[16px] h-[16px] xl:w-[18px] xl:h-[18px] rounded-[3px] border border-gray-700/50 shadow-sm object-cover" alt="item" onError={(e: any) => { e.currentTarget.style.display = 'none'; }} />
                                 : <div key={j} className="w-[16px] h-[16px] xl:w-[18px] xl:h-[18px] rounded-[3px] bg-black/40 border border-gray-700/30 shadow-inner"></div>
                          )}
                        </div>
                        <div className="flex items-center shrink-0">
                          {p.items[6] !== 0 ? (
                            <img src={`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/img/item/${p.items[6]}.png`} className="w-[16px] h-[16px] xl:w-[18px] xl:h-[18px] rounded-full border border-gray-700/50 shadow-sm object-cover" alt="trinket" onError={(e: any) => { e.currentTarget.style.display = 'none'; }} />
                          ) : (
                            <div className="w-[16px] h-[16px] xl:w-[18px] xl:h-[18px] rounded-full bg-black/40 border border-gray-700/30 shadow-inner"></div>
                          )}
                        </div>
                      </div>

                    </div>
                  )
                })}
              </div>
            </div>
          )})}
        </div>
      )})()}
    </div>
  );
}
