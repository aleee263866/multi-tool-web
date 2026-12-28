// L'APK è la web app dentro una sua finestra: qui c'è solo quello che il browser del telefono da solo non dà.
package it.multitool.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;

public class Principale extends Activity {
  private static final String CASA = "https://aleee263866.github.io/multi-tool-web/";
  private static final int SCELTA = 1;
  private WebView web;
  private ValueCallback<Uri[]> attesa;
  private Uri scatto;

  @Override
  protected void onCreate(Bundle stato) {
    super.onCreate(stato);
    web = new WebView(this);
    web.setBackgroundColor(0xff1c1b1e);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    web.addJavascriptInterface(new Ponte(), "Android");
    web.setWebViewClient(new WebViewClient() {
      // Senza @Override: la firma è di Android 7, la piattaforma con cui si compila è la 6
      public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (!r.isForMainFrame() || r.getUrl().toString().startsWith(CASA)) return false;
        apri(new Intent(Intent.ACTION_VIEW, r.getUrl())); // i link di fuori vanno al browser
        return true;
      }
      @Override
      public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (!r.isForMainFrame()) return;
        v.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><body style='background:#1c1b1e;color:#eee;font:18px sans-serif;text-align:center;padding:30vh 24px'>"
            + "<p>La prima volta serve internet.</p><a style='color:#f66' href='" + CASA + "'>Riprova</a>", "text/html", "utf-8", null);
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override
      public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> r, FileChooserParams p) {
        if (attesa != null) attesa.onReceiveValue(null);
        attesa = r;
        scegli(p);
        return true;
      }
    });
    setContentView(web);
    web.loadUrl(CASA);
  }

  private void scegli(WebChromeClient.FileChooserParams p) {
    ArrayList<String> tipi = new ArrayList<>();
    boolean foto = false;
    for (String riga : p.getAcceptTypes()) {
      for (String t : riga.split(",")) {
        t = t.trim();
        if (t.startsWith(".")) t = MimeTypeMap.getSingleton().getMimeTypeFromExtension(t.substring(1).toLowerCase());
        if (t == null || t.isEmpty() || tipi.contains(t)) continue;
        tipi.add(t);
        foto |= t.startsWith("image/");
      }
    }
    Intent apri = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE);
    apri.setType(tipi.size() == 1 ? tipi.get(0) : "*/*");
    if (tipi.size() > 1) apri.putExtra(Intent.EXTRA_MIME_TYPES, tipi.toArray(new String[0]));
    apri.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE);
    Intent scelta = Intent.createChooser(apri, null);
    scatto = null;
    if (foto) {
      ContentValues c = new ContentValues();
      c.put("_display_name", "Foto " + System.currentTimeMillis() + ".jpg");
      c.put("mime_type", "image/jpeg");
      scatto = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, c);
      Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, scatto);
      camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
      camera.setClipData(ClipData.newRawUri("", scatto));
      scelta.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { camera });
    }
    try { startActivityForResult(scelta, SCELTA); } catch (ActivityNotFoundException e) { rispondi(null); }
  }

  @Override
  protected void onActivityResult(int richiesta, int esito, Intent dati) {
    if (richiesta != SCELTA) return;
    ArrayList<Uri> scelti = new ArrayList<>();
    if (esito == RESULT_OK) {
      ClipData c = dati == null ? null : dati.getClipData();
      if (c != null) for (int i = 0; i < c.getItemCount(); i++) scelti.add(c.getItemAt(i).getUri());
      else if (dati != null && dati.getData() != null) scelti.add(dati.getData());
    }
    // La fotocamera non restituisce niente: scrive nel posto che le è stato dato
    boolean dallaCamera = esito == RESULT_OK && scelti.isEmpty() && scatto != null;
    if (dallaCamera) scelti.add(scatto);
    else if (scatto != null) getContentResolver().delete(scatto, null, null);
    scatto = null;
    rispondi(scelti.isEmpty() ? null : scelti.toArray(new Uri[0]));
  }

  private void rispondi(Uri[] u) {
    if (attesa != null) attesa.onReceiveValue(u);
    attesa = null;
  }

  private void apri(Intent i) {
    try { startActivity(i); } catch (ActivityNotFoundException e) { Toast.makeText(this, "Nessuna app per aprirlo", Toast.LENGTH_SHORT).show(); }
  }

  @Override
  public void onBackPressed() {
    if (web.canGoBack()) web.goBack(); else super.onBackPressed();
  }

  /** Quello che la pagina chiede al telefono: appunti, salvare e condividere, schermo acceso. */
  private class Ponte {
    private final Map<String, Uri> file = new HashMap<>();
    private final Map<String, OutputStream> aperti = new HashMap<>();
    private final Map<String, String> tipi = new HashMap<>();
    private int n;

    @JavascriptInterface
    public String leggi() {
      ClipData c = ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).getPrimaryClip();
      if (c == null || c.getItemCount() == 0) return "";
      CharSequence t = c.getItemAt(0).coerceToText(Principale.this);
      return t == null ? "" : t.toString();
    }

    @JavascriptInterface
    public void copia(String testo) {
      ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Multi-Tool", testo));
    }

    @JavascriptInterface
    public synchronized String inizio(String nome, String tipo) {
      ContentValues c = new ContentValues();
      c.put("_display_name", nome.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " "));
      c.put("mime_type", tipo);
      c.put("relative_path", "Download/Multi-Tool");
      try {
        Uri u = getContentResolver().insert(Uri.parse("content://media/external/downloads"), c);
        String id = String.valueOf(++n);
        aperti.put(id, getContentResolver().openOutputStream(u));
        file.put(id, u);
        tipi.put(id, tipo);
        return id;
      } catch (Exception e) { return ""; }
    }

    @JavascriptInterface
    public synchronized boolean pezzo(String id, String base64) {
      try { aperti.get(id).write(Base64.decode(base64, Base64.DEFAULT)); return true; } catch (Exception e) { return false; }
    }

    @JavascriptInterface
    public synchronized boolean fine(String id) {
      try { aperti.remove(id).close(); return true; } catch (Exception e) { return false; }
    }

    @JavascriptInterface
    public synchronized void condividi(String elenco) {
      ArrayList<Uri> u = new ArrayList<>();
      String tipo = null;
      for (String id : elenco.split(",")) {
        if (file.get(id) == null) continue;
        u.add(file.get(id));
        tipo = tipo == null || tipo.equals(tipi.get(id)) ? tipi.get(id) : "*/*";
      }
      if (u.isEmpty()) return;
      Intent i = new Intent(u.size() == 1 ? Intent.ACTION_SEND : Intent.ACTION_SEND_MULTIPLE).setType(tipo);
      if (u.size() == 1) i.putExtra(Intent.EXTRA_STREAM, u.get(0)); else i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, u);
      ClipData c = ClipData.newRawUri("", u.get(0));
      for (int k = 1; k < u.size(); k++) c.addItem(new ClipData.Item(u.get(k)));
      i.setClipData(c);
      i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
      final Intent scelta = Intent.createChooser(i, "Salvato in Download/Multi-Tool");
      runOnUiThread(new Runnable() { public void run() { apri(scelta); } });
    }

    @JavascriptInterface
    public void sveglia(final boolean acceso) {
      runOnUiThread(new Runnable() { public void run() {
        if (acceso) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
      } });
    }
  }
}
