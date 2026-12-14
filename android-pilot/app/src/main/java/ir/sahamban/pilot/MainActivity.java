package ir.sahamban.pilot;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Bundle;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.InputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.Set;

/**
 * HTTPS WebView shell for the public PWA.
 * Native file export is a narrowly scoped, main-frame-only WebMessageListener;
 * no general-purpose JavaScript interface or filesystem permission is exposed.
 */
public final class MainActivity extends Activity {
    private static final String START_URL = BuildConfig.SAHMINO_START_URL;
    private static final int PICK_FILE = 3040;
    private static final int CREATE_BACKUP_FILE = 3041;
    private static final int MAX_BACKUP_BYTES = 256 * 1024;
    private static final String BACKUP_FILENAME_REGEX = "sahamban-local-backup-v1-[0-9]{8}T[0-9]{6}Z\\.json";
    private static final Set<String> BACKUP_KEYS = new HashSet<>(Arrays.asList(
        "sahamban-broker-holdings-v1",
        "sahamban-broker-holdings-v1-previous",
        "sahamban-portfolio-local-v1",
        "sahamban-v1",
        "sahamban-watchlist-v6"
    ));

    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;
    private byte[] pendingBackupBytes;
    private JavaScriptReplyProxy pendingBackupReply;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        webView = new WebView(this);
        android.widget.LinearLayout layout = new android.widget.LinearLayout(this);
        layout.setOrientation(android.widget.LinearLayout.VERTICAL);
        if (!BuildConfig.SAHMINO_LEARNING_PILOT) {
            android.widget.Button probe = new android.widget.Button(this);
            probe.setText("آزمون مستقیم کدال رسمی");
            probe.setOnClickListener(v -> runCodalProbe(probe));
            layout.addView(probe);
        }
        layout.addView(webView, new android.widget.LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(layout);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true); // Required by the existing PWA.
        settings.setDomStorageEnabled(true); // Separate from Chrome's local storage.
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSafeBrowsingEnabled(true);

