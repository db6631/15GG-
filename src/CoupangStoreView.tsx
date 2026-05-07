import React, { useState, useEffect, useMemo } from 'react';
import { Loader2, ArrowLeft, Info, Search, X } from 'lucide-react';

const SkeletonImage = ({ src, alt, className, onError, referrerPolicy, imageClass = '', ...props }: any) => {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={`relative overflow-hidden bg-white w-full h-full ${className || ''}`}>
      {!loaded && <div className="absolute inset-0 bg-[#E5E7EB] animate-pulse z-10 w-full h-full"></div>}
      <img
        src={src}
        alt={alt}
        referrerPolicy={referrerPolicy}
        className={`w-full h-full object-contain transition-all duration-300 ${loaded ? 'opacity-100' : 'opacity-0'} ${imageClass}`}
        onLoad={() => setLoaded(true)}
        onError={(e) => { setLoaded(true); if (onError) onError(e); }}
        {...props}
      />
    </div>
  );
};

const EQUIPMENT_CATEGORIES = ['게이밍 마우스', '게이밍 키보드', '게이밍 헤드셋', '게이밍 모니터', '마우스패드'];
const SNACK_CATEGORIES = ['에너지 드링크', '컵라면/간편식', '스낵/과자', '젤리/초콜릿', '커피/음료'];

// 시드 기반 간단한 해시맵/랜덤 생성기
function hashString(str: string) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; 
  }
  return hash;
}

