import React, { useEffect } from 'react';

export default function AdComponent({ slotId, className = "my-4" }: { slotId?: string, className?: string }) {
  useEffect(() => {
    try {
      // @ts-ignore
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (e) {
      console.error("AdSense script error", e);
    }
  }, []);

  const admobId = import.meta.env.VITE_ADMOB_BANNER_ID || slotId;

  // If no Ad ID is provided and we are not in development testing, we might want to hide it
  // But for the sake of the structural requirement, we render the AdSense block.

  return (
    <div className={`w-full flex justify-center bg-[#1A1A1A]/80 border border-white/5 rounded-lg overflow-hidden py-2 ${className}`}>
      {admobId ? (
        <ins className="adsbygoogle"
             style={{ display: "block", minWidth: "300px", minHeight: "50px" }}
             data-ad-client="ca-pub-1234567890" /* Replace with real publisher ID from env if needed */
             data-ad-slot={admobId}
             data-ad-format="auto"
             data-full-width-responsive="true"></ins>
      ) : (
        <div className="w-full text-center text-[#666] text-[12px] py-2">
          [광고 영역] 실제 운영 시 여기에 광고가 송출됩니다.
        </div>
      )}
    </div>
  );
}
