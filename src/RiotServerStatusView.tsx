import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, AlertTriangle, CheckCircle, Info, ExternalLink, ChevronRight, AlertCircle } from 'lucide-react';

// AdMob Native Ad Mockup Component
const NativeAdMockup = () => (
  <div className="w-full bg-[#1A1A1A] border border-[#333] rounded-[12px] p-[16px] my-[16px] flex flex-col cursor-pointer active:scale-[0.98] transition-transform">
    <div className="flex items-center gap-[6px] mb-[12px]">
      <span className="bg-[#FFE812] text-black text-[10px] font-[800] px-[4px] py-[2px] rounded-[4px]">광고</span>
      <span className="text-[12px] text-[#888]">AdMob Native Ads</span>
    </div>
    <div className="flex gap-[12px]">
      <div className="w-[60px] h-[60px] rounded-[8px] bg-[#333] flex-shrink-0 flex items-center justify-center overflow-hidden">
        <img src="https://images.unsplash.com/photo-1542751371-adc38448a05e?w=120&h=120&fit=crop" alt="Ad Icon" className="w-full h-full object-cover opacity-80" />
      </div>
      <div className="flex flex-col justify-center flex-1">
        <h4 className="text-[14px] font-[800] text-white line-clamp-1">최고의 게이밍 기어 스토어</h4>
        <p className="text-[12px] text-[#888] line-clamp-2 mt-[4px]">
          승률을 높여줄 완벽한 장비 셋팅. 지금 바로 구매하고 50% 할인 혜택을 받으세요.
        </p>
      </div>
    </div>
    <div className="mt-[12px] w-full bg-[#2A2A2A] text-center text-[13px] font-[700] text-white py-[8px] rounded-[8px]">
      알아보기
    </div>
  </div>
);

