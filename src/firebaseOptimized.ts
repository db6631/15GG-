import { collection, query, orderBy, limit, getDocs, startAfter, Timestamp, doc, updateDoc, increment, setDoc } from 'firebase/firestore';
import { db } from './firebase';

// Helper to generate a random valid ID for Firestore
function generateId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let autoId = '';
  for (let i = 0; i < 20; i++) {
    autoId += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return autoId;
}

export async function addPostOptimized(postData: any, uid: string) {
    try {
        const customId = generateId();
        const postRef = doc(db, 'posts', customId);
        
        const newPost = {
            authorUid: uid,
            authorName: postData.authorName || '익명',
            authorTier: postData.authorTier || 'UNRANKED',
            title: postData.title,
            content: postData.content,
            type: postData.type || 'free',
            report_count: 0,
            blinded: false,
            created_at: Date.now(),
            view_count: 0,
            imageUrl: postData.imageUrl || null, // Optional according to rules update block, but we leave it out of creation strictly if rules don't mandate it in keys().hasAll(). But wait, the schema requires EXACT match in create?
        };

        // remove optional properties if rules require EXACT length
        if (newPost.imageUrl === null) {
            delete newPost.imageUrl;
        }

        await setDoc(postRef, newPost);
        return {
            id: customId,
            ...newPost,
            // UI helper mapping so app doesn't break
            views: 0,
            likesCount: 0,
            commentsCount: 0,
            reports: 0,
            saved: false,
            time: '방금 전'
        };
    } catch (e) {
        console.error('Failed to add post:', e);
        throw e;
    }
}

export async function addCommentOptimized(postId: string, commentData: any, uid: string) {
    try {
        const customId = generateId();
        const commentRef = doc(db, 'comments', customId);
        
        const newComment = {
            postId: postId,
            authorUid: uid,
            authorName: commentData.authorName || '익명',
            authorTier: commentData.authorTier || 'UNRANKED',
            content: commentData.content,
            report_count: 0,
            blinded: false,
            createdAt: Date.now()
        };

        await setDoc(commentRef, newComment);
        return {
            id: customId,
            ...newComment,
            author: newComment.authorName,
            time: '방금 전',
            likes: 0,
            isLiked: false,
            isMine: true,
            replies: []
        };
    } catch (e) {
        console.error('Failed to add comment:', e);
        throw e;
    }
}

export async function addReplyOptimized(postId: string, commentId: string, replyData: any, uid: string) {
    try {
        const customId = generateId();
        const replyRef = doc(db, 'replies', customId);
        
        const newReply = {
            postId: postId,
            commentId: commentId.toString(),
            authorUid: uid,
            authorName: replyData.authorName || '익명',
            authorTier: replyData.authorTier || 'UNRANKED',
            content: replyData.content,
            report_count: 0,
            blinded: false,
            createdAt: Date.now()
        };

        await setDoc(replyRef, newReply);
        return {
            id: customId,
            ...newReply,
            author: newReply.authorName,
            time: '방금 전',
            likes: 0,
            isLiked: false,
            isMine: true
        };
    } catch (e) {
        console.error('Failed to add reply:', e);
        throw e;
    }
}

export async function fetchOptimizedPosts(lastVisibleDoc: any = null, fetchLimit: number = 10) {
    try {
        let q = query(
            collection(db, 'posts'),
            orderBy('created_at', 'desc'),
            limit(fetchLimit)
        );

        if (lastVisibleDoc) {
            q = query(q, startAfter(lastVisibleDoc));
        }

        // Use 1-time getDocs instead of onSnapshot to prevent continuous read charges
        const querySnapshot = await getDocs(q);
        
        const loadedPosts = querySnapshot.docs.map(docSnapshot => {
            const data = docSnapshot.data();
            return {
                id: docSnapshot.id,
                ...data,
                views: data.view_count || 0,
                likesCount: data.likesCount || 0,
                commentsCount: data.commentsCount || 0,
                reports: data.report_count || 0,
                isMine: data.authorUid === (window as any).__CURRENT_UID__, // We can't strictly know isMine here without auth, will handle in component
                saved: false,
                time: data.created_at ? new Date(data.created_at).toLocaleTimeString() : '방금 전'
            };
        });

        const lastDoc = querySnapshot.docs[querySnapshot.docs.length - 1];

        return { posts: loadedPosts, lastDoc };
    } catch (e) {
        console.error('Failed to fetch posts:', e);
        throw e;
    }
}

// Local cache for view counts to avoid spamming Firestore Writes
let viewCache: Record<string, number> = {};

export function incrementLocalViewCount(postId: string) {
    if (!viewCache[postId]) {
        viewCache[postId] = 0;
    }
    viewCache[postId] += 1;
}

// Flush views on visibility change (background/close) or unmount
export async function flushViewCounts() {
    const changes = { ...viewCache };
    viewCache = {}; // Reset cache early
    
    for (const postId in changes) {
        if (changes[postId] > 0) {
            try {
                const postRef = doc(db, 'posts', postId);
                await updateDoc(postRef, {
                    view_count: increment(changes[postId])
                });
            } catch (e) {
                console.error('Failed to flush view counts:', e);
            }
        }
    }
}

// FCM Notification (Client-side trigger without Cloud Functions)
// NOTE: This targets the FCM HTTP v1 API. Typically requires an OAuth2 token.
// In a true "No Cloud Function" setup, we must securely obtain the token. 
// For this demo as requested (direct client-side fetch), we assume a token exchange.
export async function sendFCMNotificationClientSide(targetFcmToken: string, title: string, body: string, serverAccessToken: string) {
    try {
        const response = await fetch('https://fcm.googleapis.com/v1/projects/gen-lang-client-0662520250/messages:send', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer \${serverAccessToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: {
                    token: targetFcmToken,
                    notification: {
                        title: title,
                        body: body
                    },
                    data: {
                        click_action: "FLUTTER_NOTIFICATION_CLICK"
                    }
                }
            })
        });
        
        if (!response.ok) {
            const err = await response.json();
            throw new Error('FCM 전송 실패: ' + JSON.stringify(err));
        }
        
        return await response.json();
    } catch (e) {
        console.error('Client-side FCM error:', e);
    }
}
