import React, { useState, useEffect } from 'react';
import { ArrowLeft, BrainCircuit, Activity, AlertTriangle, TrendingUp, Share2 } from 'lucide-react';
import { GoogleGenAI } from '@google/genai';
import ReactMarkdown from 'react-markdown';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import AdComponent from './AdComponent';
import { usePatch } from './PatchContext';

const CHAMPION_MAP: Record<number, string> = {
  23: '트린다미어',
  64: '리 신',
  51: '케이틀린',
  84: '아칼리',
  157: '야스오',
  222: '징크스'
};

export default function AIDefeatAnalysisView({ onBack }: { onBack: () => void }) {
  const { patchVersion } = usePatch();
  const [analyzing, setAnalyzing] = useState(true);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [timelineData, setTimelineData] = useState<any[]>([]);
  const [shareStatus, setShareStatus] = useState<'IDLE' | 'COPIED'>('IDLE');

  useEffect(() => {
    const fetchAnalysis = async () => {
      try {
        const matchData = localStorage.getItem('15gg_analysis_match');
        if (!matchData) {
          setAnalysisResult('분석할 매치 데이터가 없습니다.');
          setAnalyzing(false);
          return;
        }

        const stats = JSON.parse(matchData);
        
        if (!stats || stats.kills == null || stats.deaths == null || stats.assists == null) {
          setAnalysisResult('유효하지 않은 경기 데이터이므로 분석을 진행할 수 없습니다.');
          setAnalyzing(false);
          return;
        }

        if (stats.id) {
           // Fetch timeline data
           try {
              const API_BASE = (import.meta as any).env.VITE_API_BASE_URL || '';
              const res = await fetch(`${API_BASE}/api/riot/match/${stats.id}/timeline`);
              if (res.ok) {
                 const contentType = res.headers.get('content-type');
                 if (contentType && contentType.includes('application/json')) {
                    const data = await res.json();
                    setTimelineData(data.timelineData || []);
                 }
              }
           } catch(e) { }
        }
        
        let fetchedChampionName = stats.championName || '';
        
        // Dynamically resolve champion name using Data Dragon if it's barely known or missing
        if (!fetchedChampionName && stats.championId) {
          try {
            const res = await fetch(`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/data/ko_KR/champion.json`);
            if (res.ok) {
              const data = await res.json();
              const champions = Object.values(data.data) as any[];
              const champ = champions.find(c => c.key === String(stats.championId));
              if (champ) {
                fetchedChampionName = champ.name;
                
                // Cache it so handleShare function gets the exact same name
                stats.championName = fetchedChampionName;
                localStorage.setItem('15gg_analysis_match', JSON.stringify(stats));
              }
            }
          } catch (e) {
            console.error("Failed to fetch custom champion data", e);
          }
        }
        
        const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
        if (!apiKey) {
          throw new Error("시스템 환경 변수의 Gemini API Key가 유효하지 않습니다.");
        }

        const resolvedChampionName = fetchedChampionName || CHAMPION_MAP[stats.championId] || '해당 챔피언';

        const ai = new GoogleGenAI({ apiKey });
        const prompt = `
당신은 악마의 재능을 가진 롤 분석가입니다.
아래 유저의 경기 기록(KDA, 등)을 보고, 패배 원인을 매우 날카롭고 팩트 폭행하는 어조로 3줄 요약하세요.
핑계 불가능하게 분석 결과를 주세요.
유저에게 보여질 글이므로 챔피언 ID(예: ID 711) 등 기계용 숫자는 절대 출력하지 말고 챔피언 이름만 써라.
주의사항: 
1. 답변 시 타격감 있는 팩트폭행을 유지하되, '전범', '자살', '패륜' 등 실제 범죄/윤리적 위반 소지가 있는 단어는 절대 사용하지 마라. 대신 '트롤', '역캐리', '미니언', '우물행 특급열차' 등 게임 내 은어를 사용하여 조롱해라.
2. 각 요약은 반드시 두 번의 줄바꿈(\\n\\n)으로 구분하여 문단이 명확히 나뉘게 하세요.
3. 뼈를 때리는 핵심 단어나 문구는 마크다운 볼드체(**핵심**)로 강조하세요.

경기 기록:
- KDA: ${stats.kills}킬 ${stats.deaths}데스 ${stats.assists}어시
- 챔피언명: ${resolvedChampionName}
- 플레이 챔피언 관련 정보: ID ${stats.championId}
- 게임모드: ${stats.gameMode}
`;

        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: prompt,
        });
        
        if (!response || !response.text) {
          throw new Error('AI 분석 결과를 불러올 수 없습니다.');
        }
        
        setAnalysisResult(response.text);
      } catch (e: any) {
        setAnalysisResult('AI 분석을 불러오는 중 오류가 발생했습니다: ' + e.message);
      } finally {
        setAnalyzing(false);
      }
    };
    
    const timer = setTimeout(() => {
      fetchAnalysis();
    }, 500);
    
    return () => clearTimeout(timer);
  }, []);

  const handleShare = async () => {
    const matchData = localStorage.getItem('15gg_analysis_match');
    if (!matchData) return;
    const stats = JSON.parse(matchData);
    
    const summonerName = stats.summonerName || '알 수 없음';
    const championName = stats.championName || CHAMPION_MAP[stats.championId] || '해당 챔피언';
    const kdaString = `${stats.kills}/${stats.deaths}/${stats.assists}`;
    
    const cleanAnalysis = analysisResult ? analysisResult.replace(/\*\*/g, '').split('\n').filter(l => l.trim().length > 0) : [];
    const summaryText = cleanAnalysis.slice(0, 2).join('\n');
    
    const shareText = `🚨 ${summonerName}님의 ${championName} (KDA: ${kdaString}) 패배 원인 폭로\n\n"${summaryText}"\n\n👉 내 롤 실력도 AI한테 팩폭 당해보기\n앱 다운로드: https://play.google.com/store/apps/details?id=com.gg15.app`;
    
    const copyToClipboardFallback = async (text: string) => {
      try {
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(text);
        } else {
          throw new Error('Clipboard API not available');
        }
      } catch (err) {
        // Fallback for iframe or un-focused document
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
          document.execCommand('copy');
        } catch (execErr) {
          console.error('Fallback copy failed', execErr);
          throw execErr;
        } finally {
          textArea.remove();
        }
      }
    };
    
    try {
      if (navigator.share) {
        await navigator.share({
           title: '15GG 팩트폭행',
           text: shareText
        });
      } else {
        await copyToClipboardFallback(shareText);
        setShareStatus('COPIED');
        setTimeout(() => setShareStatus('IDLE'), 2000);
      }
    } catch(e) {
      // Fallback for when navigator.share rejects or fails
      try {
        await copyToClipboardFallback(shareText);
        setShareStatus('COPIED');
        setTimeout(() => setShareStatus('IDLE'), 2000);
      } catch (err) {
        console.error('Failed to copy', err);
      }
    }
  };

  const gradientOffset = () => {
    if (!timelineData || timelineData.length === 0) return 0;
    const dataMax = Math.max(...timelineData.map((i) => i.diff));
    const dataMin = Math.min(...timelineData.map((i) => i.diff));
    if (dataMax <= 0) return 0;
    if (dataMin >= 0) return 1;
    return dataMax / (dataMax - dataMin);
  };
  const off = gradientOffset();

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const diff = payload[0].value;
      const team = diff >= 0 ? '블루팀' : '레드팀';
      const color = diff >= 0 ? '#3B82F6' : '#EF4444';
      return (
        <div className="bg-[#121212]/90 backdrop-blur border border-[#333] p-2 rounded-lg shadow-lg">
          <p className="text-[#888] text-[12px] mb-1">{label}분</p>
          <p className="text-[14px] font-bold" style={{ color }}>
             {team} {Math.abs(diff).toLocaleString()}G 우위
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="flex flex-col h-full bg-[#050505] animate-in slide-in-from-right-4 duration-300 overflow-y-auto relative">
      <div className="flex items-center gap-3 p-[20px] bg-[#121212]/90 backdrop-blur sticky top-0 z-10 shrink-0 border-b border-[#222]">
        <button onClick={onBack} className="p-1 -ml-1 text-[#666] active:text-white transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h2 className="text-[18px] font-bold text-white tracking-tight">AI 심층 패배 분석</h2>
      </div>

      <div className="p-4 flex-1 pb-20">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h3 className="text-white font-bold text-[20px]">패배 요인 팩트폭행</h3>
            <p className="text-[#888] text-[13px] mt-1">15GG 악마 AI의 매운맛 분석</p>
          </div>
          <BrainCircuit className="text-[#AF2B2B]" size={36} />
        </div>

        {analyzing ? (
           <div className="flex flex-col items-center justify-center p-12 text-[#888]">
            <BrainCircuit className="animate-pulse mb-6 text-[#AF2B2B]" size={48} />
            <span className="text-[15px] font-bold text-white mb-2">분석 중...</span>
            <span className="text-[13px] text-[#AF2B2B]">Gemini가 원인을 찾는 중</span>
          </div>
        ) : (
          <div className="space-y-6">
             {/* Report Card 1 */}
             <div className="bg-[#121212] border border-[#AF2B2B]/30 rounded-[16px] overflow-hidden relative">
               <div className="absolute top-0 left-0 w-[4px] h-full bg-[#AF2B2B]"></div>
               <div className="p-5 pl-6">
                 <div className="flex items-start justify-between mb-4">
                   <div className="flex items-center gap-2">
                     <AlertTriangle size={18} className="text-[#AF2B2B]" />
                     <span className="text-white font-[900] text-[16px]">15GG 팩트폭행 분석 완료 💀</span>
                   </div>
                   <span className="bg-[#AF2B2B]/10 text-[#AF2B2B] text-[11px] font-bold px-2 py-1 rounded-[6px]">반박 불가</span>
                 </div>
                 <div className="text-[#DDD] text-[15px] leading-[1.8] markdown-content" style={{ wordBreak: 'keep-all' }}>
                    {/* Using ReactMarkdown to correctly render bold text and spacing */}
                    <ReactMarkdown
                      components={{
                        p: ({node, ...props}) => <p className="mb-4 last:mb-0 bg-[#AF2B2B]/10 rounded-lg p-4 border-l-4 border-[#AF2B2B] shadow-sm shadow-black/20" {...props} />,
                        strong: ({node, ...props}) => <strong className="text-[#FF4E00] font-[900] bg-[#FF4E00]/10 px-1 rounded" {...props} />
                      }}
                    >
                      {analysisResult ? analysisResult.replace(/\\n/g, '\\n\\n').replace(/\\n\\n\\n\\n/g, '\\n\\n') : ''}
                    </ReactMarkdown>
                 </div>
               </div>
             </div>

             {/* AdMob Banner Placeholder (Native Style) */}
             <div className="bg-[#111] rounded-lg overflow-hidden border border-[#222]">
                <div className="bg-[#181818] p-2 flex items-center justify-between border-b border-[#222]">
                  <span className="text-[10px] text-[#888] font-bold px-1">Sponsored</span>
                </div>
                <div className="w-full bg-[#0A0A0A]">
                  <AdComponent className="w-full m-0" />
                </div>
             </div>

             {/* Gold Difference Chart */}
             <div className="bg-[#121212] rounded-[16px] border border-[#222] p-5">
                <div className="flex items-center gap-2 mb-6">
                  <TrendingUp size={20} className="text-white" />
                  <span className="text-white font-bold text-[16px]">시간대별 팀 골드 격차</span>
                </div>
                
                {timelineData.length > 0 ? (
                  <div className="h-[180px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={timelineData} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="splitColor" x1="0" y1="0" x2="0" y2="1">
                            <stop offset={off} stopColor="#3B82F6" stopOpacity={0.8} />
                            <stop offset={off} stopColor="#EF4444" stopOpacity={0.8} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="minute" hide={true} />
                        <YAxis hide={true} domain={['dataMin', 'dataMax']} />
                        <Tooltip content={<CustomTooltip />} />
                        <Area 
                          type="monotone" 
                          dataKey="diff" 
                          stroke="none" 
                          fill="url(#splitColor)" 
                          isAnimationActive={true}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-[120px] flex flex-col items-center justify-center gap-2 bg-[#0A0A0A] rounded-[12px] border border-dashed border-[#333]">
                    <AlertTriangle size={24} className="text-[#444]" />
                    <span className="text-[#666] text-[13px] font-medium">타임라인 데이터를 불러올 수 없습니다.</span>
                  </div>
                )}
             </div>

             {/* Share Button */}
             <button
               onClick={handleShare}
               className={`w-full transition-colors rounded-[12px] p-[16px] flex items-center justify-center gap-2 mb-8 ${shareStatus === 'COPIED' ? 'bg-[#10B981] hover:bg-[#059669]' : 'bg-[#FEE500] hover:bg-[#E6CF00]'}`}
             >
                {shareStatus === 'COPIED' ? (
                  <span className="text-white font-[800] text-[16px]">✅ 텍스트가 복사되었습니다!</span>
                ) : (
                  <>
                    <Share2 size={18} className="text-[#3A1D1D]" />
                    <span className="text-[#3A1D1D] font-[800] text-[16px]">친구에게 팩폭 공유하기</span>
                  </>
                )}
             </button>
          </div>
        )}
      </div>
    </div>
  );
}
