import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bell } from 'lucide-react';
import { collection, query, where, orderBy, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';

export default function NotificationsView({ user, onBack, onNavigateToPost }: any) {
  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    
    // Fetch notifications directly from Firestore in real-time
    const q = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', user.uid),
      orderBy('createdAt', 'desc')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const notifs: any[] = [];
      snapshot.forEach((docSnap) => {
        notifs.push({ id: docSnap.id, ...docSnap.data() });
      });
      setNotifications(notifs);
    });
    
    return () => unsubscribe();
  }, [user]);

  const handleNotificationClick = async (notif: any) => {
    // Mark as read if not read
    if (!notif.isRead) {
      try {
        await updateDoc(doc(db, 'notifications', notif.id), { isRead: true });
      } catch (error) {
        console.error("Failed to mark notification as read", error);
      }
    }
    
    // Navigate based on type
    if (notif.type === 'comment' || notif.type === 'reply') {
      onNavigateToPost(notif.referenceId);
    }
  };

  const getRelativeTime = (timestamp: number) => {
    if (!timestamp) return '';
    const now = Date.now();
    const diff = Math.floor((now - timestamp) / 1000);
    if (diff < 60) return `${diff}초 전`;
    if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
    return `${Math.floor(diff / 86400)}일 전`;
  };

  return (
    <div className="flex flex-col min-h-screen pb-[60px] bg-black text-white">
      <div className="flex items-center px-4 h-14 border-b border-[#222] sticky top-0 bg-black/90 backdrop-blur-sm z-50">
        <button onClick={onBack} className="p-2 -ml-2 mr-2">
          <ArrowLeft size={24} />
        </button>
        <span className="text-xl font-bold font-['SUIT']">알림</span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 mt-20 text-center">
            <div className="w-16 h-16 rounded-full bg-[#111] flex items-center justify-center mb-4">
              <Bell size={32} className="text-[#666]" />
            </div>
            <p className="text-lg font-bold text-white mb-2">알림이 없습니다</p>
            <p className="text-[#888] text-sm">새로운 알림이 도착하면 여기에 표시됩니다.</p>
          </div>
        ) : (
          <div className="flex flex-col">
            {notifications.map((notif) => (
              <div 
                key={notif.id} 
                className={`flex gap-4 p-4 border-b border-[#222] cursor-pointer ${notif.isRead ? 'opacity-60' : 'bg-[#111]'}`}
                onClick={() => handleNotificationClick(notif)}
              >
                <div className="w-10 h-10 rounded-full bg-[#222] flex items-center justify-center shrink-0">
                  <Bell size={20} className={notif.isRead ? 'text-[#888]' : 'text-[#FF4E00]'} />
                </div>
                <div className="flex-1 flex flex-col justify-center">
                  <p className="text-[15px] leading-tight mb-1">
                    {notif.content}
                  </p>
                  <span className="text-xs text-[#666]">
                    {getRelativeTime(notif.createdAt)}
                  </span>
                </div>
                {!notif.isRead && (
                  <div className="w-2 h-2 rounded-full bg-[#FF4E00] self-center"></div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
