package com.example.app // TODO: 앱의 실제 패키지명으로 변경해주세요.

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.os.Message
import com.getcapacitor.BridgeActivity
import java.net.URISyntaxException

/**
 * 15GG 하이브리드 앱 WebView 최적화 클래스 (Capacitor BridgeActivity 확장)
 * - 쿠팡 파트너스 결제 전환율 방어 (intent:// 처리)
 * - 외부 앱 딥링크(카카오톡 오픈채팅 등) 및 마켓 Fallback 로직 연동
 */
class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Capacitor가 초기화한 웹뷰 객체 참조
        val webView: WebView = this.bridge.webView

        // 팝업 창(window.open 등) 지원을 위해 WebChromeClient 설정
        webView.settings.setSupportMultipleWindows(true)
        webView.settings.javaScriptCanOpenWindowsAutomatically = true

        webView.webChromeClient = object : WebChromeClient() {
            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                val newWebView = WebView(this@MainActivity)
                val transport = resultMsg?.obj as? WebView.WebViewTransport
                transport?.webView = newWebView
                resultMsg?.sendToTarget()
                return true
            }
        }

        // URL 로딩 제어 로직
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val url = request?.url?.toString() ?: return false

                // 1. intent:// 스킴 처리 (쿠팡, KCP 결제 모듈 등)
                if (url.startsWith("intent://")) {
                    try {
                        val intent = Intent.parseUri(url, Intent.URI_INTENT_SCHEME)
                        
                        // 앱이 설치되어 있는지 확인 후 실행
                        val existPackage = intent.resolveActivity(packageManager)
                        if (existPackage != null) {
                            startActivity(intent)
                        } else {
                            // 앱이 설치되어 있지 않은 경우 fallback_url 처리 또는 앱스토어로 이동
                            val fallbackUrl = intent.getStringExtra("browser_fallback_url")
                            if (fallbackUrl != null) {
                                view?.loadUrl(fallbackUrl)
                            } else {
                                val packageName = intent.`package`
                                if (packageName != null) {
                                    val marketIntent = Intent(Intent.ACTION_VIEW)
                                    marketIntent.data = Uri.parse("market://details?id=$packageName")
                                    startActivity(marketIntent)
                                }
                            }
                        }
                        return true
                    } catch (e: URISyntaxException) {
                        e.printStackTrace()
                    } catch (e: ActivityNotFoundException) {
                        e.printStackTrace()
                    }
                } 
                // 2. 외부 커스텀 스킴 처리 (카카오톡 오픈채팅 kakaotalk:// 등)
                else if (!url.startsWith("http://") && !url.startsWith("https://") && !url.startsWith("javascript:")) {
                    return try {
                        val intent = Intent.parseUri(url, Intent.URI_INTENT_SCHEME)
                        startActivity(intent)
                        true
                    } catch (e: Exception) {
                        e.printStackTrace()
                        false
                    }
                }
                
                // 3. 기본 http/https 링크는 웹뷰 내에서 처리, 혹은 Capacitor 라우팅
                return super.shouldOverrideUrlLoading(view, request)
            }
        }
    }
}
