import React from 'react';
import { ArrowLeft, Bell, Lock, UserX, ShieldCheck, Zap, Headphones, ChevronRight, Info } from 'lucide-react';

export default function SettingsView({ title, onBack, user, onLogin, onTestLogin }: any) {
  const isSettings = title.includes('설정') || title.includes('공지사항');

  const SettingItem = ({ icon, label, onClick }: any) => (
    <div onClick={onClick} className="flex items-center justify-between p-4 bg-[#121212] border-b border-[#222] active:bg-[#1A1A1A] transition-colors cursor-pointer">
      <div className="flex items-center gap-3">
        {icon}
        <span className="text-[15px] font-[500] text-white">{label}</span>
      </div>
      <ChevronRight size={18} className="text-[#666]" />
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-[#050505] animate-in slide-in-from-right-4 duration-300 overflow-y-auto">
      <div className="flex items-center gap-3 p-[20px] bg-[#121212]/90 backdrop-blur sticky top-0 z-10 shrink-0 border-b border-[#222]">
        <button onClick={onBack} className="p-1 -ml-1 text-[#666] active:text-white transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h2 className="text-[18px] font-bold text-white tracking-tight">{title}</h2>
      </div>

      <div className="p-4 flex-1 pb-20">
        <div className="rounded-[16px] overflow-hidden border border-[#222] shadow-sm mb-6">
          {isSettings ? (
            <>
              <SettingItem icon={<Bell size={20} className="text-[#888]" />} label="알림 설정" />
              <SettingItem icon={<Lock size={20} className="text-[#888]" />} label="개인정보 처리방침" />
              <SettingItem icon={<UserX size={20} className="text-[#FF4E00]" />} label="회원 탈퇴" />
              {!user && <SettingItem icon={<Zap size={20} className="text-[#FEE500]" />} label="카카오 로그인" onClick={onLogin} />}
              {!user && <SettingItem icon={<Zap size={20} className="text-[#00A3FF]" />} label="테스트계정 로그인" onClick={onTestLogin} />}
            </>
          ) : (
            // FAQ & Report
            <>
              <SettingItem icon={<ShieldCheck size={20} className="text-[#00A3FF]" />} label="트롤러 자동 신고" />
              <SettingItem icon={<Headphones size={20} className="text-[#888]" />} label="1:1 문의 / 고객센터" />
              <div className="p-4 bg-[#121212] border-t border-[#222]">
                <h3 className="text-[#888] text-[13px] font-bold mb-3">자주 묻는 질문 (FAQ)</h3>
                <div className="space-y-4">
                  <div className="bg-[#1A1A1A] p-3 rounded-[8px]">
                    <p className="text-[14px] text-white font-bold mb-1">Q. 듀오 매칭 기준은 어떻게 되나요?</p>
                    <p className="text-[13px] text-[#888]">15GG의 독자적인 매칭 알고리즘을 통해 최근 전적, 선호 포지션, 플레이 시간대를 고려하여 최적의 듀오를 찾아드립니다.</p>
                  </div>
                  <div className="bg-[#1A1A1A] p-3 rounded-[8px]">
                    <p className="text-[14px] text-white font-bold mb-1">Q. AI 패배 분석 리포트는 무료인가요?</p>
                    <p className="text-[13px] text-[#888]">기본 분석은 무료로 제공되며, 심층 디테일 분석(PRO)은 프리미엄 멤버십 가입 시 열람 가능합니다.</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
        
        {isSettings && (
          <div className="mt-[30px] p-[16px] border border-[#222] rounded-[12px] bg-[#121212]">
             <div className="flex items-center gap-[6px] mb-[12px]">
               <Info size={16} className="text-[#666]" />
               <span className="text-[12px] font-[800] text-[#888]">법적 고지 (Legal Note)</span>
             </div>
             <p className="text-[11px] text-[#666] leading-relaxed break-keep">
               15GG isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
             </p>
          </div>
        )}
      </div>
    </div>
  );
}
