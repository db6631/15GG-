import React, { useState, useEffect } from 'react';
import { ArrowLeft, Search, UserCheck, Zap, MessageCircle, Filter, X, Check, Loader2 } from 'lucide-react';
import { usePatch } from './PatchContext';
import { DEFAULT_AVATAR_SVG } from './MatchHistoryView';

const TIERS = ['아이언', '브론즈', '실버', '골드', '플래티넘', '에메랄드', '다이아몬드', '마스터', '그랜드마스터', '챌린저'];
const POSITIONS = ['탑', '정글', '미드', '원딜', '서폿', '상관없음'];

export default function DuoMatchView({ onBack, showToast, onNotify }: { onBack: () => void, showToast: (msg: string) => void, onNotify?: (type: string, text: string, username?: string) => void }) {
  const { patchVersion } = usePatch();
  const [finding, setFinding] = useState(false);
  const [results, setResults] = useState<any[]>([]); 
  
  // Bottom Sheet State
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedTiers, setSelectedTiers] = useState<string[]>([]);
  const [selectedPositions, setSelectedPositions] = useState<string[]>([]);
  
  // Champion Search State
  const [champions, setChampions] = useState<any[]>([]);
  const [championSearch, setChampionSearch] = useState('');
  const [selectedChampion, setSelectedChampion] = useState<any | null>(null);

  useEffect(() => {
    fetch(`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/data/ko_KR/champion.json`)
      .then(res => res.json())
      .then(data => setChampions(Object.values(data.data)));
  }, [patchVersion]);

  const toggleSelection = (item: string, list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>) => {
    if (list.includes(item)) setList(list.filter(i => i !== item));
    else setList([...list, item]);
  };

  const applyFilters = () => {
    setIsFilterOpen(false);
    queryDuo();
  };

  const queryDuo = async () => {
    setFinding(true);
    
    try {
      const { collection, query, where, limit, getDocs } = await import('firebase/firestore');
      const { db } = await import('./firebase');
      
      let q = query(collection(db, 'duo_pool'), limit(10));
      if (selectedTiers.length > 0) q = query(q, where('tier', 'in', selectedTiers));
      if (selectedPositions.length > 0) q = query(q, where('position', 'in', selectedPositions));
      if (selectedChampion) q = query(q, where('champion', '==', selectedChampion.id));
      
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => doc.data());
      setResults(data);
    } catch (e) {
      console.error(e);
      showToast("데이터를 불러오는 중 오류가 발생했습니다.");
    } finally {
      setFinding(false);
    }
  };

  const filteredChampions = championSearch 
    ? champions.filter(c => c.name.includes(championSearch))
    : [];

  return (
    <div className="flex flex-col h-full bg-[#0F1115] animate-in slide-in-from-right-4 duration-300 overflow-y-auto relative">
      <div className="flex items-center justify-between p-[20px] bg-[#0F1115]/80 backdrop-blur-md sticky top-0 z-20 shrink-0 border-b border-white/5">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-1 -ml-1 text-[#888] active:text-white transition-colors">
            <ArrowLeft size={24} />
          </button>
          <h2 className="text-[18px] font-bold text-white tracking-tight">프리미엄 듀오 매칭</h2>
        </div>
        <button 
          onClick={() => setIsFilterOpen(true)}
          className="w-[40px] h-[40px] rounded-full bg-[#1A1D24] border border-white/10 flex items-center justify-center text-[#00A3FF] hover:bg-[#00A3FF]/10 hover:border-[#00A3FF]/30 transition-all shadow-[0_0_15px_rgba(0,163,255,0.1)]"
        >
          <Filter size={20} />
          {(selectedTiers.length > 0 || selectedPositions.length > 0 || selectedChampion) && (
            <div className="absolute top-2 right-2 w-2 h-2 bg-[#00A3FF] rounded-full shadow-[0_0_8px_#00A3FF]"></div>
          )}
        </button>
      </div>

      <div className="p-5 flex-1 pb-20 flex flex-col">
        <div className="bg-[#1A1D24]/80 backdrop-blur-sm border border-white/10 rounded-[16px] p-6 mb-6 flex-shrink-0 relative overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
          <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-[#00A3FF] to-transparent"></div>
          <div className="flex justify-between items-start mb-5">
            <div>
              <h3 className="text-white font-bold text-[19px] mb-1">상위 1% 매칭 알고리즘</h3>
              <p className="text-[#888] text-[13px] leading-relaxed">서버에 최적화된 Firestore Indexing 기반 매칭<br/>가장 빠르고 정확한 파트너 서칭</p>
            </div>
            <div className="relative">
              <div className="absolute inset-0 bg-[#00A3FF] blur-xl opacity-20"></div>
              <Zap className="text-[#00A3FF] relative z-10" size={32} />
            </div>
          </div>

          <button 
            onClick={queryDuo}
            disabled={finding}
            className="w-full py-4 rounded-[12px] font-bold text-[16px] flex items-center justify-center gap-2 transition-all bg-gradient-to-r from-[#00A3FF] to-[#0077FF] hover:from-[#33B5FF] hover:to-[#0088FF] text-white disabled:opacity-50 shadow-[0_4px_15px_rgba(0,163,255,0.3)] mb-3"
          >
            {finding ? (
              <>
                <Loader2 className="animate-spin" size={20} />
                데이터베이스 조회 중...
              </>
            ) : (
              <>
                <Search size={20} strokeWidth={2.5} />
                지금 바로 듀오 찾기
              </>
            )}
          </button>
        </div>

        {/* Results Area */}
        <div className="flex-1">
           <h4 className="text-[#888] text-[13px] font-bold px-1 mb-4 flex gap-2 items-center">
             <div className="w-1.5 h-1.5 rounded-full bg-[#00A3FF] animate-pulse"></div>
             실시간 매칭 풀 (Limit: 10)
           </h4>
           <div className="space-y-3">
             {results.length === 0 ? (
               <div className="flex flex-col items-center justify-center p-8 bg-[#1A1D24]/60 backdrop-blur-sm border border-white/[0.05] rounded-[16px] text-center">
                 <Search className="text-[#444] mb-4" size={40} />
                 <p className="text-white font-bold text-[15px] mb-2">조건에 맞는 유저가 없습니다.</p>
                 <p className="text-[#888] text-[13px] mb-4">필터링을 완화하고 다시 검색해보세요.</p>
                 <button onClick={() => { setSelectedTiers([]); setSelectedPositions([]); setSelectedChampion(null); queryDuo(); }} className="px-5 py-2.5 bg-white/5 hover:bg-white/10 rounded-full text-white text-[13px] font-bold transition-colors">
                    조건 초기화 & 다시 찾기
                 </button>
               </div>
             ) : (
               results.map((user, i) => (
                 <div key={user.id || i} className="bg-[#1A1D24]/60 backdrop-blur-sm border border-white/[0.05] hover:border-white/10 rounded-[16px] p-4 flex items-center justify-between transition-all group">
                   <div className="flex items-center gap-4">
                     <div className="relative w-[48px] h-[48px] rounded-full">
                       <img src={`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/profile-icons/${user.iconId || 29}.jpg`} className="w-full h-full rounded-full border border-white/10 object-cover" alt="icon" onError={(e: any) => { e.currentTarget.src = DEFAULT_AVATAR_SVG; }} />
                     </div>
                     <div>
                       <div className="flex items-center gap-2 mb-1">
                         <span className="text-white font-bold text-[15px] tracking-tight">{user.summonerName || '알 수 없음'}</span>
                         {user.micOn && <span className="bg-[#00A3FF]/10 text-[#00A3FF] border border-[#00A3FF]/20 text-[10px] px-1.5 py-0.5 rounded-[4px] font-bold">Mic ON</span>}
                       </div>
                       <p className="text-[#888] text-[12px] font-medium flex gap-2">
                         <span className="text-emerald-400">{user.tier || '언랭크'}</span> <span className="text-[#444]">|</span> {user.position || '상관없음'}
                       </p>
                     </div>
                   </div>
                   <button 
                     onClick={() => window.open(user.openKaKaoLink || '#', '_blank')} 
                     className="text-[#00A3FF] bg-[#00A3FF]/10 hover:bg-[#00A3FF]/20 border border-[#00A3FF]/20 transition-all w-[36px] h-[36px] rounded-full flex items-center justify-center cursor-pointer group-hover:scale-105"
                   >
                     <MessageCircle size={18} />
                   </button>
                 </div>
               ))
             )}
           </div>
        </div>
      </div>

      {/* Filter Bottom Sheet */}
      {isFilterOpen && (
        <div className="fixed inset-0 z-50 flex items-end">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => setIsFilterOpen(false)}></div>
          <div className="bg-[#12141A] w-full rounded-t-[24px] border-t border-white/10 relative z-10 animate-in slide-in-from-bottom-full duration-300 flex flex-col max-h-[85vh]">
            <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mt-3 mb-2"></div>
            
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
              <h3 className="text-white text-[18px] font-bold">듀오 필터링</h3>
              <button onClick={() => setIsFilterOpen(false)} className="text-[#666] hover:text-white p-1">
                <X size={24} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-8">
              {/* Tier Filter */}
              <div>
                <div className="text-[14px] font-bold text-white mb-3 flex items-center justify-between">
                  티어 (다중 선택)
                  {selectedTiers.length > 0 && <span className="text-[#00A3FF] text-[12px]">{selectedTiers.length}개 선택됨</span>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {TIERS.map(tier => (
                    <button 
                      key={tier}
                      onClick={() => toggleSelection(tier, selectedTiers, setSelectedTiers)}
                      className={`px-4 py-2 rounded-full text-[13px] font-bold transition-all duration-200 border ${
                        selectedTiers.includes(tier) 
                          ? 'bg-[#00A3FF]/20 text-[#00A3FF] border-[#00A3FF] shadow-[0_0_12px_rgba(0,163,255,0.3)]' 
                          : 'bg-[#1A1D24] text-[#888] border-white/5 hover:border-white/20'
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>

              {/* Position Filter */}
              <div>
                <div className="text-[14px] font-bold text-white mb-3">포지션 (다중 선택)</div>
                <div className="flex flex-wrap gap-2">
                  {POSITIONS.map(pos => (
                    <button 
                      key={pos}
                      onClick={() => toggleSelection(pos, selectedPositions, setSelectedPositions)}
                      className={`px-4 py-2 rounded-full text-[13px] font-bold transition-all duration-200 border ${
                        selectedPositions.includes(pos) 
                          ? 'bg-[#00A3FF]/20 text-[#00A3FF] border-[#00A3FF] shadow-[0_0_12px_rgba(0,163,255,0.3)]' 
                          : 'bg-[#1A1D24] text-[#888] border-white/5 hover:border-white/20'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              {/* Champion Search Filter */}
              <div>
                <div className="text-[14px] font-bold text-white mb-3">선호 챔피언</div>
                
                {selectedChampion ? (
                  <div className="flex items-center justify-between bg-[#00A3FF]/10 border border-[#00A3FF]/30 p-3 rounded-[12px]">
                    <div className="flex items-center gap-3">
                      <img src={`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/img/champion/${selectedChampion.image.full}`} alt={selectedChampion.name} className="w-[32px] h-[32px] rounded-[8px] border border-white/10" />
                      <span className="text-white font-bold text-[14px]">{selectedChampion.name}</span>
                    </div>
                    <button onClick={() => setSelectedChampion(null)} className="text-[#666] hover:text-white p-1">
                      <X size={18} />
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <div className="relative">
                      <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#666]" />
                      <input 
                        type="text" 
                        placeholder="챔피언 검색 (예: 야스오)" 
                        value={championSearch}
                        onChange={(e) => setChampionSearch(e.target.value)}
                        className="w-full bg-[#1A1D24] border border-white/10 rounded-[12px] py-3.5 pl-[42px] pr-4 text-[14px] text-white focus:outline-none focus:border-[#00A3FF]/50 focus:bg-[#1A1D24] transition-all"
                      />
                    </div>
                    
                    {/* Autocomplete Dropdown */}
                    {championSearch && filteredChampions.length > 0 && (
                      <div className="absolute top-full left-0 right-0 mt-2 bg-[#1A1D24] border border-white/10 rounded-[12px] max-h-[160px] overflow-y-auto shadow-xl z-20 custom-scrollbar">
                        {filteredChampions.map(champ => (
                          <button 
                            key={champ.id}
                            onClick={() => {
                              setSelectedChampion(champ);
                              setChampionSearch('');
                            }}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors border-b border-white/5 last:border-b-0 text-left"
                          >
                            <img src={`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/img/champion/${champ.image.full}`} alt={champ.name} className="w-[28px] h-[28px] rounded-[6px]" />
                            <span className="text-white text-[14px] font-medium">{champ.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 pt-2 pb-8 border-t border-white/5">
              <button 
                onClick={applyFilters}
                className="w-full py-4 rounded-[12px] font-bold text-[16px] text-white bg-[#00A3FF] hover:bg-[#008DE6] transition-all shadow-[0_4px_15px_rgba(0,163,255,0.2)]"
              >
                필터 적용하기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

