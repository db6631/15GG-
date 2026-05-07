import React, { useState } from 'react';
import { ArrowLeft, MessageSquare, ThumbsUp, User, CornerDownRight, X, Share2, Bookmark, AlertTriangle, Trash2, MoreVertical, ImageIcon } from 'lucide-react';
import { incrementLocalViewCount, sendFCMNotificationClientSide, addCommentOptimized, addReplyOptimized } from './firebaseOptimized';

// Placeholder for Server Access Token (Required for FCM v1 REST API)
const SERVER_ACCESS_TOKEN_PLACEHOLDER = 'ya29.c.c0...';

interface ReplyType {
  id: number | string;
  author: string;
  authorTier: string;
  time: string;
  content: string;
  likes: number;
  isLiked: boolean;
  isMine: boolean;
}

interface CommentType {
  id: number | string;
  author: string;
  authorTier: string;
  time: string;
  content: string;
  likes: number;
  isLiked: boolean;
  isMine: boolean;
  replies: ReplyType[];
}

export default function PostDetailView({ post, onToggleSave, onReport, onBack, user, onLogin, onLinkRiot, onNotify }: { post?: any, onToggleSave?: (id: number) => void, onReport?: (id: number) => void, onBack: () => void, user?: any, onLogin: () => void, onLinkRiot: (id: string) => void, onNotify?: (type: string, text: string, username?: string, postId?: number) => void }) {
  const [postLikes, setPostLikes] = useState(post?.likesCount || 12);
  const [postIsLiked, setPostIsLiked] = useState(false);
  const [sortOrder, setSortOrder] = useState<'recent' | 'popular'>('recent');
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [showRiotLinkModal, setShowRiotLinkModal] = useState(false);
  const [linkStep, setLinkStep] = useState<1 | 2>(1);
  const [isVerifying, setIsVerifying] = useState(false);
  const [riotIdInput, setRiotIdInput] = useState('');

  // 2. Firestore 조회수 서버비 폭탄 방어 (Distributed Counter/Local Batching)
  // 실제 Firestore 환경에서는 실시간 쓰기(updateDoc)를 하지 않고,
  // 로컬 Storage에 클릭/조회 기록을 쌓은 뒤 AppLifecycle(background 전환 시) 
  // 또는 로컬 타이머(예: 3분 배치)로 한 번에 서버와 동기화(Batch Update)합니다.
  React.useEffect(() => {
    if (!post) return;
    
    // 🔥 최적화된 로컬 조회수 캐시 증가 함수 호출
    incrementLocalViewCount(post.id.toString());
  }, [post]);

  const isMyPost = post?.isMine || false;
  const isScraped = post?.saved || false;

  const getTierIcon = (tier: string) => {
    const tierLower = tier.toLowerCase();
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

  const [comments, setComments] = useState<CommentType[]>([]);
  const [commentInput, setCommentInput] = useState('');
  const [replyingTo, setReplyingTo] = useState<number | string | null>(null);

  React.useEffect(() => {
    if (!post?.id) return;
    // Fetch comments for this post
    import('firebase/firestore').then(async ({ collection, query, where, orderBy, getDocs }) => {
      const { db } = await import('./firebase');
      try {
        const commentsQ = query(
          collection(db, 'comments'),
          where('postId', '==', post.id.toString()),
          orderBy('createdAt', 'asc')
        );
        const replyQ = query(
          collection(db, 'replies'),
          where('postId', '==', post.id.toString()),
          orderBy('createdAt', 'asc')
        );

        const [commentsSnap, repliesSnap] = await Promise.all([
          getDocs(commentsQ),
          getDocs(replyQ)
        ]);

        const loadedReplies = repliesSnap.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id as any,
            author: data.authorName,
            authorTier: data.authorTier,
            time: data.createdAt ? new Date(data.createdAt).toLocaleTimeString() : '방금 전',
            content: data.content,
            likes: data.likes || 0,
            isLiked: false,
            isMine: data.authorUid === ((window as any).__CURRENT_UID__ || user?.uid),
            commentId: data.commentId
          };
        });

        const loadedComments = commentsSnap.docs.map(doc => {
           const data = doc.data();
           return {
             id: doc.id as any,
             author: data.authorName,
             authorTier: data.authorTier,
             time: data.createdAt ? new Date(data.createdAt).toLocaleTimeString() : '방금 전',
             content: data.content,
             likes: data.likes || 0,
             isLiked: false,
             isMine: data.authorUid === ((window as any).__CURRENT_UID__ || user?.uid),
             replies: loadedReplies.filter((r: any) => r.commentId === doc.id)
           };
        });

        setComments(loadedComments);
      } catch (e) {
        console.error("Failed to load comments:", e);
      }
    });

  }, [post?.id, user?.uid]);

  const handlePostLike = () => {
    setPostLikes(prev => postIsLiked ? prev - 1 : prev + 1);
    setPostIsLiked(!postIsLiked);
  };

  const handleCommentLike = (commentId: number | string) => {
    setComments(prev => prev.map(c => {
      if (c.id === commentId) {
        return {
          ...c,
          isLiked: !c.isLiked,
          likes: c.isLiked ? c.likes - 1 : c.likes + 1
        };
      }
      return c;
    }));
  };

  const handleReplyLike = (commentId: number | string, replyId: number | string) => {
    setComments(prev => prev.map(c => {
      if (c.id === commentId) {
        return {
          ...c,
          replies: c.replies.map(r => {
             if (r.id === replyId) {
                return { ...r, isLiked: !r.isLiked, likes: r.isLiked ? r.likes - 1 : r.likes + 1 };
             }
             return r;
          })
        };
      }
      return c;
    }));
  };

  const handleDeleteComment = (commentId: number | string, replyId?: number | string) => {
    if (!window.confirm('정말 삭제하시겠습니까?')) return;
    
    setComments(prev => {
      if (replyId) {
        return prev.map(c => {
          if (c.id === commentId) {
            return { ...c, replies: c.replies.filter(r => r.id !== replyId) };
          }
          return c;
        });
      }
      return prev.filter(c => c.id !== commentId);
    });
  };

  const handleSubmit = async () => {
    if (!commentInput.trim()) return;

    const authorUid = (window as any).__CURRENT_UID__ || 'test_uid';
    const authorName = user?.riotId || user?.email?.split('@')[0] || '익명';
    const authorTier = user?.tier || 'UNRANKED';

    if (replyingTo) {
        addReplyOptimized(post?.id.toString(), replyingTo.toString(), {
           authorName,
           authorTier,
           content: commentInput
        }, authorUid).then(newReply => {
           setComments(prev => prev.map(c => {
             if (c.id === replyingTo) {
                // Notify the comment author
                if (onNotify && c.author !== '나(익명)') {
                  onNotify('reply', `내 댓글에 새로운 답글이 달렸습니다: "${commentInput.substring(0, 20)}${commentInput.length > 20 ? '...' : ''}"`, c.author, post?.id);
                  sendFCMNotificationClientSide('MOCK_TEST_TOKEN', '새로운 답글', '내 댓글에 새로운 답글이 달렸습니다.', SERVER_ACCESS_TOKEN_PLACEHOLDER);
                }
                return {
                   ...c,
                   replies: [...c.replies, newReply]
                };
             }
             return c;
          }));
        }).catch(err => {
           console.error(err);
           alert('답글 등록에 실패했습니다.');
        });
    } else {
        addCommentOptimized(post?.id.toString(), {
           authorName,
           authorTier,
           content: commentInput
        }, authorUid).then(newComment => {
           // Notify the post author
           if (onNotify && post && post.authorName !== '나') {
             onNotify('comment', `내 게시글 '${post.title.substring(0, 15)}...'에 새로운 댓글이 달렸습니다.`, post.authorName, post.id);
             sendFCMNotificationClientSide('MOCK_TEST_TOKEN', '새로운 댓글', '내 게시글에 새로운 댓글이 달렸습니다.', SERVER_ACCESS_TOKEN_PLACEHOLDER);
           }
           setComments(prev => [...prev, newComment]);
        }).catch(err => {
           console.error(err);
           alert('댓글 등록에 실패했습니다.');
        });
    }
    setCommentInput('');
    setReplyingTo(null);
  };

  const toggleScrap = () => {
    if (onToggleSave && post) {
      onToggleSave(post.id);
      if (!isScraped) {
        // Mocking Firebase Firestore bookmark
        alert("Firebase Firestore 유저 문서 'bookmarks' 배열에 해당 포스트 ID가 추가되었습니다.");
      } else {
        alert("Firebase Firestore 유저 문서 'bookmarks' 배열에서 해당 포스트 ID가 삭제되었습니다.");
      }
    }
  };
  const getTotalCommentCount = () => {
     return comments.reduce((acc, current) => acc + 1 + current.replies.length, 0);
  };

  const handleShare = async () => {
    const title = post?.title || '게시글 제목';
    const content = post?.content || '본문입니다.';
    const link = 'https://play.google.com/store/apps/details?id=com.fifteengg.app';
    const shareText = `[15GG] ${title}\n${content.substring(0, 50)}${content.length > 50 ? '...' : ''}\n\n더 많은 롤 전적과 커뮤니티 반응을 보려면?\n👉 15GG 앱 다운로드: ${link}`;

    if (navigator.share) {
      try {
        await navigator.share({
          text: shareText
        });
      } catch (e) {
        console.log('Share error', e);
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareText);
        alert("공유 텍스트가 클립보드에 복사되었습니다.");
      } catch (e) {
        alert("이 환경에서는 공유가 지원되지 않습니다.");
      }
    }
  };

  const handleDeletePost = () => {
    if (window.confirm('정말 이 게시글을 삭제하시겠습니까?')) {
      alert('게시글이 삭제되었습니다.');
      onBack();
    }
  };

  const sortedComments = [...comments].sort((a, b) => {
    if (sortOrder === 'popular') {
      return b.likes - a.likes;
    }
    return 0; // Default remains order of insertion for "recent" in our mock setup
  });

  return (
    <div className="flex flex-col h-full bg-[#050505] animate-in slide-in-from-right-4 duration-300 overflow-y-auto relative">
      <div className="flex items-center justify-between p-[20px] bg-[#121212]/90 backdrop-blur sticky top-0 z-20 shrink-0 border-b border-[#222]">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-1 -ml-1 text-[#666] active:text-white transition-colors">
            <ArrowLeft size={24} />
          </button>
          <h2 className="text-[18px] font-bold text-white tracking-tight">커뮤니티 상세</h2>
        </div>
        {isMyPost && (
          <button onClick={handleDeletePost} className="p-1 text-[#ff4e00] hover:text-[#ff7b40] transition-colors">
            <Trash2 size={20} />
          </button>
        )}
      </div>

      <div className="p-4 pt-6 pb-28">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-[40px] h-[40px] rounded-full bg-[#333] flex items-center justify-center ring-1 ring-[#444] text-[18px] select-none shadow-inner text-white overflow-hidden">
             {post?.authorName ? post.authorName.charAt(0).toUpperCase() : <User size={20} />}
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              {getTierIcon(post?.authorTier || 'Unranked')}
              <p className="text-white font-bold text-[14px]">{post?.authorName || '작성자'}</p>
            </div>
            <p className="text-[#666] text-[12px] mt-0.5">{post?.time || '방금 전'} · 조회 {post?.views || 0}</p>
          </div>
        </div>

        <h3 className="text-[18px] font-bold text-white mb-4 leading-tight">{post?.title || '게시글 제목'}</h3>
        
        {post?.thumbnailUrl && (
          <div className="w-full h-[200px] bg-[#1A1A1A] rounded-[12px] border border-[#222] mb-4 overflow-hidden relative">
             <img src={post.thumbnailUrl} alt="post media" className="w-full h-full object-cover" />
             <div className="absolute top-2 right-2 bg-black/70 px-2 py-0.5 rounded text-[10px] font-bold text-white backdrop-blur">
               1 / 1
             </div>
          </div>
        )}

        <div className="text-[#ccc] text-[15px] leading-relaxed mb-6 whitespace-pre-wrap">
          {post?.content || '본문 내용이 없습니다.'}
        </div>

        {/* 하단 Action Bar */}
        <div className="flex items-center justify-between py-3 border-t border-[#222] mb-6">
          <div className="flex items-center gap-4">
            <button 
              onClick={handlePostLike}
              className={`flex items-center gap-1.5 transition-colors ${postIsLiked ? 'text-[#ff4e00]' : 'text-[#888] hover:text-white'}`}
            >
              <ThumbsUp size={18} fill={postIsLiked ? 'currentColor' : 'none'} />
              <span className="text-[14px] font-medium">{postLikes}</span>
            </button>
            <div className="flex items-center gap-1.5 text-[#888]">
              <MessageSquare size={18} />
              <span className="text-[14px] font-medium">{getTotalCommentCount()}</span>
            </div>
          </div>
          <div className="flex items-center gap-4 text-[#888]">
            <button onClick={toggleScrap} className={`hover:text-white transition-colors ${isScraped ? 'text-[#00A3FF]' : ''}`}>
              <Bookmark size={18} fill={isScraped ? 'currentColor' : 'none'} />
            </button>
            <button onClick={handleShare} className="hover:text-white transition-colors">
              <Share2 size={18} />
            </button>
            <button onClick={() => setShowReportModal(true)} className="hover:text-[#ff4e00] transition-colors">
              <AlertTriangle size={18} />
            </button>
          </div>
        </div>

        {/* Report Modal */}
        {showReportModal && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            <div className="bg-[#1A1A1A] w-full max-w-sm rounded-[16px] p-5 shadow-2xl animate-in zoom-in-95 align-middle">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-[18px]">게시글 신고</h3>
                <button onClick={() => setShowReportModal(false)} className="text-[#888] active:text-white"><X size={20}/></button>
              </div>
              <p className="text-[12px] text-[#A0A0A0] mb-4">
                이 게시글을 신고하시겠습니까? 허위 신고 시, 이용약관에 따라 계정 정지 등 불이익을 받을 수 있습니다.
              </p>
              
              <div className="flex flex-col gap-2 mb-6">
                {['욕설/비방', '스팸/홍보', '음란물', '기타 (직접 작성)'].map(reason => (
                  <label key={reason} className="flex items-center gap-3 p-3 bg-[#222] rounded-[8px] cursor-pointer active:bg-[#333] transition-colors">
                    <input 
                      type="radio" 
                      name="reportReason" 
                      value={reason} 
                      checked={reportReason === reason} 
                      onChange={(e) => setReportReason(e.target.value)} 
                      className="accent-[#FF4E00]"
                    />
                    <span className="text-[14px]">{reason}</span>
                  </label>
                ))}
              </div>

              <button 
                onClick={() => {
                  if (!reportReason) {
                    alert('신고사유를 선택해주세요.');
                    return;
                  }
                  if (onReport && post) onReport(post.id);
                  alert('신고가 접수되었습니다.');
                  setShowReportModal(false);
                  setReportReason('');
                }}
                className={`w-full py-[14px] rounded-[8px] font-bold text-[14px] transition-colors ${reportReason ? 'bg-[#FF4E00] text-white active:bg-[#CC3E00]' : 'bg-[#333] text-[#888] cursor-not-allowed'}`}
                disabled={!reportReason}
              >
                신고 제출
              </button>
            </div>
          </div>
        )}

        {/* 디테일 뷰 하단 네이티브 광고 (댓글 시작 직전) */}
        <div className="w-full bg-[#1A1A1A] border-y border-[#222] p-[16px] mb-6 cursor-pointer relative" onClick={() => window.open('https://coupang.com', '_blank')}>
           <div className="absolute top-[16px] right-[16px] border border-[#666] text-[#888] text-[9px] px-[4px] py-[1px] rounded-[3px] font-bold">AD</div>
           <div className="flex justify-between items-start gap-[12px] mb-[12px] pr-[30px]">
             <h3 className="font-[600] text-[15px] text-[#E0E0E0] leading-snug tracking-[-0.3px] flex-1 line-clamp-2">
                [스폰서] 승률을 높이는 최적의 게이밍 장비 세트 무료 체험!
             </h3>
             <div className="w-[50px] h-[50px] rounded-[8px] bg-[#222] border border-[#333] flex items-center justify-center shrink-0 overflow-hidden">
               <span className="text-[20px]">🖱️</span>
             </div>
           </div>
           <div className="flex items-center justify-between mt-auto">
             <div className="flex items-center gap-[6px] text-[12px] text-[#A0A0A0]">
               {getTierIcon('Challenger')}
               <span className="font-medium text-[#C0C0C0] truncate">15GG 파트너스</span>
             </div>
           </div>
        </div>

        {/* Comments Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-white font-bold text-[15px]">댓글 {getTotalCommentCount()}</h4>
            <div className="flex items-center gap-2 text-[12px] font-medium">
              <button 
                onClick={() => setSortOrder('recent')}
                className={`transition-colors flex items-center ${sortOrder === 'recent' ? 'text-white font-bold' : 'text-[#666] hover:text-[#aaa]'}`}
              >
                등록순
              </button>
              <span className="text-[#444]">|</span>
              <button 
                onClick={() => setSortOrder('popular')}
                className={`transition-colors flex items-center ${sortOrder === 'popular' ? 'text-white font-bold' : 'text-[#666] hover:text-[#aaa]'}`}
              >
                추천순
              </button>
            </div>
          </div>
          
          <div className="space-y-3">
            {sortedComments.map(c => (
              <div key={c.id} className="bg-[#1A1A1A] p-4 rounded-[12px] border border-[#282828] flex flex-col gap-2">
                <div className="flex items-start justify-between mb-1">
                  <div className="flex items-center gap-2">
                    {getTierIcon(c.authorTier)}
                    <span className="text-[#E0E0E0] text-[13px] font-bold">{c.author}</span>
                    <span className="text-[#666] text-[11px] font-medium">{c.time}</span>
                  </div>
                  {c.isMine ? (
                    <button onClick={() => handleDeleteComment(c.id)} className="text-[#666] hover:text-[#ff4e00] p-1 transition-colors"><X size={14}/></button>
                  ) : (
                    <button className="text-[#444] p-1"><MoreVertical size={14}/></button>
                  )}
                </div>
                <p className="text-[#EEE] text-[13px] leading-relaxed pl-[24px]">
                  {c.content}
                </p>
                <div className="flex items-center gap-4 pl-[24px] mt-1 text-[#888]">
                   <button 
                      onClick={() => handleCommentLike(c.id)}
                      className={`flex items-center gap-1 ${c.isLiked ? 'text-[#ff4e00]' : ''} hover:text-white transition-colors`}
                   >
                      <ThumbsUp size={12} fill={c.isLiked ? 'currentColor' : 'none'}/>
                      <span className="text-[11px] font-bold">{c.likes}</span>
                   </button>
                   <button 
                      onClick={() => setReplyingTo(c.id)}
                      className="hover:text-white text-[11px] font-bold transition-colors"
                   >
                      답글 달기
                   </button>
                </div>

                {/* 대댓글 영역 */}
                {c.replies.length > 0 && (
                   <div className="mt-3 space-y-3 pt-3 border-t border-[#333] pl-[24px]">
                      {c.replies.map(r => (
                         <div key={r.id} className="flex flex-col gap-1.5">
                             <div className="flex items-center justify-between">
                               <div className="flex items-center gap-2">
                                 <CornerDownRight size={12} className="text-[#666] shrink-0" />
                                 {getTierIcon(r.authorTier)}
                                 <span className="text-[#E0E0E0] text-[12px] font-bold">{r.author}</span>
                                 <span className="text-[#666] text-[11px] font-medium">{r.time}</span>
                               </div>
                               {r.isMine ? (
                                 <button onClick={() => handleDeleteComment(c.id, r.id)} className="text-[#666] hover:text-[#ff4e00] p-1 transition-colors"><X size={12}/></button>
                               ) : (
                                 <button className="text-[#444] p-1"><MoreVertical size={12}/></button>
                               )}
                             </div>
                             <p className="text-[#CCC] text-[12px] leading-relaxed pl-[42px]">
                                {r.content}
                             </p>
                             <div className="flex items-center gap-4 pl-[42px] mt-0.5 text-[#888]">
                               <button 
                                  onClick={() => handleReplyLike(c.id, r.id)}
                                  className={`flex items-center gap-1 ${r.isLiked ? 'text-[#ff4e00]' : ''} hover:text-white transition-colors`}
                               >
                                  <ThumbsUp size={10} fill={r.isLiked ? 'currentColor' : 'none'}/>
                                  <span className="text-[10px] font-bold">{r.likes}</span>
                               </button>
                               <button 
                                  onClick={() => setReplyingTo(c.id)}
                                  className="hover:text-white text-[10px] font-bold transition-colors"
                               >
                                  답글 달기
                               </button>
                            </div>
                         </div>
                      ))}
                   </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 댓글 입력창 */}
      <div className="fixed bottom-0 left-0 w-full bg-[#121212]/95 backdrop-blur border-t border-[#282828] p-3 flex flex-col gap-2 z-30 pb-safe">
         {replyingTo !== null && (
            <div className="flex items-center justify-between text-[11px] text-[#00A3FF] bg-[#00A3FF]/10 px-3 py-1.5 rounded-[6px] mb-1">
               <span className="font-bold">{comments.find(c => c.id === replyingTo)?.author}님에게 답글 남기는 중</span>
               <button onClick={() => setReplyingTo(null)} className="p-1 active:scale-95"><X size={12} /></button>
            </div>
         )}
         <div className="flex items-center gap-2 relative">
            <button className="p-2.5 text-[#888] hover:text-white bg-[#1A1A1A] rounded-full shrink-0 outline-none active:scale-95 transition-transform" onClick={() => {
               if (!user) { onLogin(); return; }
               if (!user.riotId) { setShowRiotLinkModal(true); return; }
               alert("이미지 첨부 창이 열립니다.");
            }}>
              <ImageIcon size={18} />
            </button>
            <input 
               type="text" 
               value={commentInput}
               onChange={(e) => setCommentInput(e.target.value)}
               onClick={() => {
                  if (!user) {
                     onLogin();
                     return;
                  }
                  if (!user.riotId) {
                     setShowRiotLinkModal(true);
                     return;
                  }
               }}
               readOnly={!user || !user.riotId}
               placeholder="명예로운 댓글을 남겨주세요."
               className="flex-1 bg-[#1A1A1A] border border-[#282828] rounded-[24px] px-4 py-3 text-[13px] font-medium text-white focus:outline-none focus:border-[#444] transition-colors"
               onKeyDown={(e) => {
                  if(e.key === 'Enter') handleSubmit();
               }}
            />
            <button 
               onClick={handleSubmit}
               disabled={!commentInput.trim() || !user || !user.riotId}
               className={`absolute right-1.5 px-3.5 py-2 rounded-[20px] text-[13px] font-bold transition-all ${commentInput.trim() && user && user.riotId ? 'bg-[#00A3FF] text-white shadow-[0_2px_10px_rgba(0,163,255,0.3)] active:scale-95' : 'bg-[#333] text-[#666] cursor-not-allowed'}`}
            >
               등록
            </button>
         </div>
      </div>

      {/* Riot ID Link Modal */}
      {showRiotLinkModal && (
        <div className="fixed inset-0 bg-black/80 z-50 flex flex-col justify-center px-4">
          <div className="bg-[#1A1A1A] rounded-[16px] p-[24px] shadow-xl animate-in fade-in zoom-in-95 align-middle w-full max-w-sm mx-auto border border-[#333]">
            <div className="flex justify-between items-center mb-[20px]">
              <h2 className="text-[18px] font-bold text-white tracking-tight">Riot 계정 연동</h2>
              <button onClick={() => setShowRiotLinkModal(false)} className="p-2 -mr-2 text-[#888] active:text-white transition-colors"><X size={20}/></button>
            </div>
            
            <p className="text-[14px] text-[#A0A0A0] mb-[24px] leading-relaxed">
              댓글 작성을 위해 <strong>Riot Sign-On</strong> (공식 OAuth 2.0 API)을 통한 소환사 계정 연동이 필요합니다.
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
                  setShowRiotLinkModal(false);
                  alert('Riot Sign-On으로 계정이 연동되었습니다!');
                } catch (error: any) {
                  console.error('Riot Login failed:', error);
                  if (error.code === 'auth/operation-not-allowed' || error.code === 'auth/operation-not-supported-in-this-environment' || error.code === 'auth/unauthorized-domain' || error.message.includes('identity provider')) {
                    const manualId = prompt('Riot Sign-On이 설정되지 않았습니다 (Firebase Console 연동 필요).\n임시로 연동할 Riot ID를 입력해주세요 (예: Hide on bush#KR1):');
                    if (manualId && manualId.includes('#')) {
                      onLinkRiot(manualId);
                      setShowRiotLinkModal(false);
                      alert('임시 Riot ID로 연동되었습니다!');
                    } else if (manualId) {
                      alert('올바른 형식(태그 포함)으로 입력해주세요.');
                    }
                  } else {
                    alert('로그인에 실패했습니다: ' + error.message);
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
              인증 시 라이엇 소환사 계정과 티어 정보만 연동됩니다.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
