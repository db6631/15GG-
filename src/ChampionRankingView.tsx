import React, { useState, useEffect } from 'react';
import { ArrowLeft, Search, TrendingUp, TrendingDown, Star, HelpCircle, X } from 'lucide-react';
import { getTierTheme } from './tierColors';
import { usePatch } from './PatchContext';

interface Champion {
  id: string;
  name: string;
  position: string;
  tier: number;
  winRate: string;
  pickRate: string;
  banRate: string;
  trend: string;
  imageId: string;
}

export default function ChampionRankingView({ onBack, onChampionClick }: { onBack: () => void, onChampionClick: (champ: any) => void }) {
  const { patchVersion } = usePatch();
  const [activeTab, setActiveTab] = useState('탑');
  const [champions, setChampions] = useState<Champion[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInfo, setShowInfo] = useState(false);

  useEffect(() => {
    const API_BASE = (import.meta as any).env.VITE_API_BASE_URL || '';
    fetch(`${API_BASE}/api/riot/champions/ranking?position=${encodeURIComponent(activeTab)}`)
      .then(res => {
        const contentType = res.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          return res.json();
        }
        throw new Error('Not valid JSON');
      })
      .then(data => {
        setChampions(data.champions || []);
        setLoading(false);
      })
      .catch(e => {
        console.error(e);
        setLoading(false);
      });
  }, [activeTab]);

  return (
    <div className="flex flex-col h-full bg-[#050505] text-white">
      {/* Header */}
      <div className="flex items-center justify-between px-[20px] pt-[30px] pb-[15px] sticky top-0 bg-[#121212]/90 backdrop-blur z-20 border-b border-[#222]">
        <div className="flex items-center">
          <button onClick={onBack} className="p-1 -ml-1 text-[#666] active:text-white transition-colors">
            <ArrowLeft size={24} />
          </button>
          <div className="flex items-center ml-3 gap-2">
            <h1 className="text-[18px] font-[800] text-white tracking-tight">전체 챔피언 순위</h1>
            <button onClick={() => setShowInfo(true)} className="text-[#888] hover:text-white transition-colors">
              <HelpCircle size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* Info Modal */}
      {showInfo && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 animate-in fade-in"
          onClick={() => setShowInfo(false)}
        >
          <div 
            className="bg-gray-900 rounded-2xl w-11/12 max-w-md relative p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              onClick={() => setShowInfo(false)} 
              className="absolute top-4 right-4 p-1 text-[#888] hover:text-white transition-colors"
            >
              <X size={20} />
            </button>
            
            <h4 className="text-[17px] font-[800] text-white mb-4 pb-3 border-b border-gray-800 flex items-center gap-2">
              <HelpCircle size={18} className="text-[#FF4E00]" />
              순위 집계 기준
            </h4>
            
            <div className="space-y-4 text-[13.5px] text-[#bbb] leading-relaxed">
              <p>
                <strong className="text-white">▪ 기준:</strong> 에메랄드 이상 등급 랭크 게임
              </p>
              <p>
                <strong className="text-white">▪ 업데이트:</strong> 매일 오전 4시 기준 자동 갱신
              </p>
              <p>
                <strong className="text-white">▪ 대상:</strong> 최근 패치 버전의 전체 지역 데이터 기준
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Position Tabs */}
      <div className="flex border-b border-[#222] bg-[#121212] sticky top-[69px] z-10 px-2">
        {['탑', '정글', '미드', '원딜', '서폿'].map(pos => (
          <button
            key={pos}
            onClick={() => setActiveTab(pos)}
            className={`flex-1 py-3 text-[14px] font-[700] transition-colors ${
              activeTab === pos ? 'text-[#FF4E00] border-b-[3px] border-[#FF4E00]' : 'text-[#666] border-b-[3px] border-transparent'
            }`}
          >
            {pos}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-10">
        {loading ? (
          <div className="flex items-center justify-center h-[200px]">
             <div className="w-8 h-8 border-4 border-[#FF4E00] border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : (
          <div className="flex flex-col">
            {/* Table Header */}
            <div className="flex items-center px-4 py-2 border-b border-[#333] bg-[#1a1a1a] text-[11px] font-bold text-[#888] tracking-wider uppercase sticky top-0 z-30">
               <div className="w-[15%] text-center">순위</div>
               <div className="flex-1">챔피언</div>
               <div className="w-[18%] text-center">승률</div>
               <div className="w-[18%] text-center">픽률</div>
               <div className="w-[18%] text-center">밴률</div>
            </div>
            
            {/* Table Rows */}
            {champions.map((champ, idx) => (
              <div 
                key={champ.id} 
                onClick={() => onChampionClick(champ)}
                className="flex items-center px-4 py-3 border-b border-gray-800 bg-[#121212] cursor-pointer hover:bg-[#1a1a1a] transition-colors relative z-0"
              >
                {/* Ranking & Trend */}
                <div className="w-[15%] flex items-center justify-center gap-1.5">
                  <span className="text-[16px] font-[900] text-white italic w-[20px] text-center">{idx + 1}</span>
                  <span className={`text-[10px] font-bold w-[24px] text-center ${
                    champ.trend === '-' ? 'text-[#666]' : 
                    champ.trend.includes('▲') ? 'text-[#10B981]' : 'text-[#EF4444]'
                  }`}>
                    {champ.trend}
                  </span>
                </div>
                
                {/* Champion Info */}
                <div className="flex-1 flex items-center pr-2">
                  <div className="w-[36px] h-[36px] rounded-full overflow-hidden border border-gray-800 shrink-0 mr-3">
                    <img src={`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/img/champion/${champ.imageId}.png`} alt={champ.name} className="w-full h-full object-cover scale-110" />
                  </div>
                  <div className="flex flex-col">
                     <span className="text-[14px] font-[800] text-white leading-tight mb-1 truncate max-w-[80px] sm:max-w-none">{champ.name}</span>
                     <span className={`text-[10px] px-[5px] py-[2px] rounded-[4px] font-[800] inline-block self-start shadow-sm ${getTierTheme(champ.tier).badgeClass}`}>
                      {champ.tier} Tier
                    </span>
                  </div>
                </div>
                
                {/* Stats */}
                <div className="w-[18%] flex flex-col items-center justify-center">
                   <span className="text-xs text-gray-500 mb-0.5">승률</span>
                   <span className="text-[13px] font-bold text-white">{champ.winRate}</span>
                </div>
                <div className="w-[18%] flex flex-col items-center justify-center">
                   <span className="text-xs text-gray-500 mb-0.5">픽률</span>
                   <span className="text-[13px] font-bold text-gray-300">{champ.pickRate}</span>
                </div>
                <div className="w-[18%] flex flex-col items-center justify-center">
                   <span className="text-xs text-gray-500 mb-0.5">밴률</span>
                   <span className="text-[13px] font-bold text-gray-400">{champ.banRate}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
