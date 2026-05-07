import React, { useState } from 'react';
import { X, Check } from 'lucide-react';

export default function ProSubscriptionModal({ 
  onClose, 
  onSubscribe 
}: { 
  onClose: () => void;
  onSubscribe: () => void; 
}) {
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('monthly');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubscribe = () => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      onSubscribe();
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-300">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose}></div>
      <div className="relative w-full max-w-[400px] bg-[#121212] rounded-t-[24px] sm:rounded-[24px] border border-[#333] shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-bottom-full sm:slide-in-from-bottom-10 duration-500 max-h-[90vh]">
        
        {/* Header */}
        <div className="relative h-[160px] bg-gradient-to-br from-[#2A1000] to-[#1A0A00] flex flex-col items-center justify-center p-6 text-center border-b border-[#FF4E00]/20">
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20 mix-blend-overlay"></div>
          <button onClick={onClose} className="absolute top-4 right-4 p-2 text-white/50 hover:text-white transition-colors z-10">
            <X size={20} />
          </button>
          
          <div className="w-12 h-12 bg-gradient-to-br from-[#FF4E00] to-[#FF8000] rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(255,78,0,0.5)] mb-3 relative z-10">
            <span className="text-[24px]">👑</span>
          </div>
          <h2 className="text-[22px] font-[900] text-white tracking-tight relative z-10">
            15GG <span className="text-[#FF4E00]">PRO</span>
          </h2>
          <p className="text-[#AAA] text-[13px] mt-1 relative z-10 font-bold">
            천상계의 인사이트, 완벽한 플레이
          </p>
        </div>

        {/* Value Proposition */}
        <div className="p-6 overflow-y-auto no-scrollbar">
          <div className="space-y-4 mb-8">
            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-full bg-[#1A1A1A] border border-[#333] flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-[14px]">🤖</span>
              </div>
              <div>
                <div className="text-[14px] font-[800] text-white">AI 실시간 데스 리포트 무제한</div>
                <div className="text-[12px] text-[#888] leading-[1.4] mt-1">게임 중 데스 발생 시 실시간 V2 파이프라인으로 정확한 원인과 AI 코칭 푸시 알림 제공</div>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-full bg-[#1A1A1A] border border-[#333] flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-[14px]">🚫</span>
              </div>
              <div>
                <div className="text-[14px] font-[800] text-white">모든 불편한 광고 영구 제거</div>
                <div className="text-[12px] text-[#888] leading-[1.4] mt-1">배너, 팝업 광고 등 플레이의 흐름을 끊는 모든 광고 제거로 쾌적한 앱 경험</div>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-full bg-[#1A1A1A] border border-[#333] flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-[14px]">🏅</span>
              </div>
              <div>
                <div className="text-[14px] font-[800] text-[#FF4E00]">듀오 매칭 전용 PRO 뱃지</div>
                <div className="text-[12px] text-[#888] leading-[1.4] mt-1">커뮤니티 및 듀오 찾기에서 눈에 띄는 특별한 닉네임 색상과 왕관 뱃지 표출</div>
              </div>
            </div>
          </div>

          {/* Pricing Options */}
          <div className="flex gap-3 mb-6">
            <div 
              onClick={() => setSelectedPlan('monthly')}
              className={`flex-1 p-4 rounded-[12px] border-2 cursor-pointer transition-all ${selectedPlan === 'monthly' ? 'bg-[#FF4E00] border-[#FF4E00] shadow-[0_0_15px_rgba(255,78,0,0.3)]' : 'bg-[#1A1A1A] border-[#333] hover:border-[#555]'}`}
            >
              <div className={`text-[12px] font-[800] mb-1 ${selectedPlan === 'monthly' ? 'text-white/80' : 'text-[#888]'}`}>월간 구독</div>
              <div className={`text-[18px] font-[900] ${selectedPlan === 'monthly' ? 'text-white' : 'text-[#DDD]'}`}>₩9,900</div>
              <div className={`text-[10px] mt-1 font-bold ${selectedPlan === 'monthly' ? 'text-white/60' : 'text-[#666]'}`}>매월 결제금액</div>
            </div>
            
            <div 
              onClick={() => setSelectedPlan('yearly')}
              className={`flex-1 p-4 rounded-[12px] border-2 cursor-pointer relative transition-all ${selectedPlan === 'yearly' ? 'bg-[#FF4E00] border-[#FF4E00] shadow-[0_0_15px_rgba(255,78,0,0.3)]' : 'bg-[#1A1A1A] border-[#333] hover:border-[#555]'}`}
            >
              <div className="absolute -top-3 -right-2 bg-gradient-to-r from-red-500 to-pink-500 text-white text-[10px] font-[900] px-2 py-1 rounded-[6px] shadow-sm transform rotate-3">
                2개월 할인!
              </div>
              <div className={`text-[12px] font-[800] mb-1 ${selectedPlan === 'yearly' ? 'text-white/80' : 'text-[#888]'}`}>연간 구독</div>
              <div className={`text-[18px] font-[900] ${selectedPlan === 'yearly' ? 'text-white' : 'text-[#DDD]'}`}>₩99,000</div>
              <div className={`text-[10px] mt-1 font-bold ${selectedPlan === 'yearly' ? 'text-white/60' : 'text-[#666]'}`}>연간 ₩118,800 대비 16%</div>
            </div>
          </div>

          <button 
            onClick={handleSubscribe}
            className="w-full bg-white text-black font-[900] text-[16px] py-[16px] rounded-[12px] flex items-center justify-center gap-2 active:scale-95 transition-transform"
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                <Check size={18} strokeWidth={3} />
                {selectedPlan === 'monthly' ? '월간 구독하기' : '연간 구독하기'}
              </>
            )}
          </button>
          <div className="text-center mt-4">
            <span className="text-[#555] text-[10px] block">자동 갱신되며 언제든 해지 가능합니다.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