function seededRandom(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export default function CoupangStoreView({ keyword, title, onBack }: { keyword: string, title: string, onBack: () => void }) {
  const isSnack = title.includes('간식') || title.includes('먹거리');
  const ALL_KEY = isSnack ? '전체 간식' : '전체 장비';
  const CATEGORIES = [ALL_KEY, ...(isSnack ? SNACK_CATEGORIES : EQUIPMENT_CATEGORIES)];
  
  const initialCategory = CATEGORIES.find(c => keyword && c !== ALL_KEY && keyword.includes(c.split('/')[0].split(' ')[0])) || ALL_KEY;
  
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [searchInput, setSearchInput] = useState('');
  const [activeKeyword, setActiveKeyword] = useState(initialCategory);
  
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [sortOrder, setSortOrder] = useState('추천순');

  useEffect(() => {
    const newCat = CATEGORIES.find(c => keyword && c !== ALL_KEY && keyword.includes(c.split('/')[0].split(' ')[0])) || ALL_KEY;
    setSelectedCategory(newCat);
    setActiveKeyword(newCat);
    setSearchInput('');
  }, [title, keyword]);

  useEffect(() => {
    setLoading(true);
    const API_BASE = (import.meta as any).env.VITE_API_BASE_URL || '';
    fetch(`${API_BASE}/api/store/products?keyword=${encodeURIComponent(activeKeyword)}&limit=50`)
      .then(res => {
        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('상품 정보를 로드할 수 없습니다.');
        }
        return res.json();
      })
      .then(data => {
        if (data.error) throw new Error(data.error);
        
        let fetchedProducts = data.data || [];
        
        // 검색했을 때 연관성이 없는 상품은 배제 (커스텀 검색인 경우)
        const isCustomSearch = !CATEGORIES.includes(activeKeyword);
        if (isCustomSearch && activeKeyword.trim()) {
           const tokens = activeKeyword.toLowerCase().split(/\s+/).filter(Boolean);
           fetchedProducts = fetchedProducts.filter((p: any) => {
              const name = p.productName.toLowerCase();
              return tokens.every(t => name.includes(t)); // 모든 토큰이 상품명에 포함되어야 함
           });
        }
        
        // 매일 바뀌어야 한다는 규칙 적용 (오늘 날짜 + 검색어/카테고리 시드로 셔플)
        const todayStr = new Date().toISOString().split('T')[0];
        let seed = hashString(todayStr + activeKeyword);
        
        const shuffled = [...fetchedProducts].sort(() => {
          seed++;
          return seededRandom(seed) - 0.5;
        });

        setProducts(shuffled.slice(0, 30));
      })
      .catch(err => {
        console.error(err);
        setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [activeKeyword]);

  const handleCategoryClick = (cat: string) => {
    setSelectedCategory(cat);
    setActiveKeyword(cat);
    setSearchInput('');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setSelectedCategory(''); 
      setActiveKeyword(searchInput);
    }
  };

  const sortedProducts = useMemo(() => {
    let list = [...products];
    if (sortOrder === '가격낮은순') {
      list.sort((a, b) => a.productPrice - b.productPrice);
    } else if (sortOrder === '가격높은순') {
      list.sort((a, b) => b.productPrice - a.productPrice);
    }
    return list;
  }, [products, sortOrder]);

  const displayCategoryText = (cat: string) => {
    if (cat === ALL_KEY) return '전체';
    if (isSnack) return cat; 
    return cat.replace('게이밍 ', '');
  };

  return (
    <div className="flex flex-col h-full bg-[#050505] animate-in slide-in-from-right-4 duration-300 overflow-y-auto">
      <div className="flex items-center gap-3 p-[20px] bg-[#121212]/90 backdrop-blur sticky top-0 z-20 shrink-0 border-b border-[#222]">
        <button onClick={onBack} className="p-1 -ml-1 text-[#666] active:text-white transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h2 className="text-[18px] font-bold text-white tracking-tight">{title}</h2>
      </div>

      <div className="pt-3 px-4 pb-2 sticky top-[68px] bg-[#050505] z-10 space-y-3 shadow-md border-b border-[#111]">
        <form onSubmit={handleSearch} className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#666]" size={16} />
          <input 
            type="text" 
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={`${isSnack ? '간식 매점' : '장비 저장소'} 검색하기...`}
            className="w-full bg-[#1A1A1A] border border-[#333] rounded-[8px] py-2.5 pl-10 pr-10 text-[13px] text-white focus:outline-none focus:border-[#00A3FF] transition-colors"
          />
          {searchInput.length > 0 && (
            <button 
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#888] p-1 hover:text-[#FFF] transition-colors"
            >
              <X size={16} />
            </button>
          )}
        </form>

        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {CATEGORIES.map(cat => (
             <button 
               key={cat}
               onClick={() => handleCategoryClick(cat)}
               className={`flex-shrink-0 px-3.5 py-1.5 rounded-[20px] text-[13px] font-bold transition-colors border ${
                 selectedCategory === cat 
                   ? 'bg-[#00A3FF] text-white border-[#00A3FF]' 
                   : 'bg-[#1A1A1A] text-[#888] border-[#333] hover:border-[#666]'
               }`}
             >
               {displayCategoryText(cat)}
             </button>
          ))}
        </div>
      </div>

      <div className="p-4 flex-1 pb-20">
        <div className="flex items-start gap-2 mb-4 bg-[#1A1A1A]/50 p-3 rounded-[8px] border border-[#222]">
          <Info size={16} className="text-[#888] mt-[2px] shrink-0" />
          <span className="text-[#888] text-[12px] leading-relaxed">
            이 앱은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.<br/>
            오늘의 추천 {isSnack ? '상품' : '장비'}는 매일 자정을 기준으로 새로워집니다.
          </span>
        </div>

        {!loading && !error && products.length > 0 && (
          <div className="flex items-center justify-between xl mb-4 px-1">
            <div className="text-[12px] text-[#888]">
              총 <span className="text-white font-bold">{sortedProducts.length}</span>개의 상품
            </div>
            <select 
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="bg-[#1A1A1A] text-[12px] text-[#888] font-bold border border-[#333] rounded-[6px] py-1 px-2 cursor-pointer focus:outline-none"
            >
              <option value="추천순">추천순</option>
              <option value="가격낮은순">가격낮은순</option>
              <option value="가격높은순">가격높은순</option>
            </select>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 text-[#888]">
            <Loader2 className="animate-spin mb-4" size={32} />
            <span className="text-[14px]">상품 목록을 수집 중입니다...</span>
          </div>
        ) : error ? (
          <div className="p-4 bg-[#FF4E00]/10 border border-[#FF4E00]/20 rounded-[12px] text-[#FF4E00] text-[13px] leading-relaxed">
            {error}
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-[#666] text-center">
            <span className="text-[14px]">관련 추천 상품이 없습니다.</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {sortedProducts.map((p, idx) => (
              <a 
                key={`${p.productId}-${idx}`} 
                href={p.productUrl} 
                onClick={(e) => {
                  e.preventDefault();
                  // 웹뷰 링크 갇힘 방지 및 쿠팡 인텐트 라우팅
                  const isAndroid = /Android/i.test(navigator.userAgent);
                  if (p.productUrl.includes('coupang.com') && isAndroid) {
                    const intentUrl = `intent://${p.productUrl.replace(/^https?:\/\//i, '')}#Intent;scheme=https;package=com.coupang.mobile;end`;
                    window.location.href = intentUrl;
                    setTimeout(() => {
                       window.open(p.productUrl, '_system', 'noopener,noreferrer');
                    }, 1500);
                  } else {
                    window.open(p.productUrl, '_system', 'noopener,noreferrer') || window.open(p.productUrl, '_blank', 'noopener,noreferrer');
                  }
                }}
                className="flex flex-col bg-[#121212] border border-[#222] rounded-[12px] overflow-hidden group hover:border-[#444] transition-colors relative"
              >
                <div className="aspect-square w-full overflow-hidden bg-white">
                  <SkeletonImage src={p.productImage} alt={p.productName} referrerPolicy="no-referrer" imageClass="group-hover:scale-105 duration-500" />
                </div>
                <div className="p-3">
                  <p className="text-[12px] text-[#888] line-clamp-2 leading-tight mb-2 h-[34px] group-hover:text-[#ccc] transition-colors">{p.productName}</p>
                  <div className="flex items-end justify-between">
                    <p className="text-[15px] font-bold text-white tracking-tight">
                      {p.productPrice ? p.productPrice.toLocaleString() : 0}원
                    </p>
                  </div>
                  {p.isRocket && (
                     <div className="mt-2 inline-flex items-center">
                       <span className="text-[10px] font-bold text-[#00A3FF] border border-[#00A3FF]/20 bg-[#00A3FF]/10 px-1.5 py-0.5 rounded-[4px]">로켓배송</span>
                     </div>
                  )}
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
