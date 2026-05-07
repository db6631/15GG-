import React, { useState, useEffect } from 'react';
import { Search, Users, Gift, Bell, Copy, Edit2, Play, ChevronRight, User, Star, ArrowLeft, Loader2, X, Lock, Bot, Crown, ShieldCheck, Zap, Monitor, ShoppingBag, Coffee, HelpCircle, Settings, MessageSquare, MoreVertical } from 'lucide-react';
import CoupangStoreView from './CoupangStoreView';
import SettingsView from './SettingsView';
import DuoMatchView from './DuoMatchView';
import AIDefeatAnalysisView from './AIDefeatAnalysisView';
import PostDetailView from './PostDetailView';
import RiotServerStatusView from './RiotServerStatusView';

import ChampionRankingView from './ChampionRankingView';
import ChampionDetailView from './ChampionDetailView';

import MatchHistoryView from './MatchHistoryView';
import EmptyState from './components/EmptyState';
import AdComponent from './AdComponent';
import { CHAMPION_METADATA } from './metaConfig';
import { getTierTheme } from './tierColors';
import { DEFAULT_AVATAR_SVG, DEFAULT_CHAMP_SVG } from './MatchHistoryView';
import { usePatch } from './PatchContext';

import { Preferences } from '@capacitor/preferences';
import { App as CapacitorApp } from '@capacitor/app';

type Tab = 'home' | 'community' | 'mypage';
type View = 'main' | 'notifications' | string;

import ProSubscriptionModal from './components/ProSubscriptionModal';

// --- Shared State & Types ---
interface PlayerData {
  gameName: string;
  tagLine: string;
  level: number;
  iconId: number;
  tier: string;
  rank: string;
  lp: number;
  winRate: number;
  recentMatches: number;
  recentWins: number;
  recentLosses: number;
  kda: string;
  topChampions: number[];
}

// Fake data removed

import { flushViewCounts } from './firebaseOptimized';

export default function App() {
  const { patchVersion } = usePatch();
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [currentView, setCurrentView] = useState<View>('main');
  const [selectedPostId, setSelectedPostId] = useState<number | null>(null);
  const [posts, setPosts] = useState<any[]>([]);
  
  const [showProModal, setShowProModal] = useState(false);
  const [isProUser, setIsProUser] = useState(false);
  
  // Register Viewport/Visibility change for flushing view counts
  useEffect(() => {
    // 🔥 Fetch actual posts strictly using the optimized method
    import('./firebaseOptimized').then(({ fetchOptimizedPosts }) => {
      fetchOptimizedPosts(null, 10).then(res => {
         if (res && res.posts) {
           setPosts(res.posts);
         }
      }).catch(err => console.error(err));
    });

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushViewCounts();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      flushViewCounts();
    };
  }, []);
  
  const [notifications, setNotifications] = useState<any[]>([]);
  
  const unreadCount = notifications.filter(n => !n.read).length;

  const handleAddNotification = (type: string, text: string, userStr?: string, postId?: number) => {
    setNotifications(prev => [
      { id: Date.now(), type, text, time: '방금 전', read: false, user: userStr, postId },
      ...prev
    ]);
  };

  
  // Kakao Login State
  const [user, setUser] = useState<{ id: string; nickname: string; profile_image: string; riotId?: string } | null>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('15gg_user');
      return saved ? JSON.parse(saved) : null;
    }
    return null;
  });
  
  // App-wide state simulation
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2500);
  };

  useEffect(() => {
    let backPressCount = 0;
    let exitTimeout: any = null;

    const backListener = CapacitorApp.addListener('backButton', () => {
      const isMainTab = currentView === 'main';
      
      if (!isMainTab) {
        // Sub-page
        setCurrentView('main');
      } else {
        // Main-page
        if (backPressCount === 0) {
          backPressCount++;
          showToast("뒤로 버튼을 한 번 더 누르면 종료됩니다.");
          exitTimeout = setTimeout(() => {
            backPressCount = 0;
          }, 2000);
        } else {
          CapacitorApp.exitApp();
        }
      }
    });

    return () => {
      backListener.then(l => l.remove());
      if (exitTimeout) clearTimeout(exitTimeout);
    };
  }, [currentView]);

  const handleTestLogin = () => {
    const testUser = { id: 'test_123', nickname: '테스트 유저', profile_image: '' };
    localStorage.setItem('15gg_user', JSON.stringify(testUser));
    setUser(testUser);
    showToast('테스트 유저로 로그인되었습니다. 커뮤니티 글쓰기를 위해 라이엇 연동이 필요합니다.');
  };

  const handleRiotLink = async (riotId: string) => {
    if (!user) return;
    try {
      showToast('라이엇 계정 인증 중...');
      const API_BASE = (import.meta as any).env.VITE_API_BASE_URL || '';
      const res = await fetch(`${API_BASE}/api/riot/verify-tier`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ riotId })
      });
      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error(`인증에 실패했습니다. (HTTP ${res.status})`);
      }
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || '인증 실패');
      }
      const data = await res.json();
      const updatedUser = { ...user, riotId: data.gameName, tier: data.verifiedTier };
      localStorage.setItem('15gg_user', JSON.stringify(updatedUser));
      setUser(updatedUser);
      showToast(`인증 완료! ${data.verifiedTier} 티어가 반영되었습니다.`);
    } catch (e: any) {
      showToast(e.message || '인증 실패하였습니다.');
    }
  };

  const handleKakaoLogin = () => {
    try {
      showToast('카카오 로그인으로 이동합니다...');
      // REST API 방식: 서버를 통한 직접 리다이렉트
      window.location.href = '/api/auth/kakao/redirect';
    } catch (error: any) {
      console.error('OAuth error:', error);
      showToast('로그인 이동 중 오류가 발생했습니다.');
    }
  };

  const renderMainContent = () => {
    switch (activeTab) {
      case 'home':
        return <HomeTab posts={posts} setActiveTab={setActiveTab} setSelectedPostId={setSelectedPostId} showToast={showToast} setCurrentView={setCurrentView} setSelectedChampion={setSelectedChampion} />;
      case 'community':
        return <CommunityTab posts={posts} setPosts={setPosts} showToast={showToast} setCurrentView={setCurrentView} setSelectedPostId={setSelectedPostId} user={user} onLogin={handleKakaoLogin} onTestLogin={handleTestLogin} onLinkRiot={handleRiotLink} />;
      case 'mypage':
        return <MyPageTab showToast={showToast} user={user} setCurrentView={setCurrentView} onLogin={handleKakaoLogin} onTestLogin={handleTestLogin} onLinkRiot={handleRiotLink} isProUser={isProUser} onOpenProModal={() => setShowProModal(true)} />;
      default:
        return null;
    }
  };

  const [selectedChampion, setSelectedChampion] = useState<any>(null);

  const handleNavigate = (view: string, postId?: number) => {
    if (postId) {
      setSelectedPostId(postId);
      setActiveTab('community');
    }
    setCurrentView(view);
  };

  const renderCurrentView = () => {
    if (currentView === 'notifications') return user ? <NotificationView notifications={notifications} setNotifications={setNotifications} onNavigate={handleNavigate} isProUser={isProUser} onOpenProModal={() => setShowProModal(true)} /> : <LoginRequired onLogin={handleKakaoLogin} onTestLogin={handleTestLogin} />;
    if (currentView === '상세화면') return <PostDetailView user={user} onLogin={handleKakaoLogin} onLinkRiot={handleRiotLink} post={posts.find(p => p.id === selectedPostId)} onToggleSave={(id) => setPosts(prev => prev.map(p => p.id === id ? {...p, saved: !p.saved} : p))} onReport={(id) => setPosts(prev => prev.map(p => p.id === id ? {...p, reports: p.reports + 1} : p))} onBack={() => setCurrentView('main')} onNotify={handleAddNotification} />;
    if (currentView === '검증된 듀오 매칭') return user ? <DuoMatchView onBack={() => setCurrentView('main')} showToast={showToast} onNotify={handleAddNotification} /> : <LoginRequired onLogin={handleKakaoLogin} onTestLogin={handleTestLogin} />;
    if (currentView === 'AI 심층 패배 분석 리포트') return user ? <AIDefeatAnalysisView onBack={() => setCurrentView('main')} /> : <LoginRequired onLogin={handleKakaoLogin} onTestLogin={handleTestLogin} />;
    if (currentView === '라이엇 서버 상태') return <RiotServerStatusView onBack={() => setCurrentView('main')} />;
    if (currentView === '티어 상승 추천 장비') return <CoupangStoreView keyword="전체 장비" title={currentView} onBack={() => setCurrentView('main')} />;
    if (currentView === '게이머 필수 간식/먹거리') return <CoupangStoreView keyword="전체 간식" title={currentView} onBack={() => setCurrentView('main')} />;
    if (currentView === 'FAQ 및 자동 신고 센터' || currentView === '공지사항 및 환경 설정') return <SettingsView title={currentView} onBack={() => setCurrentView('main')} user={user} onLogin={handleKakaoLogin} onTestLogin={handleTestLogin} />;
    if (currentView === '챔피언 상세정보') return <ChampionDetailView champion={selectedChampion} onBack={() => setCurrentView('챔피언 순위')} isProUser={isProUser} onOpenProModal={() => setShowProModal(true)} />;
    if (currentView === '챔피언 순위') return <ChampionRankingView onBack={() => setCurrentView('main')} onChampionClick={(champ) => { setSelectedChampion(champ); setCurrentView('챔피언 상세정보'); }} />;
    if (currentView !== 'main') return <PlaceholderScreen title={currentView} onBack={() => setCurrentView('main')} />;
    return renderMainContent();
  };

  return (
    <div className="flex flex-col h-screen w-full max-w-lg mx-auto bg-[#050505] text-white relative shadow-[0_30px_60px_rgba(0,0,0,0.5)] overflow-hidden">
      {/* Top Navigation */}
      <header className="flex items-center justify-between px-[20px] pt-[30px] pb-[10px] bg-[#121212]/90 backdrop-blur sticky top-0 z-10 shrink-0 border-b border-[#222]">
        {currentView === 'notifications' ? (
          <div className="flex items-center gap-3">
            <button onClick={() => setCurrentView('main')} className="p-1 -ml-1 text-[#666] active:text-white transition-colors">
              <ArrowLeft size={24} />
            </button>
            <h1 className="text-[20px] font-[800] tracking-[-0.5px]">알림</h1>
          </div>
        ) : (
          <>
            <h1 onClick={() => { setActiveTab('home'); setCurrentView('main'); setSelectedPostId(null); }} className="text-[20px] font-[800] tracking-[-0.5px] italic text-[#FFFFFF] cursor-pointer">15GG</h1>
            <button 
              onClick={() => setCurrentView('notifications')}
              className="relative p-2 rounded-full text-[#666] active:text-white transition-colors"
            >
              <Bell size={20} />
              {unreadCount > 0 && <span className="absolute top-2 right-2 flex items-center justify-center min-w-[14px] h-[14px] px-1 bg-[#FF4E00] rounded-full text-[9px] font-bold text-white border border-[#121212]">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </button>
          </>
        )}
      </header>

      {/* Main Content Area */}
      <main className={`flex-1 overflow-y-auto scrollbar-hide bg-[#050505] ${currentView === 'main' ? 'pb-[90px]' : ''}`}>
        {renderCurrentView()}
      </main>

      {/* Bottom Navigation */}
      {currentView === 'main' && (
        <nav className="absolute text-[10px] uppercase font-bold bottom-0 w-full flex items-center justify-around bg-[#0A0A0A] border-t border-[#222] h-[70px] pb-safe shrink-0 z-20">
          <NavItem 
            icon={<Search size={22} />} 
            label="전적검색" 
            isActive={activeTab === 'home'} 
            onClick={() => setActiveTab('home')} 
          />
          <NavItem 
            icon={<Users size={22} />} 
            label="커뮤니티" 
            isActive={activeTab === 'community'} 
            onClick={() => setActiveTab('community')} 
          />
          <NavItem 
            icon={<User size={22} />} 
            label="마이페이지" 
            isActive={activeTab === 'mypage'} 
            onClick={() => setActiveTab('mypage')} 
          />
        </nav>
      )}

      {/* Global Toast */}
      {toastMsg && (
        <div className="absolute top-[80px] left-1/2 -translate-x-1/2 bg-[#00A3FF] text-white px-5 py-3 rounded-full text-[13px] font-bold shadow-2xl z-50 animate-in fade-in slide-in-from-top-4 whitespace-nowrap">
          {toastMsg}
        </div>
      )}

      {showProModal && (
        <ProSubscriptionModal 
          onClose={() => setShowProModal(false)} 
          onSubscribe={() => {
            setShowProModal(false);
            setIsProUser(true);
            showToast('15GG PRO 구독이 완료되었습니다!');
          }} 
        />
      )}
    </div>
  );
}