        if (!BuildConfig.SAHMINO_LEARNING_PILOT) {
            installBackupMessageListener();
            installCodalMessageListener();
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                WebResourceResponse local = interceptLearningPilotAsset(request);
                return local != null ? local : super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                Uri target = request.getUrl();
                if (TrustedNavigation.isInternal(target.toString())) return false;
                // Never execute intent:, javascript:, file:, data:, or cleartext links.
                if ("https".equalsIgnoreCase(target.getScheme())) {
                    Intent browser = new Intent(Intent.ACTION_VIEW, target);
                    browser.addCategory(Intent.CATEGORY_BROWSABLE);
                    try {
                        startActivity(browser);
                    } catch (ActivityNotFoundException ignored) {
                        // Deny navigation if no browser is installed.
                    }
                }
                return true;
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                handler.cancel(); // Never bypass invalid TLS certificates.
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                picker.addCategory(Intent.CATEGORY_OPENABLE);
                picker.setType("*/*"); // PWA validates imported file content itself.
                try {
                    startActivityForResult(picker, PICK_FILE);
                } catch (ActivityNotFoundException ignored) {
                    fileCallback.onReceiveValue(null);
                    fileCallback = null;
                }
                return true;
            }
        });
        webView.loadUrl(START_URL);
    }

    private WebResourceResponse interceptLearningPilotAsset(WebResourceRequest request) {
        if (!BuildConfig.SAHMINO_LEARNING_PILOT ||
            !"GET".equalsIgnoreCase(request.getMethod())) return null;
        Uri target = request.getUrl();
        if (!"https".equalsIgnoreCase(target.getScheme()) ||
            !"raminhashemi1.github.io".equalsIgnoreCase(target.getHost()) ||
            (target.getPort() != -1 && target.getPort() != 443) ||
            target.getUserInfo() != null) return null;

        String path = target.getPath();
        String assetName;
        String mimeType;
        if ("/sahamban/".equals(path) || "/sahamban/index.html".equals(path)) {
            if (!request.isForMainFrame()) return null;
            assetName = "learning-pilot/index.html";
            mimeType = "text/html";
        } else if ("/sahamban/learning-v128.js".equals(path)) {
            if (request.isForMainFrame()) return null;
            assetName = "learning-pilot/learning-v128.js";
            mimeType = "application/javascript";
        } else if ("/sahamban/app.js".equals(path)) {
            if (request.isForMainFrame()) return null;
            assetName = "learning-pilot/app.js";
            mimeType = "application/javascript";
        } else if ("/sahamban/sw.js".equals(path)) {
            // This side-by-side APK tests the pinned education code, not PWA cache deployment.
            return learningPilotNotFound();
        } else {
            return null;
        }

        try {
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            headers.put("X-Content-Type-Options", "nosniff");
            return new WebResourceResponse(
                mimeType, "UTF-8", 200, "OK", headers, getAssets().open(assetName));
        } catch (IOException error) {
            return learningPilotNotFound();
        }
    }

    private WebResourceResponse learningPilotNotFound() {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        return new WebResourceResponse(
            "text/plain", "UTF-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
    }

    private void runCodalProbe(android.widget.Button button) {
        button.setEnabled(false);
        new Thread(() -> {
            String result = "UNVERIFIED";
            javax.net.ssl.HttpsURLConnection connection = null;
            try {
                String symbol = java.net.URLEncoder.encode("ونوین", "UTF-8");
                java.net.URL url = new java.net.URL("https://search.codal.ir/api/search/v2/q?Symbol=" + symbol + "&PageNumber=1");
                connection = (javax.net.ssl.HttpsURLConnection) url.openConnection();
                connection.setInstanceFollowRedirects(false);
                connection.setConnectTimeout(8000);
                connection.setReadTimeout(8000);
                connection.setRequestMethod("GET");
                connection.setRequestProperty("Accept", "application/json");
                connection.setRequestProperty("Accept-Encoding", "identity");
                int status = connection.getResponseCode();
                result = "HTTP " + status + " — داده تأیید نشده";
                if (status == 200) {
                    String mime = connection.getContentType();
                    if (mime != null && mime.toLowerCase(java.util.Locale.ROOT).split(";")[0].trim().equals("application/json")) {
                        try (InputStream input = connection.getInputStream();
                             java.io.ByteArrayOutputStream output = new java.io.ByteArrayOutputStream()) {
                            byte[] buf = new byte[4096];
                            int n;
                            while ((n = input.read(buf)) != -1) {
                                if (output.size() + n > 2 * 1024 * 1024) throw new java.io.IOException("RESPONSE_LIMIT");
                                output.write(buf, 0, n);
                            }
                            JSONObject json = new JSONObject(output.toString("UTF-8"));
                            org.json.JSONArray letters = json.optJSONArray("Letters");
                            if (letters != null) {
                                int matches = 0;
                                for (int i = 0; i < letters.length(); i++) {
                                    JSONObject row = letters.optJSONObject(i);
                                    if (row != null && "ونوین".equals(row.optString("Symbol").trim().replace('ي','ی').replace('ك','ک')) &&
                                        row.optLong("TracingNo", 0) > 0) matches++;
                                }
                                result = matches > 0 ? "CODAL_DIRECT — HTTP 200 — اطلاعیه‌های منطبق: " + matches
                                    : "HTTP 200 — هیچ اطلاعیه منطبق تأیید نشد";
                            }
                        }
                    }
                }
            } catch (java.net.UnknownHostException e) { result = "DNS_FAILED"; }
              catch (java.net.SocketTimeoutException e) { result = "TIMEOUT"; }
              catch (javax.net.ssl.SSLException e) { result = "TLS_FAILED"; }
              catch (Exception e) { result = "UNVERIFIED — " + e.getClass().getSimpleName(); }
            finally { if (connection != null) connection.disconnect(); }
            final String report = result;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                button.setEnabled(true);
                new android.app.AlertDialog.Builder(this).setTitle("نتیجه اتصال رسمی کدال")
                    .setMessage(report + "\nبدون TSETMC؛ فقط آزمون فهرست اطلاعیه‌ها")
                    .setPositiveButton("باشه", null).show();
            });
        }).start();
    }

    /**
     * Narrow native transport for official CODAL search. The only reachable
     * destination is the fixed official search endpoint; the page cannot supply
     * a URL, headers, cookies, redirect target, or arbitrary request body.
     */
    private void installCodalMessageListener() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        WebViewCompat.addWebMessageListener(
            webView,
            "sahambanNativeCodal",
            new HashSet<>(Arrays.asList("https://raminhashemi1.github.io")),
            (view, message, sourceOrigin, isMainFrame, replyProxy) -> {
                if (!isMainFrame || !isTrustedMainFrame(view, sourceOrigin)) {
                    postCodalResult(replyProxy, "", 0, "CODAL_NATIVE_ORIGIN_DENIED", "", "");
                    return;
                }
                if (message.getType() != WebMessageCompat.TYPE_STRING) {
                    postCodalResult(replyProxy, "", 0, "CODAL_NATIVE_INVALID_REQUEST", "", "");
                    return;
                }
                try {
                    JSONObject request = new JSONObject(message.getData());
                    String requestId = request.optString("requestId", "");
                    String symbol = request.optString("symbol", "").trim()
                        .replace('\u064a', '\u06cc').replace('\u0643', '\u06a9');
                    if (!"codal-search".equals(request.optString("type")) ||
                        !requestId.matches("[A-Za-z0-9._-]{1,80}") ||
                        !symbol.matches("[\\p{L}\\p{N}_]{1,20}")) {
                        postCodalResult(replyProxy, requestId, 0, "CODAL_NATIVE_INVALID_REQUEST", "", "");
                        return;
                    }
                    new Thread(() -> runOfficialCodalSearch(symbol, requestId, replyProxy),
                        "sahmino-codal-native-search").start();
                } catch (JSONException error) {
                    postCodalResult(replyProxy, "", 0, "CODAL_NATIVE_INVALID_REQUEST", "", "");
                }
            }
        );
    }

    private void runOfficialCodalSearch(String symbol, String requestId,
                                        JavaScriptReplyProxy replyProxy) {
        javax.net.ssl.HttpsURLConnection connection = null;
        try {
            String encoded = java.net.URLEncoder.encode(symbol, "UTF-8");
            String query = "Symbol=" + encoded + "&PageNumber=1";
            java.net.URL endpoint = new java.net.URL(
                "https://search.codal.ir/api/search/v2/q?" + query);
            connection = (javax.net.ssl.HttpsURLConnection) endpoint.openConnection();
            connection.setRequestMethod("GET");
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(10000);
            connection.setReadTimeout(15000);
            connection.setUseCaches(false);
            connection.setRequestProperty("Accept", "application/json, application/xml, text/xml;q=0.9");
            connection.setRequestProperty("Accept-Encoding", "identity");

            int status = connection.getResponseCode();
            if (status != 200) {
                String error = status == 401 || status == 403 ? "CODAL_ACCESS_DENIED" :
                    status == 429 ? "CODAL_RATE_LIMITED" :
                    status >= 500 ? "CODAL_HTTP_ERROR" :
                    status >= 300 && status < 400 ? "CODAL_REDIRECT_BLOCKED" :
                    "CODAL_HTTP_ERROR";
                postCodalResult(replyProxy, requestId, status, error, "", "");
                return;
            }

            String contentType = connection.getContentType() == null ? "" : connection.getContentType();
            String normalizedType = contentType.toLowerCase(java.util.Locale.ROOT)
                .split(";")[0].trim();
            boolean json = normalizedType.equals("application/json") ||
                normalizedType.equals("text/json");
            boolean xml = normalizedType.equals("application/xml") ||
                normalizedType.equals("text/xml") ||
                normalizedType.endsWith("+xml");
            if (!json && !xml) {
                postCodalResult(replyProxy, requestId, 502,
                    "CODAL_RESPONSE_UNVERIFIED", contentType, "");
                return;
            }

            String raw;
            try (InputStream input = connection.getInputStream();
                 java.io.ByteArrayOutputStream output = new java.io.ByteArrayOutputStream()) {
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    if (output.size() + count > 2 * 1024 * 1024) {
                        postCodalResult(replyProxy, requestId, 502,
                            "CODAL_RESPONSE_TOO_LARGE", contentType, "");
                        return;
                    }
                    output.write(buffer, 0, count);
                }
                raw = output.toString("UTF-8");
            }
            if (raw.trim().isEmpty()) {
                postCodalResult(replyProxy, requestId, 502,
                    "CODAL_EMPTY_RESPONSE", contentType, "");
                return;
            }

            if (json) {
                JSONObject payload = new JSONObject(raw);
                org.json.JSONArray letters = payload.optJSONArray("Letters");
                if (letters == null || letters.length() > 100) {
                    postCodalResult(replyProxy, requestId, 502,
                        "CODAL_INVALID_SCHEMA", contentType, "");
                    return;
                }
            } else if (!java.util.regex.Pattern.compile(
                    "<(?:[\\w.-]+:)?SearchReportListDto(?:\\s|>)",
                    java.util.regex.Pattern.CASE_INSENSITIVE).matcher(raw).find() ||
                !java.util.regex.Pattern.compile(
                    "<(?:[\\w.-]+:)?CodalLetterHeaderDto(?:\\s|>)",
                    java.util.regex.Pattern.CASE_INSENSITIVE).matcher(raw).find()) {
                postCodalResult(replyProxy, requestId, 502,
                    "CODAL_INVALID_XML_SCHEMA", contentType, "");
                return;
            }

            JSONObject result = new JSONObject();
            result.put("type", "codal-search-result");
            result.put("requestId", requestId);
            result.put("status", 200);
            result.put("contentType", contentType);
            result.put("raw", raw);
            result.put("source", "CODAL_DIRECT");
            result.put("directCodal", true);
            result.put("originVerified", true);
            result.put("fallbackUsed", false);
            replyProxy.postMessage(result.toString());
        } catch (java.net.UnknownHostException error) {
            postCodalResult(replyProxy, requestId, 0, "DNS_FAILED", "", "");
        } catch (java.net.SocketTimeoutException error) {
            postCodalResult(replyProxy, requestId, 0, "TIMEOUT", "", "");
        } catch (javax.net.ssl.SSLException error) {
            postCodalResult(replyProxy, requestId, 0, "TLS_FAILED", "", "");
        } catch (Exception error) {
            postCodalResult(replyProxy, requestId, 0, "CODAL_NATIVE_ERROR", "", "");
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private void postCodalResult(JavaScriptReplyProxy replyProxy, String requestId,
                                 int status, String error, String contentType, String raw) {
        try {
            JSONObject result = new JSONObject();
            result.put("type", "codal-search-result");
            result.put("requestId", requestId == null ? "" : requestId);
            result.put("status", status);
            result.put("error", error);
            result.put("contentType", contentType == null ? "" : contentType);
            result.put("raw", raw == null ? "" : raw);
            replyProxy.postMessage(result.toString());
        } catch (JSONException | RuntimeException ignored) {
            // A closed WebView/request must not crash the Android process.
        }
    }

    private void installBackupMessageListener() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        WebViewCompat.addWebMessageListener(
            webView,
            "sahambanNativeBackup",
            new HashSet<>(Arrays.asList("https://raminhashemi1.github.io")),
            (view, message, sourceOrigin, isMainFrame, replyProxy) -> {
                if (!isMainFrame || !isTrustedMainFrame(view, sourceOrigin)) {
                    replyProxy.postMessage("{\"type\":\"save-result\",\"status\":\"denied\"}");
                    return;
                }
                if (message.getType() != WebMessageCompat.TYPE_STRING) {
                    replyProxy.postMessage("{\"type\":\"save-result\",\"status\":\"invalid\"}");
                    return;
                }
                handleBackupExport(message.getData(), replyProxy);
            }
        );
    }

    private boolean isTrustedMainFrame(WebView view, Uri sourceOrigin) {
        if (!"https".equals(sourceOrigin.getScheme()) ||
            !"raminhashemi1.github.io".equals(sourceOrigin.getHost()) ||
            sourceOrigin.getPort() != -1) return false;
        Uri current = Uri.parse(view.getUrl() == null ? "" : view.getUrl());
        String path = current.getPath();
        return "https".equals(current.getScheme()) &&
            "raminhashemi1.github.io".equals(current.getHost()) &&
            current.getPort() == -1 &&
            path != null && path.startsWith("/sahamban/");
    }

    private void handleBackupExport(String raw, JavaScriptReplyProxy replyProxy) {
        if (pendingBackupBytes != null) {
            replyProxy.postMessage("{\"type\":\"save-result\",\"status\":\"busy\"}");
            return;
        }
        try {
            if (raw == null || raw.getBytes(StandardCharsets.UTF_8).length > MAX_BACKUP_BYTES) {
                throw new JSONException("BACKUP_TOO_LARGE");
            }
            JSONObject request = new JSONObject(raw);
            if (!"save-local-backup".equals(request.optString("type")) ||
                !request.optString("filename").matches(BACKUP_FILENAME_REGEX) ||
                !"application/json".equals(request.optString("mimeType"))) {
                throw new JSONException("INVALID_EXPORT_REQUEST");
            }
            String content = request.optString("content", "");
            byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
            if (bytes.length == 0 || bytes.length > MAX_BACKUP_BYTES) {
                throw new JSONException("BACKUP_TOO_LARGE");
            }
            validateBackupSnapshot(content);

            pendingBackupBytes = bytes;
            pendingBackupReply = replyProxy;
            Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            create.addCategory(Intent.CATEGORY_OPENABLE);
            create.setType("application/json");
            create.putExtra(Intent.EXTRA_TITLE, request.optString("filename"));
            try {
                startActivityForResult(create, CREATE_BACKUP_FILE);
                replyProxy.postMessage("{\"type\":\"save-result\",\"status\":\"picker_opened\"}");
            } catch (ActivityNotFoundException error) {
                clearPendingBackup();
                replyProxy.postMessage("{\"type\":\"save-result\",\"status\":\"unavailable\"}");
            }
        } catch (JSONException error) {
            replyProxy.postMessage("{\"type\":\"save-result\",\"status\":\"invalid\"}");
        }
    }

    private void validateBackupSnapshot(String content) throws JSONException {
        JSONObject snapshot = new JSONObject(content);
        if (!"sahamban-local-backup".equals(snapshot.optString("format")) ||
            snapshot.optInt("schema", -1) != 1) {
            throw new JSONException("INVALID_BACKUP_SCHEMA");
        }
        JSONObject items = snapshot.optJSONObject("items");
        if (items == null || items.length() < 1 || items.length() > BACKUP_KEYS.size()) {
            throw new JSONException("INVALID_BACKUP_ITEMS");
        }
        Iterator<String> keys = items.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            Object value = items.get(key);
            if (!BACKUP_KEYS.contains(key) || !(value instanceof String) ||
                ((String) value).length() > MAX_BACKUP_BYTES) {
                throw new JSONException("INVALID_BACKUP_ITEM");
            }
        }
    }

    private void clearPendingBackup() {
        pendingBackupBytes = null;
        pendingBackupReply = null;
    }

    private void reportBackupResult(String status) {
        JavaScriptReplyProxy reply = pendingBackupReply;
        clearPendingBackup();
        if (reply != null) {
            reply.postMessage("{\"type\":\"save-result\",\"status\":\"" + status + "\"}");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == CREATE_BACKUP_FILE) {
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                reportBackupResult("cancelled");
                return;
            }
            Uri destination = data.getData();
            if (!"content".equals(destination.getScheme()) || pendingBackupBytes == null) {
                reportBackupResult("failed");
                return;
            }
            try (OutputStream output = getContentResolver().openOutputStream(destination, "w")) {
                if (output == null) throw new java.io.IOException("OUTPUT_STREAM_UNAVAILABLE");
                output.write(pendingBackupBytes);
                output.flush();
            } catch (Exception error) {
                reportBackupResult("failed");
                return;
            }
            // A successful write is not enough: read the selected document back
            // and require an exact byte-for-byte match before reporting success.
            boolean exactReadback;
            try (InputStream input = getContentResolver().openInputStream(destination)) {
                if (input == null) throw new java.io.IOException("INPUT_STREAM_UNAVAILABLE");
                exactReadback = BackupFileVerifier.matches(input, pendingBackupBytes, MAX_BACKUP_BYTES);
            } catch (Exception error) {
                reportBackupResult("failed");
                return;
            }
            if (!exactReadback) {
                reportBackupResult("failed");
                return;
            }
            reportBackupResult("saved");
            return;
        }

        if (requestCode != PICK_FILE || fileCallback == null) return;
        Uri[] selected = null;
        if (resultCode == RESULT_OK && data != null) {
            ClipData clips = data.getClipData();
            if (clips != null && clips.getItemCount() > 0 && clips.getItemCount() <= 10) {
                selected = new Uri[clips.getItemCount()];
                for (int i = 0; i < clips.getItemCount(); i++) {
                    selected[i] = clips.getItemAt(i).getUri();
                }
            } else if (data.getData() != null) {
                selected = new Uri[]{data.getData()};
            }
        }
        fileCallback.onReceiveValue(selected);
        fileCallback = null;
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (fileCallback != null) {
            fileCallback.onReceiveValue(null);
            fileCallback = null;
        }
        clearPendingBackup();
        if (webView != null) webView.destroy();
        super.onDestroy();
    }
}