export default function RiotServerStatusView({ onBack }: { onBack: () => void }) {
  const [loading, setLoading] = useState(true);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [maintenances, setMaintenances] = useState<any[]>([]);
  const [patchVersion, setPatchVersion] = useState('');

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        // Fetch server status from our backend
        const API_BASE = (import.meta as any).env.VITE_API_BASE_URL || '';
        const res = await fetch(`${API_BASE}/api/riot/home-dashboard`);
        if (res.ok) {
          const contentType = res.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const data = await res.json();
            if (data && !data.error) {
              setIncidents(data.incidents || []);
              setMaintenances(data.maintenances || []);
            }
          }
        }

        // Fetch latest patch version from Data Dragon
        const ddragonRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
        if (ddragonRes.ok) {
          const contentType = ddragonRes.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const versions = await ddragonRes.json();
            if (versions && versions.length > 0) {
              setPatchVersion(versions[0]);
            }
          }
        }
      } catch (e) {
        console.error('Failed to fetch Riot statuses', e);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const overallStatus = useMemo(() => {
    const allItems = [...incidents, ...maintenances];
    
    // Filter out resolved items (if there's a maintenance_status or similar flag, we can check. Otherwise check if array is empty)
    // Note: Riot's API might not explicitly say 'resolved' inside the object unless it's in maintenance_status.
    // If all updates are empty or something, but usually if they are returned they are active.
    if (allItems.length === 0) return 'green';

    let hasRed = false;
    let hasYellow = false;
    let activeItemsCount = 0;

    for (const item of allItems) {
      // Sometimes resolved issues are still sent but marked as archived or have a specific status
      if (item.maintenance_status === 'scheduled') {
        hasYellow = true; // Scheduled maintenance is a yellow alert usually until it starts
        activeItemsCount++;
        continue;
      }

      activeItemsCount++;
      const severity = item.incident_severity; // info, warning, critical
      const title = item.titles?.find((t: any) => t.locale === 'ko_KR')?.content || '';
      
      const isCritical = severity === 'critical' || title.includes('비활성화') || title.includes('불가') || title.includes('다운');
      const isWarning = severity === 'warning' || severity === 'info' || title.includes('업데이트') || title.includes('지연') || title.includes('점검');

      if (isCritical) {
        hasRed = true;
      } else if (isWarning) {
        hasYellow = true;
      } else {
        // Fallback to yellow if there's an active incident without clear red flag
        hasYellow = true;
      }
    }

    if (activeItemsCount === 0) return 'green';
    if (hasRed) return 'red';
    if (hasYellow) return 'yellow';
    return 'green';
  }, [incidents, maintenances]);

  const renderContent = (item: any, type: string) => {
    const title = item.titles?.find((t: any) => t.locale === 'ko_KR')?.content || '내용 확인 불가';
    const updates = item.updates || [];
    
    // Determine individual item severity
    const severity = item.incident_severity;
    const isCritical = severity === 'critical' || title.includes('비활성화') || title.includes('불가') || title.includes('다운');
    
    const iconColor = isCritical ? 'text-[#ff4c4c]' : 'text-[#F59E0B]';
    const labelColor = isCritical ? 'text-[#ff4c4c]' : 'text-[#F59E0B]';
    const labelText = type === 'incident' ? '서버 오류' : '서버 점검';
    
    return (
      <div className="bg-[#1A1A1A] border border-[#222] rounded-[12px] p-[16px] mb-[12px]">
        <div className="flex items-center gap-[8px] mb-[10px]">
          {isCritical ? <AlertTriangle size={18} className={iconColor} /> : <AlertCircle size={18} className={iconColor} />}
          <span className={`text-[14px] font-[800] ${labelColor}`}>
            {labelText}
          </span>
          {severity && <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ml-2 ${isCritical ? 'bg-[#ff4c4c]/10 text-[#ff4c4c]' : 'bg-[#F59E0B]/10 text-[#F59E0B]'}`}>{severity.toUpperCase()}</span>}
          <span className="text-[12px] text-[#666] ml-auto">
             {new Date(item.created_at).toLocaleDateString()}
          </span>
        </div>
        <h4 className="text-[15px] font-[700] text-white mb-[8px]">{title}</h4>
        
        {updates.length > 0 && (
          <div className="mt-[12px] pt-[12px] border-t border-[#333]">
            {updates.map((update: any, i: number) => {
              const uText = update.translations?.find((t: any) => t.locale === 'ko_KR')?.content || '';
              if (!uText) return null;
              return (
                <div key={i} className="text-[13px] text-[#999] leading-relaxed relative pl-[10px] before:content-[''] before:absolute before:left-0 before:top-[6px] before:w-[4px] before:h-[4px] before:bg-[#555] before:rounded-full">
                  {uText}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-[#050505] text-white animate-in slide-in-from-right-4 duration-300 overflow-y-auto">
      <div className="flex items-center gap-3 p-[20px] bg-[#121212]/90 backdrop-blur sticky top-0 z-20 shrink-0 border-b border-[#222]">
        <button onClick={onBack} className="p-1 -ml-1 text-[#666] active:text-white transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h2 className="text-[18px] font-bold text-white tracking-tight">라이엇 서버 상태</h2>
      </div>

      <div className="p-[20px]">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-[60px]">
             <div className="w-8 h-8 border-4 border-[#333] border-t-[#fff] rounded-full animate-spin mb-[16px]"></div>
             <p className="text-[14px] text-[#888]">서버 상태를 확인 중입니다...</p>
          </div>
        ) : (
          <>
            {/* Server Status Summary Component */}
            <div className="mb-[24px]">
              {overallStatus === 'red' && (
                <div className="bg-[#3E1F21] border border-[#ff4c4c] rounded-[12px] p-[20px] flex items-center gap-[16px]">
                  <div className="w-[12px] h-[12px] rounded-full bg-[#ff4c4c] animate-pulse flex-shrink-0 shadow-[0_0_8px_rgba(255,76,76,0.8)]"></div>
                  <div className="flex flex-col">
                    <span className="text-[16px] font-[800] text-[#ff4c4c] mb-[2px]">서버 점검/오류 진행 중</span>
                    <span className="text-[13px] text-[#FFB3B3]">치명적인 서비스 오류나 랭크 비활성화가 있습니다.</span>
                  </div>
                </div>
              )}
              {overallStatus === 'yellow' && (
                <div className="bg-[#3A2A18] border border-[#F59E0B] rounded-[12px] p-[20px] flex items-center gap-[16px]">
                  <div className="w-[12px] h-[12px] rounded-full bg-[#F59E0B] animate-pulse flex-shrink-0 shadow-[0_0_8px_rgba(245,158,11,0.8)]"></div>
                  <div className="flex flex-col">
                    <span className="text-[16px] font-[800] text-[#F59E0B] mb-[2px]">업데이트/공지 확인 요망</span>
                    <span className="text-[13px] text-[#FCD34D]">단순 클라이언트 업데이트 및 지연 현상이 있습니다.</span>
                  </div>
                </div>
              )}
              {overallStatus === 'green' && (
                <div className="bg-[#103020] border border-[#10B981] rounded-[12px] p-[20px] flex items-center gap-[16px]">
                  <CheckCircle className="text-[#10B981] flex-shrink-0" size={20} />
                  <div className="flex flex-col">
                    <span className="text-[16px] font-[800] text-[#10B981] mb-[2px]">모든 서비스 정상 작동 중</span>
                    <span className="text-[13px] text-[#88DAB9]">현재 라이엇 서버에 확인된 이슈가 없습니다.</span>
                  </div>
                </div>
              )}
            </div>

            {/* Patch Info Area */}
            {patchVersion && (
              <div 
                className="bg-[#1A1A1A] border border-[#282828] rounded-[12px] p-[16px] mb-[20px] flex items-center justify-between cursor-pointer active:scale-[0.98] transition-transform"
                onClick={() => window.open('https://www.leagueoflegends.com/ko-kr/news/tags/patch-notes', '_system')}
              >
                <div className="flex flex-col">
                  <span className="text-[12px] text-[#888] mb-[2px]">현재 적용된 본섭 패치 버전</span>
                  <div className="flex items-center gap-[6px]">
                    <span className="text-[18px] font-[800] text-white">{patchVersion}</span>
                  </div>
                </div>
                <div className="flex items-center text-[12px] font-[600] text-[#00A3FF]">
                  패치노트 보기 <ChevronRight size={16} />
                </div>
              </div>
            )}

            {/* Native Ad Mockup */}
            <NativeAdMockup />

            <h3 className="text-[16px] font-[800] text-white mt-[24px] mb-[12px]">상세 장애/점검 정보</h3>
            
            {incidents.length === 0 && maintenances.length === 0 ? (
              <div className="text-center py-[40px] text-[#666] text-[14px]">
                등록된 상세 공지사항이 없습니다.
              </div>
            ) : (
              <div className="flex flex-col">
                {incidents.map((item, idx) => <React.Fragment key={'inc_'+idx}>{renderContent(item, 'incident')}</React.Fragment>)}
                {maintenances.map((item, idx) => <React.Fragment key={'maint_'+idx}>{renderContent(item, 'maintenance')}</React.Fragment>)}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}