function NavItem({ icon, label, isActive, onClick }: { icon: React.ReactNode, label: string, isActive: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={`flex flex-col items-center gap-1 w-full py-2 transition-all ${isActive ? 'text-[#FFFFFF] opacity-100 scale-105' : 'text-[#666] opacity-100 active:scale-95'}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

const getMetaData = () => ({
  '탑': [
    { name: '아트록스', id: 266, win: '53.2', imageId: 'Aatrox' },
    { name: '다리우스', id: 122, win: '52.8', imageId: 'Darius' },
    { name: '카밀', id: 164, win: '52.1', imageId: 'Camille' },
    { name: '오른', id: 516, win: '51.9', imageId: 'Ornn' },
    { name: '세트', id: 875, win: '51.6', imageId: 'Sett' },
  ],
  '정글': [
    { name: '리 신', id: 64, win: '52.5', imageId: 'LeeSin' },
    { name: '비에고', id: 234, win: '52.1', imageId: 'Viego' },
    { name: '자르반 4세', id: 59, win: '51.8', imageId: 'JarvanIV' },
    { name: '신 짜오', id: 5, win: '51.4', imageId: 'XinZhao' },
    { name: '니달리', id: 76, win: '51.2', imageId: 'Nidalee' },
  ],
  '미드': [
    { name: '아리', id: 103, win: '53.5', imageId: 'Ahri' },
    { name: '사일러스', id: 517, win: '52.9', imageId: 'Sylas' },
    { name: '제드', id: 238, win: '52.4', imageId: 'Zed' },
    { name: '야스오', id: 157, win: '51.7', imageId: 'Yasuo' },
    { name: '요네', id: 777, win: '51.3', imageId: 'Yone' },
  ],
  '원딜': [
    { name: '이즈리얼', id: 81, win: '53.1', imageId: 'Ezreal' },
    { name: '카이사', id: 145, win: '52.7', imageId: 'Kaisa' },
    { name: '징크스', id: 222, win: '52.2', imageId: 'Jinx' },
    { name: '루시안', id: 236, win: '51.8', imageId: 'Lucian' },
    { name: '진', id: 202, win: '51.5', imageId: 'Jhin' },
  ],
  '서폿': [
    { name: '노틸러스', id: 111, win: '52.6', imageId: 'Nautilus' },
    { name: '쓰레쉬', id: 412, win: '52.3', imageId: 'Thresh' },
    { name: '레오나', id: 89, win: '51.9', imageId: 'Leona' },
    { name: '룰루', id: 117, win: '51.5', imageId: 'Lulu' },
    { name: '카르마', id: 43, win: '51.2', imageId: 'Karma' },
  ]
});

export interface RecentSearchItem {
  gameName: string;
  tagLine: string;
  iconId: number;
  level: number;
}

// --- Home Tab ---
function HomeTab({ posts, setActiveTab, setSelectedPostId, showToast, setCurrentView, setSelectedChampion }: { posts: any[], setActiveTab: any, setSelectedPostId: any, showToast: (msg: string) => void, setCurrentView: (view: string) => void, setSelectedChampion: (champ: any) => void }) {
  const { patchVersion } = usePatch();
  const [searchInput, setSearchInput] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [playerData, setPlayerData] = useState<PlayerData | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [recentSearches, setRecentSearches] = useState<RecentSearchItem[]>([]);
  const [savedSummoners, setSavedSummoners] = useState<RecentSearchItem[]>([]);
  const [reportUnlocked, setReportUnlocked] = useState(false);
  const [dashboardData, setDashboardData] = useState<any>(null);
  
  // Section 1: Meta Report
  const [metaPosition, setMetaPosition] = useState<'탑' | '정글' | '미드' | '원딜' | '서폿'>('탑');
  const [metaChampions, setMetaChampions] = useState<any[]>([]);

  useEffect(() => {
    // Fetch top tier champions per position dynamically
    const API_BASE = (import.meta as any).env.VITE_API_BASE_URL || '';
    fetch(`${API_BASE}/api/riot/champions/ranking?position=${encodeURIComponent(metaPosition)}`)
      .then(res => {
        const contentType = res.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          return res.json();
        }
        return null;
      })
      .then(data => {
        if (data && data.champions) {
          setMetaChampions(data.champions.slice(0, 5));
        }
      })
      .catch(() => {});
  }, [metaPosition]);

  useEffect(() => {
    const loadPrefs = async () => {
      const { value } = await Preferences.get({ key: '15gg_recent' }).catch(() => ({ value: null }));
      const historyStr = value || localStorage.getItem('15gg_recent');
      if (historyStr) {
        try {
          const parsed = JSON.parse(historyStr);
           if (Array.isArray(parsed) && parsed.length > 0) {
             if (typeof parsed[0] === 'string') {
               // Migrate old string-based history
               const migrated: RecentSearchItem[] = parsed.map(str => {
                 const parts = str.split('#');
                 return {
                   gameName: parts[0],
                   tagLine: parts[1] || 'KR1',
                   iconId: 1,
                   level: 30
                 };
               });
               setRecentSearches(migrated);
             } else {
               setRecentSearches(parsed);
             }
           }
        } catch (e) {
          console.error("Failed to parse history", e);
        }
      }

      const { value: savedVal } = await Preferences.get({ key: '15gg_saved' }).catch(() => ({ value: null }));
      const savedStr = savedVal || localStorage.getItem('15gg_saved');
      if (savedStr) {
        try {
          const parsed = JSON.parse(savedStr);
          if (Array.isArray(parsed)) {
            setSavedSummoners(parsed);
          }
        } catch (e) {
          console.error("Failed to parse saved", e);
        }
      }
    };
    loadPrefs();

    const fetchDashboard = async () => {
      try {
        const API_BASE = (import.meta as any).env.VITE_API_BASE_URL || '';
        const res = await fetch(`${API_BASE}/api/riot/home-dashboard`);
        if (res.ok) {
          const contentType = res.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const data = await res.json();
            setDashboardData(data);
          }
        }
      } catch (e) {}
    };
    fetchDashboard();
  }, []);

  const saveToHistory = async (player: RecentSearchItem) => {
    const filtered = recentSearches.filter(n => `${n.gameName}#${n.tagLine}` !== `${player.gameName}#${player.tagLine}`);
    const newHistory = [player, ...filtered].slice(0, 5);
    setRecentSearches(newHistory);
    await Preferences.set({ key: '15gg_recent', value: JSON.stringify(newHistory) });
    localStorage.setItem('15gg_recent', JSON.stringify(newHistory)); // Fallback
  };

  const handleSearch = async (query: string, forceRefresh: boolean = false) => {
    if (!query) return;
    setIsLoading(true);
    setErrorMsg('');
    if (forceRefresh) setPlayerData(null);
    setReportUnlocked(false);
    try {
      let gName = query.trim();
      let tLine = 'KR1';
      let tryFallback = 'true';
      if (gName.includes('#')) {
        [gName, tLine] = gName.split('#');
        gName = gName.trim();
        tLine = tLine.trim() || 'KR1';
        tryFallback = 'false';
      }

      const API_BASE = (import.meta as any).env.VITE_API_BASE_URL || '';
      const res = await fetch(`${API_BASE}/api/riot/search?gameName=${encodeURIComponent(gName)}&tagLine=${encodeURIComponent(tLine)}&tryFallback=${tryFallback}&forceRefresh=${forceRefresh}&_=${Date.now()}`, {
         headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0'
         }
      });
      
      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
         throw new Error(`검색을 처리할 수 없습니다. (HTTP ${res.status})`);
      }
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || '검색에 실패했습니다.');
      }
      
      setPlayerData(data);
      setSearchInput('');
      saveToHistory({
        gameName: data.gameName,
        tagLine: data.tagLine,
        iconId: data.iconId || 1,
        level: data.level || 30
      });
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReportOpen = () => {
    setCurrentView('AI 심층 패배 분석 리포트');
  };

  return (
    <div className="p-[20px] space-y-[24px]">
      
      <div className="relative z-30">
        <div className="relative">
          <input 
            type="text" 
            placeholder="소환사명#태그 검색..." 
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
            onKeyDown={(e) => {
              if(e.key === 'Enter') handleSearch(searchInput);
            }}
            className="w-full bg-[#1A1A1A] border border-[#282828] rounded-[16px] py-[16px] pl-[48px] pr-[48px] text-[15px] font-bold text-[#FFFFFF] placeholder:font-normal placeholder:text-[#666] focus:outline-none focus:border-[#FF4E00] transition-colors"
          />
          <button 
            onClick={() => handleSearch(searchInput)}
            className="absolute left-[16px] top-1/2 -translate-y-1/2 text-[#888] p-1 active:text-[#FFFFFF]"
          >
            <Search size={20} />
          </button>
          {searchInput.length > 0 && (
            <button 
              onClick={() => setSearchInput('')}
              className="absolute right-[16px] top-1/2 -translate-y-1/2 text-[#888] p-1 hover:text-[#FFF] transition-colors"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {(() => {
          if (!isSearchFocused || playerData || isLoading) return null;

          const filteredSearches = searchInput 
            ? recentSearches.filter(n => `${n.gameName}#${n.tagLine}`.toLowerCase().includes(searchInput.toLowerCase()))
            : recentSearches;
            
          if (filteredSearches.length === 0 && savedSummoners.length === 0) {
            if (searchInput) return null; // Let the user type
            return (
              <div className="absolute top-[64px] left-0 w-full bg-[#1A1A1A] border border-[#282828] rounded-[12px] p-4 shadow-[0_8px_30px_rgba(0,0,0,0.8)] z-50">
                <EmptyState icon={<Search size={32} />} title="최근 검색 기록이 없습니다" description="소환사명#태그를 입력하여 검색해보세요." />
              </div>
            );
          }

          return (
            <div className="absolute top-[64px] left-0 w-full bg-[#1A1A1A] border border-[#282828] rounded-[12px] overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.8)] z-50 max-h-[400px] overflow-y-auto">
              {!searchInput && savedSummoners.length > 0 && (
                <>
                  <div className="px-[16px] py-[12px] text-[12px] text-[#666] font-bold uppercase tracking-wider border-b border-[#282828] flex items-center gap-1">
                    즐겨찾기 <Star size={12} className="text-[#FFC700]" fill="currentColor" />
                  </div>
                  <div className="flex flex-col border-b-[4px] border-[#151515]">
                    {savedSummoners.map((item, i) => {
                      const sName = item.gameName;
                      const sTag = '#' + item.tagLine;
                      return (
                        <div key={`saved-${i}`} className="flex justify-between items-center px-[16px] py-[14px] border-b border-[#222] last:border-b-0 hover:bg-[#222] active:bg-[#222] transition-colors cursor-pointer group" onClick={() => handleSearch(`${sName}${sTag}`)}>
                          <div className="flex items-center gap-[12px]">
                            <img src={`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/profile-icons/${item.iconId || 29}.jpg`} alt="profile" className="w-[36px] h-[36px] rounded-full bg-[#111] object-cover ring-1 ring-[#FFC700]/50" onError={(e: any) => { e.currentTarget.src = DEFAULT_AVATAR_SVG; }} />
                            <div className="flex flex-col">
                              <div className="text-[14px] font-bold leading-tight flex items-center">
                                <span className="text-[#FFFFFF]">{sName}</span>
                                <span className="text-[#888] text-[12px] ml-1 font-normal">{sTag}</span>
                              </div>
                              <span className="text-[#666] text-[11px] mt-1 font-medium">저장된 소환사</span>
                            </div>
                          </div>
                          <button 
                            onClick={async (e) => { 
                              e.stopPropagation(); 
                              const newSaved = savedSummoners.filter(n => `${n.gameName}#${n.tagLine}` !== `${item.gameName}#${item.tagLine}`);
                              setSavedSummoners(newSaved); 
                              await Preferences.set({ key: '15gg_saved', value: JSON.stringify(newSaved) }).catch(()=>{});
                              localStorage.setItem('15gg_saved', JSON.stringify(newSaved)); 
                            }}
                            className="text-[#FFC700] hover:text-[#FFAA00] p-2 transition-colors"
                          >
                            <Star size={16} fill="currentColor" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {filteredSearches.length > 0 && (
                <>
                  <div className="px-[16px] py-[12px] text-[12px] text-[#666] font-bold uppercase tracking-wider border-b border-[#282828]">
                    {searchInput ? '검색 결과 자동완성 (로컬)' : '최근 검색'}
                  </div>
                  <div className="flex flex-col">
                    {filteredSearches.map((item, i) => {
                      const sName = item.gameName;
                      const sTag = '#' + item.tagLine;
                      return (
                        <div key={i} className="flex justify-between items-center px-[16px] py-[14px] border-b border-[#222] hover:bg-[#222] active:bg-[#222] transition-colors cursor-pointer group" onClick={() => handleSearch(`${sName}${sTag}`)}>
                          <div className="flex items-center gap-[12px]">
                            <img src={`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/profile-icons/${item.iconId || 29}.jpg`} alt="profile" className="w-[36px] h-[36px] rounded-full bg-[#111] object-cover ring-1 ring-[#333]" onError={(e: any) => { e.currentTarget.src = DEFAULT_AVATAR_SVG; }} />
                            <div className="flex flex-col">
                              <div className="text-[14px] font-bold leading-tight flex items-center">
                                <span className="text-[#FFFFFF]">{sName}</span>
                                <span className="text-[#888] text-[12px] ml-1 font-normal">{sTag}</span>
                              </div>
                              <span className="text-[#666] text-[11px] mt-1 font-medium">{searchInput ? '이전에 검색한 기록' : `소환사 레벨 ${item.level}`}</span>
                            </div>
                          </div>
                          <button 
                            onClick={async (e) => { 
                              e.stopPropagation(); 
                              const newSearch = recentSearches.filter(n => `${n.gameName}#${n.tagLine}` !== `${item.gameName}#${item.tagLine}`);
                              setRecentSearches(newSearch); 
                              await Preferences.set({ key: '15gg_recent', value: JSON.stringify(newSearch) }).catch(()=>{});
                              localStorage.setItem('15gg_recent', JSON.stringify(newSearch)); 
                            }}
                            className="text-[#666] hover:text-[#FF4E00] p-2 transition-colors"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          );
        })()}
      </div>

      {isLoading && !playerData && (
        <div className="flex flex-col items-center justify-center py-12 bg-[#1A1A1A] border border-[#282828] rounded-[16px]">
          <Loader2 className="animate-spin text-[#FFFFFF] mb-4" size={32} />
          <p className="text-[#888] text-[13px] font-medium">전적 데이터를 불러오는 중...</p>
        </div>
      )}

      {errorMsg && !isLoading && (
        <div className="p-[16px] bg-[#2A0A0A] border border-[#FF3333] rounded-[12px] text-[#FF4444] text-[13px] font-medium text-center">
          {errorMsg}
        </div>
      )}

      {playerData && (
        <MatchHistoryView 
          playerData={playerData} 
          onSearch={handleSearch} 
          showToast={showToast} 
          setCurrentView={setCurrentView} 
          isLoading={isLoading} 
          isSaved={savedSummoners.some(s => `${s.gameName}#${s.tagLine}` === `${playerData.gameName}#${playerData.tagLine}`)}
          onToggleSave={() => {
            const player = {
              gameName: playerData.gameName,
              tagLine: playerData.tagLine,
              iconId: playerData.iconId || 1,
              level: playerData.level || 30
            };
            const isSaved = savedSummoners.some(s => `${s.gameName}#${s.tagLine}` === `${player.gameName}#${player.tagLine}`);
            let newSaved;
            if (isSaved) {
              newSaved = savedSummoners.filter(s => `${s.gameName}#${s.tagLine}` !== `${player.gameName}#${player.tagLine}`);
              showToast('즐겨찾기에서 제거되었습니다.');
            } else {
              newSaved = [player, ...savedSummoners];
              showToast('즐겨찾기에 추가되었습니다.');
            }
            setSavedSummoners(newSaved);
            Preferences.set({ key: '15gg_saved', value: JSON.stringify(newSaved) }).catch(() => {});
            localStorage.setItem('15gg_saved', JSON.stringify(newSaved));
          }}
        />
      )}

      {/* Dashboard Features (Only shown when not searching) */}
      {!playerData && !isLoading && dashboardData && (
        <div className="flex flex-col gap-[20px] pb-[40px] animate-in fade-in slide-in-from-bottom-4">
          
          {/* Section 1: 챔피언 메타 리포트 */}
          <div className="w-full bg-[#121212] border border-[#222] rounded-[16px] overflow-hidden shadow-lg">
            <div className="p-[16px] pb-[12px] border-b border-[#222] flex items-center justify-between">
              <h3 className="text-[16px] font-[900] tracking-tight text-white flex items-center gap-2">
                🔥 현재 1티어 꿀챔
              </h3>
              <button className="text-[12px] text-[#888] font-medium hover:text-white transition-colors" onClick={() => setCurrentView('챔피언 순위')}>
                [전체 순위 &gt;]
              </button>
            </div>
            {/* 탭 헤더 */}
            <div className="flex px-[16px] pt-[12px] gap-[16px] overflow-x-auto no-scrollbar">
              {['탑', '정글', '미드', '원딜', '서폿'].map(pos => (
                <button
                  key={pos}
                  onClick={() => setMetaPosition(pos as any)}
                  className={`pb-[8px] text-[14px] font-[700] border-b-[3px] transition-colors whitespace-nowrap ${metaPosition === pos ? 'border-[#FF4E00] text-[#FF4E00]' : 'border-transparent text-[#666]'}`}
                >
                  {pos}
                </button>
              ))}
            </div>
            {/* 챔피언 리스트 */}
            <div className="flex overflow-x-auto gap-[12px] p-[16px] no-scrollbar">
              {metaChampions.map((champ, idx) => (
                <div key={idx} onClick={() => { setSelectedChampion(champ); setCurrentView('챔피언 상세정보'); }} className="flex flex-col items-center shrink-0 w-[96px] h-[130px] bg-white/5 backdrop-blur-md border border-white/10 rounded-[12px] overflow-hidden relative group hover:bg-white/10 cursor-pointer transition-colors">
                  <div className={`absolute top-[6px] left-[6px] text-[9px] font-[800] px-[6px] py-[2px] rounded-[4px] z-10 shadow-sm border ${getTierTheme(champ.tier).badgeClass} ${getTierTheme(champ.tier).border}`}>
                    {champ.tier} Tier
                  </div>
                  <div className="w-full h-[76px] overflow-hidden shrink-0 relative bg-[#111]">
                    <img src={`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/img/champion/${champ.imageId}.png`} alt={champ.name} className="w-full h-[150%] object-cover object-top opacity-90 group-hover:scale-110 group-hover:opacity-100 transition-all duration-300" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#121212] via-transparent to-black/20"></div>
                  </div>
                  <div className="p-2 w-full flex flex-col items-center justify-center flex-1 bg-gradient-to-b from-transparent to-[#1a1a1a]/50 overflow-hidden">
                    <span className="text-[13px] font-[800] text-[#FFF] truncate w-full text-center leading-tight tracking-tight drop-shadow-md whitespace-nowrap">{champ.name}</span>
                    <div className="flex items-center justify-center gap-[4px] mt-1 w-full flex-wrap lg:flex-nowrap whitespace-nowrap">
                      <span className="text-[12px] font-[800] text-[#00A3FF] drop-shadow-[0_0_4px_rgba(0,163,255,0.4)] truncate">{String(champ.winRate || champ.win).replace('%', '')}%</span>
                      <span className="text-[#10B981] text-[10px] leading-none drop-shadow-[0_0_2px_rgba(16,185,129,0.5)] shrink-0">▲</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Ad Zone 1 */}
          <AdComponent slotId="home-ad-1" />

          {/* Section 2: 실시간 천상계 관전 */}
          {dashboardData.featuredGames?.length > 0 && (
            <div className="w-full bg-[#121212] border border-[#222] rounded-[16px] p-[16px] shadow-lg">
              <h3 className="text-[16px] font-[900] text-white mb-[16px] flex items-center gap-2">
                👁️ 실시간 천상계 관전
              </h3>
              <div className="flex flex-col gap-[12px]">
                {dashboardData.featuredGames.slice(0, 3).map((game: any, i: number) => {
                  const targetPlayer = game.participants?.[0];
                  const searchTarget = targetPlayer ? (targetPlayer.riotId || targetPlayer.summonerName || '').split('#')[0] : '';
                  const gameMinutes = Math.floor(game.gameLength / 60);
                  
                  return (
                    <div key={i} className="bg-[#1A1A1A] rounded-[12px] p-[16px] border border-[#282828] flex items-center justify-between cursor-pointer active:bg-[#222] hover:border-[#555] transition-colors group" onClick={() => { if(searchTarget) handleSearch(targetPlayer.riotId || searchTarget); else showToast('소환사 정보를 불러올 수 없습니다.'); }}>
                      <div className="flex items-center gap-[12px]">
                        <div className="relative">
                          <img src={`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/${targetPlayer?.championId}.png`} className="w-[40px] h-[40px] rounded-full border border-black z-10 bg-[#111]" alt="champ" onError={(e: any) => { e.currentTarget.src = DEFAULT_CHAMP_SVG; }} />
                          <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-[#10B981] border-2 border-[#1A1A1A] rounded-full animate-pulse"></div>
                        </div>
                        <div className="flex flex-col">
                          <div className="text-[14px] font-[800] text-[#FFF] mb-[2px] tracking-tight">{searchTarget} <span className="text-[11px] font-normal text-[#888] ml-1">외 9명</span></div>
                          <div className="text-[12px] font-[600] text-[#10B981]">게임 중 • {gameMinutes > 0 ? `${gameMinutes}분째` : '시작됨'}</div>
                        </div>
                      </div>
                      <ChevronRight size={18} className="text-[#444] group-hover:text-[#00A3FF]" />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section 3: 커뮤니티 실시간 HOT */}
          {posts && posts.length > 0 && (
            <div className="w-full bg-[#121212] border border-[#222] rounded-[16px] p-[16px] shadow-lg">
              <h3 className="text-[16px] font-[900] text-[#FF4E00] mb-[16px] flex items-center gap-2">
                🔥 지금 불타오르는 15GG
              </h3>
              <div className="flex flex-col gap-[12px]">
                {[...posts].sort((a,b) => (b.views + b.likesCount) - (a.views + a.likesCount)).slice(0, 3).map((post, i) => (
                  <div key={post.id} onClick={() => { setActiveTab('community'); setSelectedPostId(post.id); setCurrentView('상세화면'); }} className="flex flex-col gap-2 pb-[12px] border-b border-[#222] last:border-0 last:pb-0 cursor-pointer group">
                    <div className="text-[14px] font-[700] text-[#DDD] group-hover:text-[#00A3FF] transition-colors line-clamp-1">{post.title}</div>
                    <div className="flex items-center gap-[8px] text-[11px]">
                      <span className="font-bold text-[#A0A0A0]">{post.authorName}</span>
                      <span className="text-[#555]">•</span>
                      <span className="text-[#888]">조회 {post.views}</span>
                      <span className="text-[#555]">•</span>
                      <span className="text-[#FF4E00] font-bold">댓글 {post.commentsCount}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section 4: 라이엇 서버 상태 */}
          <div className="w-full bg-[#121212] border border-[#222] rounded-[16px] p-[16px]">
            <h3 className="text-[14px] font-[800] text-white mb-[12px] flex items-center gap-2">
              📊 롤 서버 상태 및 패치 요약
            </h3>
            {(() => {
              const allItems = [...(dashboardData.incidents || []), ...(dashboardData.maintenances || [])];
              if (allItems.length === 0) {
                return (
                  <div className="w-full bg-[#1A1A1A] border border-[#10B981]/30 rounded-[12px] p-[16px] flex items-center gap-[12px] cursor-pointer active:scale-[0.98] transition-transform hover:bg-[#103020]" onClick={() => setCurrentView('라이엇 서버 상태')}>
                    <div className="w-[10px] h-[10px] rounded-full bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.8)]"></div>
                    <div className="flex flex-col">
                      <span className="text-[13px] font-[800] text-[#10B981]">모든 서비스 정상 작동 중</span>
                      <span className="text-[11px] text-[#888]">현재 라이엇 서버에 확인된 이슈가 없습니다.</span>
                    </div>
                  </div>
                );
              }

              let hasRed = false;
              let hasYellow = false;
              let activeItemsCount = 0;

              for (const item of allItems) {
                if (item.maintenance_status === 'scheduled') {
                  hasYellow = true;
                  activeItemsCount++;
                  continue;
                }
                activeItemsCount++;
                const severity = item.incident_severity;
                const title = item.titles?.find((t: any) => t.locale === 'ko_KR')?.content || '';
                const isCritical = severity === 'critical' || title.includes('비활성화') || title.includes('불가') || title.includes('다운');
                const isWarning = severity === 'warning' || severity === 'info' || title.includes('업데이트') || title.includes('지연') || title.includes('점검');

                if (isCritical) hasRed = true;
                else if (isWarning) hasYellow = true;
                else hasYellow = true;
              }

              if (activeItemsCount === 0 || (!hasRed && !hasYellow)) {
                return (
                  <div className="w-full bg-[#1A1A1A] border border-[#10B981]/30 rounded-[12px] p-[16px] flex items-center gap-[12px] cursor-pointer active:scale-[0.98] transition-transform hover:bg-[#103020]" onClick={() => setCurrentView('라이엇 서버 상태')}>
                    <div className="w-[10px] h-[10px] rounded-full bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.8)]"></div>
                    <div className="flex flex-col">
                      <span className="text-[13px] font-[800] text-[#10B981]">모든 서비스 정상 작동 중</span>
                      <span className="text-[11px] text-[#888]">현재 라이엇 서버에 확인된 이슈가 없습니다.</span>
                    </div>
                  </div>
                );
              }

              if (hasRed) {
                return (
                  <div className="w-full bg-[#3E1F21] border border-[#ff4c4c] rounded-[12px] p-[16px] cursor-pointer active:scale-[0.98] transition-transform hover:bg-[#4E2F31]" onClick={() => setCurrentView('라이엇 서버 상태')}>
                    <div className="flex items-center gap-[8px] mb-[6px]">
                      <div className="w-[8px] h-[8px] rounded-full bg-[#ff4c4c] animate-pulse shadow-[0_0_8px_rgba(255,76,76,0.8)]" />
                      <span className="text-[13px] font-[800] text-[#ff4c4c]">서버 점검/오류 진행 중</span>
                    </div>
                    <p className="text-[12px] text-[#FFB6B6]">
                      치명적인 서비스 오류나 랭크 비활성화가 있습니다. 클릭하여 확인하세요.
                    </p>
                  </div>
                );
              }

               return (
                  <div className="w-full bg-[#3A2A18] border border-[#F59E0B] rounded-[12px] p-[16px] cursor-pointer active:scale-[0.98] transition-transform hover:bg-[#4A3A28]" onClick={() => setCurrentView('라이엇 서버 상태')}>
                    <div className="flex items-center gap-[8px] mb-[6px]">
                      <div className="w-[8px] h-[8px] rounded-full bg-[#F59E0B] animate-pulse shadow-[0_0_8px_rgba(245,158,11,0.8)]" />
                      <span className="text-[13px] font-[800] text-[#F59E0B]">업데이트/공지 확인 요망</span>
                    </div>
                    <p className="text-[12px] text-[#FCD34D]">
                      단순 클라이언트 업데이트 및 지연 현상이 있습니다. 클릭하여 확인하세요.
                    </p>
                  </div>
                );
            })()}
          </div>

        </div>
      )}

      {/* Footer */}
      {!playerData && !isLoading && (
        <footer className="mt-[20px] mb-[20px] pb-[40px] text-center">
          <p className="text-[#666] text-[10px] leading-[1.6]">
            15GG isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing League of Legends. League of Legends and Riot Games are trademarks or registered trademarks of Riot Games, Inc. League of Legends © Riot Games, Inc.
          </p>
        </footer>
      )}
    </div>
  );
}


// --- Community Tab ---
function CommunityTab({ posts, setPosts, showToast, setCurrentView, setSelectedPostId, user, onLogin, onTestLogin, onLinkRiot }: { posts: any[], setPosts: any, showToast: (msg: string) => void, setCurrentView: (view: string) => void, setSelectedPostId: (id: number) => void, user: any, onLogin: () => void, onTestLogin: () => void, onLinkRiot: (id: string) => void }) {
  const [board, setBoard] = useState<'free' | 'duo' | 'saved'>('free');
  const [searchQuery, setSearchQuery] = useState('');
  const [showWrite, setShowWrite] = useState(false);
  const [showRiotLink, setShowRiotLink] = useState(false);
  const [linkStep, setLinkStep] = useState<1 | 2>(1);
  const [isVerifying, setIsVerifying] = useState(false);
  const [riotIdInput, setRiotIdInput] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');

  const applyTemplate = (type: 'duo' | 'guild') => {
    if (type === 'duo') {
      setNewTitle('[듀오 모집] 같이 듀오하실 분 찾습니다');
      setNewContent(`■ 플레이 시간대: (예: 평일 저녁, 주말)\n■ 주 포지션: (예: 미드/정글)\n■ 현재 티어 / 목표 티어: (예: 골드 -> 플레티넘)\n■ 플레이 스타일: (예: 즐겜, 빡겜, 디스코드 필수)\n■ 특이사항: \n\n댓글 남겨주시면 친추 드릴게요!`);
    } else if (type === 'guild') {
      setNewTitle('[클랜/길드 모집] 함께 성장할 클랜원 모집합니다');
      setNewContent(`■ 클랜/길드 이름: \n■ 모집 조건: (예: 성인, 골드 이상, 디스코드 필수)\n■ 활동 시간대: \n■ 클랜 분위기: (예: 친목 위주, 내전 활발)\n■ 가입 방법: (예: 댓글, 오픈채팅 링크)\n\n매너 좋고 활발하신 분들의 많은 지원 바랍니다.`);
    }
  };

  const getTierIcon = (tier: string) => {
    const tierLower = tier.toLowerCase();
    // Use generic colored circles or small icons for tiers since we don't have local assets.
    // For now we can just use simple colored divs that look like tier badges.
    const colors: Record<string, string> = {
      iron: 'bg-[#5c5b59]',
      bronze: 'bg-[#b6734d]',
      silver: 'bg-[#899ba8]',
      gold: 'bg-[#e0bb61]',
      platinum: 'bg-[#4e9587]',
      emerald: 'bg-[#29a765]',
      diamond: 'bg-[#677ae9]',
      master: 'bg-[#c350e9]',
      grandmaster: 'bg-[#de4245]',
      challenger: 'bg-[#6ae0e7]',
      unranked: 'bg-[#222]'
    };
    return (
      <div className={`w-4 h-4 rounded-full ${colors[tierLower] || colors.unranked} flex items-center justify-center shadow-inner`}>
        <span className="text-[8px] font-bold text-white uppercase">{tier.charAt(0)}</span>
      </div>
    );
  };

  const handlePost = () => {
    if (!newTitle.trim() || !newContent.trim()) return;

    // 외부 링크 차단
    const urlRegex = /(https?:\/\/[^\s]+)|(www\.[^\s]+)|(\.com)|(open\.kakao)/i;
    if (urlRegex.test(newTitle) || urlRegex.test(newContent)) {
      showToast('외부 링크는 등록할 수 없습니다.');
      return;
    }

    // 욕설 필터링
    const badWords = ['시발', '병신', '개새끼', '존나'];
    const hasBadWord = badWords.some(word => newTitle.includes(word) || newContent.includes(word));
    if (hasBadWord) {
      showToast('금칙어가 포함되어 있어 등록할 수 없습니다.');
      return;
    }

    import('./firebaseOptimized').then(async ({ addPostOptimized }) => {
      try {
        const result = await addPostOptimized({
          title: newTitle,
          content: newContent,
          type: board === 'saved' ? 'free' : board,
          authorTier: user?.tier || 'UNRANKED',
          authorName: user?.riotId || user?.email?.split('@')[0] || '익명'
        }, (window as any).__CURRENT_UID__ || 'test_uid');
        
        setPosts([result, ...posts]);
        setNewTitle('');
        setNewContent('');
        setShowWrite(false);
        showToast('게시글 등록 성공!');
      } catch (e) {
        showToast('게시글 등록에 실패했습니다.');
      }
    });
  };

  const handleBump = (e: React.MouseEvent, postId: number) => {
    e.stopPropagation();
    // Interstitial Ad
    showToast('전면 광고 시청 후 끌어올리기가 완료되었습니다.');
    setPosts(prev => {
      const idx = prev.findIndex(p => p.id === postId);
      if (idx <= 0) return prev;
      const target = { ...prev[idx], time: '방금 전' };
      const newPosts = [...prev];
      newPosts.splice(idx, 1);
      newPosts.unshift(target);
      return newPosts;
    });
  };

  // report 3회 이상 블라인드 처리 + 검색 필터 + 보드 필터
  const filteredPosts = posts.filter(p => p.reports < 3).filter(p => {
    if (board === 'saved') {
      return p.saved && (searchQuery.trim() === '' || p.title.includes(searchQuery));
    }
    return p.type === board && (searchQuery.trim() === '' || p.title.includes(searchQuery));
  });
  
  // Create a list with native ads inserted every 7th item
  const renderList = () => {
    if (filteredPosts.length === 0) {
      if (board === 'saved') {
        return <EmptyState icon={<Star size={32} />} title="저장된 게시글이 없습니다" description="별 아이콘을 눌러 나중에 다시 보고 싶은 글을 저장해보세요." />;
      }
      return <EmptyState icon={<MessageSquare size={32} />} title="게시글이 없습니다" description="가장 먼저 위젯을 통해 의견을 남겨보세요!" />;
    }
    const result = [];
    for (let i = 0; i < filteredPosts.length; i++) {
      const p = filteredPosts[i];
      result.push(
        <div key={`post-${p.id}`} className="p-[16px] bg-[#1A1A1A] border-b border-[#222] active:bg-[#222] transition-colors cursor-pointer relative" onClick={() => {
          if (user) {
            setSelectedPostId(p.id);
            setCurrentView('상세화면');
          } else {
            onLogin();
          }
        }}>
          
          {/* Header */}
          <div className="flex items-center justify-between mb-[8px]">
            <div className="flex items-center gap-[6px] text-[12px] text-[#A0A0A0]">
              {getTierIcon(p.authorTier)}
              <span className="font-medium text-[#C0C0C0] max-w-[80px] truncate">{p.authorName}</span>
              <span className="text-[#666]">·</span>
              <span className="text-[#888]">{p.time}</span>
            </div>
            <button className="text-[#666] active:text-white p-1" onClick={(e) => {
              e.stopPropagation();
              if (window.confirm('이 게시글을 신고하시겠습니까? (3회 누적 시 블라인드)')) {
                setPosts(prev => prev.map(post => post.id === p.id ? { ...post, reports: post.reports + 1 } : post));
                showToast('신고가 접수되었습니다.');
              }
            }}>
              <MoreVertical size={16} />
            </button>
          </div>

          {/* Content & Media */}
          <div className="flex justify-between items-start gap-[12px] mb-[12px]">
            <div className="flex-1 flex flex-col">
              <h3 className="font-[600] text-[15px] text-[#E0E0E0] leading-snug tracking-[-0.3px] mb-1">
                {p.urgent && (
                  <span className="bg-[#FF4E00] text-white px-[4px] py-[2px] rounded-[4px] text-[10px] font-bold shrink-0 mr-1.5 align-middle tracking-tighter">급구</span>
                )}
                {p.title}
              </h3>
              <p className="text-[#888] text-[13px] line-clamp-2 leading-relaxed">
                {p.content}
              </p>
            </div>
            {p.thumbnailUrl && (
              <div className="relative shrink-0">
                <img src={p.thumbnailUrl} alt="thumbnail" className="w-[60px] h-[60px] rounded-[8px] object-cover bg-[#222] border border-[#333]" />
              </div>
            )}
          </div>
          
          {/* Footer */}
          <div className="flex items-center justify-between mt-auto">
            <div className="flex items-center gap-[10px] text-[#888] text-[12px]">
              {p.isMine && (
                <button onClick={(e) => handleBump(e, p.id)} className="bg-[#333] hover:bg-[#444] text-[#DDD] px-[8px] py-[3px] rounded-[4px] text-[11px] font-bold mr-1 active:scale-95 transition-transform">
                  끌어올리기
                </button>
              )}
            </div>
            <div className="flex items-center gap-[12px] text-[#888] text-[12px]">
              <div className="flex items-center gap-[4px]">
                <span className="text-[#FF4E00]">❤️</span>
                <span>{p.likesCount}</span>
              </div>
              <div className="flex items-center gap-[4px]">
                <MessageSquare size={12} className="text-[#00A3FF]" />
                <span>{p.commentsCount}</span>
              </div>
              <span className="text-[#666] ml-1">조회 {p.views}</span>
            </div>
          </div>
        </div>
      );

      // Insert Native Ad after every 6th item (so it becomes the 7th item)
      if ((i + 1) % 6 === 0) {
        result.push(
          <div key={`ad-${i}`} className="border-b border-[#222]">
            <AdComponent slotId="board-native-ad" className="" />
          </div>
        );
      }
    }
    return result;
  };

  return (
    <div className="relative min-h-full">
      {/* Sub Tabs */}
      <div className="flex px-[20px] pt-[20px] pb-[10px] gap-[15px] sticky top-0 bg-[#121212]/95 backdrop-blur z-10 border-b border-[#222] overflow-x-auto no-scrollbar">
        <button 
          onClick={() => setBoard('free')}
          className={`pb-[5px] text-[14px] font-[700] border-b-[3px] transition-colors whitespace-nowrap ${board === 'free' ? 'border-[#00A3FF] text-[#00A3FF]' : 'border-transparent text-[#666]'}`}
        >
          자유 게시판
        </button>
        <button 
          onClick={() => setBoard('duo')}
          className={`pb-[5px] text-[14px] font-[700] border-b-[3px] transition-colors whitespace-nowrap ${board === 'duo' ? 'border-[#00A3FF] text-[#00A3FF]' : 'border-transparent text-[#666]'}`}
        >
          듀오 찾기
        </button>
        <button 
          onClick={() => setBoard('saved')}
          className={`pb-[5px] text-[14px] font-[700] border-b-[3px] transition-colors whitespace-nowrap flex items-center gap-1 ${board === 'saved' ? 'border-[#00A3FF] text-[#00A3FF]' : 'border-transparent text-[#666]'}`}
        >
          저장됨 <Star size={14} fill={board === 'saved' ? 'currentColor' : 'none'} className={board === 'saved' ? 'text-[#FFD700]' : ''}/>
        </button>
      </div>

      <div className="px-[20px] pt-[15px]">
        <div className="bg-[#1A1A1A] rounded-[8px] flex items-center px-3 border border-[#333]">
          <Search size={16} className="text-[#666]" />
          <input 
            type="text" 
            placeholder="게시글 검색..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-[#EEE] text-[13px] py-2.5 pl-2 focus:outline-none placeholder:text-[#666]"
          />
        </div>
      </div>

      <div className="flex flex-col pb-[20px]">
        {renderList()}
      </div>

      {showWrite ? (
        <div className="fixed inset-0 bg-black/80 z-30 flex flex-col justify-end">
          <div className="bg-[#1A1A1A] rounded-t-[20px] p-[20px] pb-safe shadow-2xl animate-in slide-in-from-bottom-10 h-[80vh] flex flex-col">
            <div className="flex justify-between items-center mb-[16px] shrink-0">
              <h2 className="text-[16px] font-bold">새 글 작성 ({board === 'free' || board === 'saved' ? '자유 게시판' : '듀오 찾기'})</h2>
              <button onClick={() => setShowWrite(false)} className="p-2 text-[#888] active:text-white"><X size={20}/></button>
            </div>
            
            <div className="flex gap-2 overflow-x-auto no-scrollbar mb-[12px] shrink-0">
               <button onClick={() => applyTemplate('duo')} className="px-3 py-1.5 bg-[#222] hover:bg-[#333] border border-[#333] rounded-full text-[12px] font-bold text-[#AAA] whitespace-nowrap transition-colors">
                 듀오 찾기 템플릿
               </button>
               <button onClick={() => applyTemplate('guild')} className="px-3 py-1.5 bg-[#222] hover:bg-[#333] border border-[#333] rounded-full text-[12px] font-bold text-[#AAA] whitespace-nowrap transition-colors">
                 길드원 모집 템플릿
               </button>
            </div>

            <input 
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="제목을 입력하세요"
              className="w-full bg-[#121212] border border-[#333] rounded-[12px] p-[16px] text-[15px] font-bold text-[#EEE] focus:outline-none mb-[12px] shrink-0"
              autoFocus
            />
            <textarea 
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="내용을 자세히 작성해주세요. (외부 링크 금지, 욕설 필터링)"
              className="w-full flex-1 bg-[#121212] border border-[#333] rounded-[12px] p-[16px] text-[14px] text-[#EEE] focus:outline-none resize-none mb-[16px]"
            />
            <button onClick={handlePost} className="w-full bg-[#00A3FF] text-white py-[16px] rounded-[12px] font-bold text-[14px] active:bg-[#0077CC] shrink-0">
              등록하기 (광고 없음)
            </button>
          </div>
        </div>
      ) : (
        <button 
          onClick={() => {
            if (!user) {
              onLogin();
            } else if (!user.riotId) {
              setShowRiotLink(true);
            } else {
              setShowWrite(true);
            }
          }}
          className="fixed bottom-[90px] right-[20px] w-[54px] h-[54px] bg-[#00A3FF] text-white rounded-[27px] flex items-center justify-center shadow-[0_4px_20px_rgba(0,163,255,0.4)] active:scale-95 transition-transform z-20"
        >
          <Edit2 size={24} fill="currentColor" className="ml-1" />
        </button>
      )}

      {/* Riot ID Link Modal */}
      {showRiotLink && (
        <div className="fixed inset-0 bg-black/80 z-50 flex flex-col justify-center px-4">
          <div className="bg-[#1A1A1A] rounded-[16px] p-[24px] shadow-xl animate-in fade-in zoom-in-95 align-middle w-full max-w-sm mx-auto border border-[#333]">
            <div className="flex justify-between items-center mb-[20px]">
              <h2 className="text-[18px] font-bold text-white tracking-tight">Riot 계정 연동</h2>
              <button onClick={() => setShowRiotLink(false)} className="p-2 -mr-2 text-[#888] active:text-white transition-colors"><X size={20}/></button>
            </div>
            
            <p className="text-[14px] text-[#A0A0A0] mb-[24px] leading-relaxed">
              안전하고 정확한 본인 인증을 위해 <strong>Riot Sign-On</strong> (공식 OAuth 2.0 API)을 사용하여 계정을 연동합니다.
            </p>

            <button 
              onClick={async () => {
                setIsVerifying(true);
                try {
                  const { auth } = await import('./firebase');
                  const { OAuthProvider, linkWithPopup, signInWithPopup } = await import('firebase/auth');
                  const provider = new OAuthProvider('oidc.riot');
                  
                  // If user is already logged in (e.g. Kakao/Google), link the account. 
                  // Otherwise sign in directly with Riot.
                  let result;
                  if (auth.currentUser) {
                    result = await linkWithPopup(auth.currentUser, provider);
                  } else {
                    result = await signInWithPopup(auth, provider);
                  }
                  
                  // Extract Riot ID from the result
                  // RSO usually returns the user info in the ID token or user object
                  const riotId = result.user.displayName || "Unknown#KR1"; 
                  onLinkRiot(riotId); 
                  setShowRiotLink(false);
                  setShowWrite(true);
                  showToast('Riot Sign-On으로 계정이 연동되었습니다!');
                } catch (error: any) {
                  console.error('Riot Login failed:', error);
                  
                  if (error.code === 'auth/operation-not-allowed' || error.code === 'auth/operation-not-supported-in-this-environment' || error.code === 'auth/unauthorized-domain' || error.message.includes('identity provider')) {
                    const manualId = prompt('Riot Sign-On이 설정되지 않았습니다 (Firebase Console 연동 필요).\n임시로 연동할 Riot ID를 입력해주세요 (예: Hide on bush#KR1):');
                    if (manualId && manualId.includes('#')) {
                      onLinkRiot(manualId);
                      setShowRiotLink(false);
                      setShowWrite(true);
                      showToast('임시 Riot ID로 연동되었습니다!');
                    } else if (manualId) {
                      alert('올바른 형식(태그 포함)으로 입력해주세요.');
                    }
                  } else {
                    showToast('로그인에 실패했습니다: ' + error.message);
                  }
                } finally {
                  setIsVerifying(false);
                }
              }}
              disabled={isVerifying}
              className={`w-full flex items-center justify-center gap-2 ${isVerifying ? 'bg-[#333] text-[#888]' : 'bg-[#D32F2F] hover:bg-[#B71C1C] text-white active:scale-[0.98]'} py-[16px] rounded-[12px] font-bold text-[15px] transition-all`}
            >
              {isVerifying ? (
                'Riot 로그인 중...'
              ) : (
                <>
                  <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                     <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15h-2v-6h2v6zm0-8h-2V7h2v2zm4 8h-2v-6h2v6zm0-8h-2V7h2v2z"/>
                  </svg>
                  Riot Sign-On으로 로그인
                </>
              )}
            </button>
            <p className="text-[12px] text-[#666] text-center mt-[16px]">
              인증 시 라이엇 소환사 계정과 티어 정보가 연동됩니다.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// --- My Page Tab ---
function MyPageTab({ showToast, user, setCurrentView, onLogin, onTestLogin, onLinkRiot, isProUser, onOpenProModal }: { showToast: (msg: string) => void, user: any, setCurrentView: (view: string) => void, onLogin: () => void, onTestLogin: () => void, onLinkRiot: (id: string) => void, isProUser?: boolean, onOpenProModal?: () => void }) {
  const [showRiotLink, setShowRiotLink] = useState(false);
  const [linkStep, setLinkStep] = useState<1 | 2>(1);
  const [isVerifying, setIsVerifying] = useState(false);
  const [riotIdInput, setRiotIdInput] = useState('');
  const [linkedSummoner, setLinkedSummoner] = useState({ name: user?.nickname || '카카오 연동유저', tag: 'KR1', tier: 'Challenger' });

  const handleMenuClick = (menuName: string) => {
    setCurrentView(menuName);
  };

  const MenuRow = ({ icon, title, isPremium, last }: { icon: React.ReactNode, title: string, isPremium?: boolean, last?: boolean }) => (
    <div 
      onClick={() => user ? handleMenuClick(title) : onLogin()}
      className={`flex items-center justify-between p-[16px] bg-[#121212] active:bg-[#1A1A1A] transition-colors cursor-pointer ${last ? '' : 'border-b border-[#222]'}`}
    >
      <div className="flex items-center gap-[12px]">
        {icon}
        <span className="text-[15px] font-[500] text-[#FFFFFF]">{title}</span>
        {isPremium && <span className="px-[6px] py-[2px] bg-gradient-to-r from-[#FFC700] to-[#FF4E00] text-[9px] font-black text-black rounded-[4px] uppercase ml-1 shadow-[0_2px_4px_rgba(255,78,0,0.3)]">PRO</span>}
      </div>
      <ChevronRight size={18} className="text-[#666]" />
    </div>
  );

  return (
    <div className="p-[20px] space-y-[24px]">
      {/* Profile Section */}
      <section className="bg-[#121212] border border-[#222] rounded-[16px] p-[20px] shadow-lg">
        {user ? (
          <>
            <div className="flex flex-col gap-[16px] mb-[16px]">
              <div className="flex items-center gap-[16px]">
                <div className="w-[56px] h-[56px] bg-[#222] rounded-full flex items-center justify-center text-[24px] overflow-hidden border border-[#333]">
                  {user.profile_image ? <img src={user.profile_image} alt="profile" className="w-full h-full object-cover" /> : '👑'}
                </div>
                <div>
                  <h2 className="text-[18px] font-[800] text-[#FFFFFF] tracking-tight">{user.nickname}</h2>
                  <p className="text-[13px] text-[#A0A0A0] font-medium mt-0.5">카카오 로그인 됨</p>
                </div>
              </div>

              {/* Riot 연동 상태 */}
              {user.riotId ? (
                <div className="bg-[#1A1A1A] p-3 rounded-lg border border-[#333] flex items-center justify-between">
                  <div>
                     <p className="text-[12px] text-[#888] mb-1">연동된 라이엇 계정</p>
                     <p className="font-bold text-[14px] text-[#00A3FF]">{user.riotId}</p>
                  </div>
                  <div className="text-right">
                     <p className="text-[12px] text-[#888] mb-1">티어 인증</p>
                     <p className="font-bold text-[14px] text-[#FFC700]">{user.riotTier || 'Challenger'}</p>
                  </div>
                </div>
              ) : (
                <div className="bg-gradient-to-r from-[#FF4E00]/20 to-[#FF4E00]/5 p-3 rounded-lg border border-[#FF4E00]/30 flex flex-col gap-2">
                  <p className="text-[12px] text-[#E0E0E0]">커뮤니티 글쓰기를 위해 본인 명의의 라이엇 계정을 연동해주세요.</p>
                  <button onClick={() => setShowRiotLink(true)} className="bg-[#FF4E00] text-white text-[13px] font-bold py-2 rounded-md hover:bg-[#CC3E00] transition-colors">
                    라이엇 계정 연동하기
                  </button>
                </div>
              )}
            </div>
            
            <div 
              onClick={() => { if (isProUser) showToast('구독 관리는 준비 중입니다.'); else if (onOpenProModal) onOpenProModal(); }}
              className={`w-full p-[16px] rounded-[12px] flex items-center justify-between cursor-pointer transition-all shadow-[0_4px_15px_rgba(255,78,0,0.1)] active:scale-[0.98] ${isProUser ? 'bg-[#222] border border-[#333]' : 'bg-gradient-to-r from-[#2A1000] to-[#1A0A00] border border-[#FF4E00]/40'}`}
            >
              <div>
                <div className={`text-[14px] font-[800] ${isProUser ? 'text-[#AAA]' : 'text-[#FFFFFF]'}`}>15GG PRO {isProUser ? '이용 중' : '시작하기'}</div>
                <div className={`text-[12px] mt-[2px] ${isProUser ? 'text-[#666]' : 'text-[#FF8866]'}`}>
                  {isProUser ? '프리미엄 혜택과 광고 제거 적용됨' : '광고 제거 및 심층 분석 무제한'}
                </div>
              </div>
              <span className={`text-[13px] font-[800] px-3 py-1.5 rounded-full ${isProUser ? 'bg-[#333] text-[#888]' : 'bg-[#FF4E00] text-white'}`}>{isProUser ? '관리' : '구독'}</span>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-[10px]">
            <p className="text-[#888] font-bold text-[14px] mb-[16px]">프리미엄 기능과 커뮤니티를 이용해보세요.</p>
            <button 
              onClick={onLogin}
              className="w-full max-w-[280px] flex items-center justify-center gap-2 bg-[#FEE500] hover:bg-[#F4DC00] text-[#000000] text-[15px] font-bold py-[14px] rounded-[12px] transition-transform active:scale-[0.98] mb-[12px]"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                <path d="M12 3C6.47708 3 2 6.5517 2 10.9333C2 13.8052 3.82424 16.3268 6.5746 17.7561L5.61718 21.2856C5.50346 21.705 5.9529 22.0527 6.3283 21.8291L10.518 19.3338C11.0004 19.4128 11.4939 19.454 11.9995 19.454C17.5229 19.454 22 15.9023 22 11.5207C22 7.13904 17.5229 3 12 3Z"/>
              </svg>
              카카오로 시작하기
            </button>
            <button 
              onClick={onTestLogin}
              className="text-[#666] text-[13px] font-[500] underline underline-offset-4 hover:text-[#888] active:text-[#444] transition-colors"
            >
              테스트 모드용 임시 로그인
            </button>
          </div>
        )}
      </section>

      {/* Premium Group */}
      <section className="rounded-[16px] overflow-hidden border border-[#222] shadow-sm">
        <MenuRow 
          icon={<ShieldCheck size={20} className="text-[#00A3FF]" />} 
          title="검증된 듀오 매칭"
          isPremium 
        />
        <MenuRow 
          icon={<Zap size={20} className="text-[#FFC700]" />} 
          title="AI 심층 패배 분석 리포트"
          isPremium
          last
        />
      </section>

      {/* Store Group */}
      <div>
        <div className="px-[12px] text-[12px] font-[800] text-[#666] uppercase tracking-wider mb-[8px]">GG Store</div>
        <section className="rounded-[16px] overflow-hidden border border-[#222] shadow-sm">
          <MenuRow 
            icon={<Monitor size={20} className="text-[#FFFFFF]" />} 
            title="티어 상승 추천 장비" 
          />
          <MenuRow 
            icon={<Coffee size={20} className="text-[#FFFFFF]" />} 
            title="게이머 필수 간식/먹거리"
            last 
          />
        </section>
      </div>

      {/* System Group */}
      <div>
        <div className="px-[12px] text-[12px] font-[800] text-[#666] uppercase tracking-wider mb-[8px]">System</div>
        <section className="rounded-[16px] overflow-hidden border border-[#222] shadow-sm">
          <MenuRow 
            icon={<HelpCircle size={20} className="text-[#A2A2A2]" />} 
            title="FAQ 및 자동 신고 센터" 
          />
          <MenuRow 
            icon={<Settings size={20} className="text-[#A2A2A2]" />} 
            title="공지사항 및 환경 설정"
            last 
          />
        </section>
      </div>

      {/* Bottom Native Ad (Only for Non-Pro) */}
      {!isProUser && (
        <div className="w-full bg-[#1A1A1A] border-dashed border border-[#444] rounded-[16px] p-[16px] flex items-center gap-[12px] cursor-pointer mt-4" onClick={() => showToast('스폰서 이동')}>
          <div className="w-[40px] h-[40px] bg-[#222] border border-[#333] rounded-[8px] flex items-center justify-center text-[18px]">⚡</div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-[#FFF] font-[800]">강의 플랫폼 특별 추천</span>
              <span className="text-[9px] bg-[#333] text-[#AAA] px-1.5 py-0.5 rounded font-bold">AD</span>
            </div>
            <div className="text-[11px] text-[#888] mt-[2px]">초스피드 대리/듀오 절대 아님! 순수 실력상승</div>
          </div>
        </div>
      )}

      {/* Riot ID Link Modal */}
      {showRiotLink && (
        <div className="fixed inset-0 bg-black/80 z-50 flex flex-col justify-center px-4">
          <div className="bg-[#1A1A1A] rounded-[16px] p-[24px] shadow-xl animate-in fade-in zoom-in-95 align-middle w-full max-w-sm mx-auto border border-[#333]">
            <div className="flex justify-between items-center mb-[20px]">
              <h2 className="text-[18px] font-bold text-white tracking-tight">Riot 계정 연동</h2>
              <button onClick={() => setShowRiotLink(false)} className="p-2 -mr-2 text-[#888] active:text-white transition-colors"><X size={20}/></button>
            </div>
            
            <p className="text-[14px] text-[#A0A0A0] mb-[24px] leading-relaxed">
              안전하고 정확한 본인 인증을 위해 <strong>Riot Sign-On</strong> (공식 OAuth 2.0 API)을 사용하여 계정을 연동합니다.
            </p>

            <button 
              onClick={async () => {
                setIsVerifying(true);
                try {
                  const { auth } = await import('./firebase');
                  const { OAuthProvider, linkWithPopup, signInWithPopup } = await import('firebase/auth');
                  const provider = new OAuthProvider('oidc.riot');
                  
                  let result;
                  if (auth.currentUser) {
                    result = await linkWithPopup(auth.currentUser, provider);
                  } else {
                    result = await signInWithPopup(auth, provider);
                  }
                  
                  const riotId = result.user.displayName || "Unknown#KR1"; 
                  onLinkRiot(riotId); 
                  setShowRiotLink(false);
                  showToast('Riot Sign-On으로 계정이 연동되었습니다!');
                } catch (error: any) {
                  console.error('Riot Login failed:', error);
                  if (error.code === 'auth/operation-not-allowed' || error.code === 'auth/operation-not-supported-in-this-environment' || error.code === 'auth/unauthorized-domain' || error.message.includes('identity provider')) {
                    const manualId = prompt('Riot Sign-On이 설정되지 않았습니다 (Firebase Console 연동 필요).\n임시로 연동할 Riot ID를 입력해주세요 (예: Hide on bush#KR1):');
                    if (manualId && manualId.includes('#')) {
                      onLinkRiot(manualId);
                      setShowRiotLink(false);
                      showToast('임시 Riot ID로 연동되었습니다!');
                    } else if (manualId) {
                      alert('올바른 형식(태그 포함)으로 입력해주세요.');
                    }
                  } else {
                    showToast('로그인에 실패했습니다: ' + error.message);
                  }
                } finally {
                  setIsVerifying(false);
                }
              }}
              disabled={isVerifying}
              className={`w-full flex items-center justify-center gap-2 ${isVerifying ? 'bg-[#333] text-[#888]' : 'bg-[#D32F2F] hover:bg-[#B71C1C] text-white active:scale-[0.98]'} py-[16px] rounded-[12px] font-bold text-[15px] transition-all`}
            >
              {isVerifying ? (
                'Riot 로그인 중...'
              ) : (
                <>
                  <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                     <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15h-2v-6h2v6zm0-8h-2V7h2v2zm4 8h-2v-6h2v6zm0-8h-2V7h2v2z"/>
                  </svg>
                  Riot Sign-On으로 로그인
                </>
              )}
            </button>
            <p className="text-[12px] text-[#666] text-center mt-[16px]">
              인증 시 라이엇 소환사 계정과 티어 정보가 연동됩니다.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// --- Notifications Tab ---
function NotificationView({ notifications, setNotifications, onNavigate, isProUser, onOpenProModal }: any) {
  const markRead = (id: number) => {
    setNotifications(notifications.map((n: any) => n.id === id ? { ...n, read: true } : n));
  };

  const handleClick = (n: any) => {
    markRead(n.id);
    if (n.postId) {
      onNavigate('상세화면', n.postId);
    } else if (n.type === 'game') {
      onNavigate('검증된 듀오 매칭');
    }
  };

  return (
    <div className="min-h-full p-[20px] pb-[80px]">
      <div className="flex flex-col gap-[12px]">
        {notifications.length === 0 ? (
          <EmptyState icon={<Bell size={32} />} title="알림이 없습니다" description="새로운 알림이 도착하면 여기에 표시됩니다." />
        ) : (
          notifications.map((n: any) => {
            if (n.type === 'ad') {
            return (
              <div key={n.id} className="p-[16px] bg-[#1A1A1A] border-dashed border-[#444] border rounded-[16px] relative overflow-hidden cursor-pointer active:bg-[#222]" onClick={() => markRead(n.id)}>
                <span className="absolute top-[12px] right-[12px] text-[9px] font-bold uppercase tracking-wider px-[6px] py-[2px] bg-[#333] text-[#AAA] rounded-[4px]">광고</span>
                <div className="flex gap-3 mt-1 items-center">
                   <div className="w-[40px] h-[40px] flex items-center justify-center bg-[#222] border border-[#333] rounded-[8px] shrink-0 text-[18px]">✨</div>
                   <div>
                     <div className="text-[13px] font-[700] text-[#FFFFFF] mb-[2px]">{n.title}</div>
                     <div className="text-[11px] text-[#888]">{n.text}</div>
                   </div>
                </div>
              </div>
            );
          }

          return (
            <div 
              key={n.id} 
              onClick={() => handleClick(n)}
              className={`p-[16px] rounded-[16px] border cursor-pointer transition-colors ${
                n.read 
                ? 'bg-[#121212] border-[#222]' 
                : 'bg-[#1A1A1A] border-[#282828] shadow-sm'
              } ${n.type === 'game' && !n.read ? 'border-l-4 border-l-[#00A3FF]' : ''}`}
            >
              <div className="text-[11px] text-[#666] mb-[6px] flex justify-between">
                <span>{n.time}</span>
                {!n.read && <span className="w-1.5 h-1.5 bg-[#FF4E00] rounded-full inline-block"></span>}
              </div>
              <p className={`text-[14px] leading-relaxed tracking-[-0.3px] ${n.read ? 'text-[#888]' : 'text-[#DDD]'}`}>
                {n.type === 'game' && n.user ? (
                  <><span className={`font-[700] ${n.read ? 'text-[#888]' : 'text-[#00A3FF]'}`}>{n.user}</span>{n.text}</>
                ) : (
                  n.text
                )}
              </p>
            </div>
          );
        }))}

        {/* Pro Upsell at the bottom */}
        {!isProUser && (
          <div onClick={onOpenProModal} className="mt-4 p-[16px] bg-gradient-to-r from-[#2A1000] to-[#1A0A00] border border-[#FF4E00]/40 rounded-[16px] relative overflow-hidden cursor-pointer active:scale-[0.98] transition-all shadow-[0_4px_20px_rgba(255,78,0,0.15)] flex flex-col items-center text-center">
            <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20 mix-blend-overlay pointer-events-none"></div>
            <h4 className="text-[15px] font-[900] text-[#FFF] mb-2 flex items-center gap-2">
              <span className="text-[#FF4E00]">👑</span> 15GG PRO 로 업그레이드
            </h4>
            <p className="text-[12px] text-[#AAA] leading-[1.5] mb-3">
              AI 실시간 데스 리포트 무제한 및<br />모든 불편한 광고 영구 제거 혜택을 누리세요!
            </p>
            <div className="bg-gradient-to-r from-[#FF4E00] to-[#FF8000] text-white text-[13px] font-[800] py-2 w-full rounded-[8px] flex items-center justify-center gap-2">
              PRO 혜택 알아보기
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// --- Placeholder Screen ---
function PlaceholderScreen({ title, onBack }: { title: string, onBack: () => void }) {
  return (
    <div className="flex flex-col h-[calc(100vh-160px)] bg-[#050505] animate-in slide-in-from-right-4 duration-300">
      <div className="flex-1 flex flex-col items-center justify-center p-[20px] text-center">
        <div className="w-[64px] h-[64px] rounded-full bg-[#1A1A1A] flex items-center justify-center mb-6 border border-[#333]">
          <Loader2 className="animate-spin text-[#888]" size={32} />
        </div>
        <h2 className="text-[20px] font-bold text-white mb-2">MVP 기능 개발 예정</h2>
        <p className="text-[14px] text-[#888] mb-8 leading-relaxed max-w-[280px]">
          선택하신 <strong className="text-[#00A3FF]">[{title}]</strong> 화면은<br/>MVP 테스트 이후 구현될 예정입니다.
        </p>
        <button onClick={onBack} className="px-6 py-3 bg-[#111] hover:bg-[#222] border border-[#333] rounded-[12px] font-bold text-[14px] transition-colors">
          뒤로가기
        </button>
      </div>
    </div>
  );
}

// --- Login Required Screen ---
function LoginRequired({ onLogin, onTestLogin }: { onLogin: () => void, onTestLogin: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center flex-1 h-[calc(100vh-160px)] px-[20px] pb-[40px] text-center">
      <div className="text-center space-y-4 mb-12">
        <h2 className="text-[32px] font-[900] tracking-tighter italic text-[#FFFFFF]">15GG</h2>
        <p className="text-[#888] text-[14px] max-w-[280px] leading-relaxed mt-4">해당 기능을 이용하려면<br/>로그인이 필요합니다.</p>
      </div>
      <button 
        onClick={onLogin}
        className="w-full max-w-[300px] flex items-center justify-center gap-3 bg-[#FEE500] hover:bg-[#F4DC00] text-[#000000] text-[16px] font-bold py-[16px] rounded-[12px] transition-transform active:scale-[0.98] mb-[12px]"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
          <path d="M12 3C6.47708 3 2 6.5517 2 10.9333C2 13.8052 3.82424 16.3268 6.5746 17.7561L5.61718 21.2856C5.50346 21.705 5.9529 22.0527 6.3283 21.8291L10.518 19.3338C11.0004 19.4128 11.4939 19.454 11.9995 19.454C17.5229 19.454 22 15.9023 22 11.5207C22 7.13904 17.5229 3 12 3Z"/>
        </svg>
        카카오로 시작하기
      </button>
      <button 
        onClick={onTestLogin}
        className="text-[#666] text-[13px] font-[500] underline underline-offset-4 hover:text-[#888] active:text-[#444] transition-colors"
      >
        테스트 모드용 임시 로그인
      </button>
    </div>
  );
}