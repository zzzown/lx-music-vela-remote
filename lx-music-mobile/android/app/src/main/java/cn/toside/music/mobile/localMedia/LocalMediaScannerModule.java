package cn.toside.music.mobile.localMedia;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.text.TextUtils;
import android.webkit.MimeTypeMap;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;

import com.facebook.react.bridge.ActivityEventListener;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.BaseActivityEventListener;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.modules.core.PermissionAwareActivity;
import com.facebook.react.modules.core.PermissionListener;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class LocalMediaScannerModule extends ReactContextBaseJavaModule {
  private static final int REQUEST_CODE_PICK_AUDIO = 42081;
  private static final int REQUEST_CODE_AUDIO_PERMISSION = 42082;

  private final ReactApplicationContext reactContext;
  private final ExecutorService executor = Executors.newSingleThreadExecutor();
  private Promise pendingPickPromise;
  private Promise pendingPermissionPromise;

  private final ActivityEventListener activityEventListener = new BaseActivityEventListener() {
    @Override
    public void onActivityResult(Activity activity, int requestCode, int resultCode, Intent data) {
      if (requestCode != REQUEST_CODE_PICK_AUDIO) return;
      Promise promise = pendingPickPromise;
      pendingPickPromise = null;
      if (promise == null) return;

      if (resultCode != Activity.RESULT_OK || data == null) {
        promise.resolve(Arguments.createArray());
        return;
      }

      List<Uri> uris = new ArrayList<>();
      ClipData clipData = data.getClipData();
      if (clipData != null) {
        for (int i = 0; i < clipData.getItemCount(); i++) {
          Uri uri = clipData.getItemAt(i).getUri();
          if (uri != null) uris.add(uri);
        }
      } else if (data.getData() != null) {
        uris.add(data.getData());
      }

      if (uris.isEmpty()) {
        promise.resolve(Arguments.createArray());
        return;
      }

      int takeFlags = data.getFlags() & Intent.FLAG_GRANT_READ_URI_PERMISSION;
      if (takeFlags == 0) takeFlags = Intent.FLAG_GRANT_READ_URI_PERMISSION;
      final int persistFlags = takeFlags;

      executor.execute(() -> {
        WritableArray result = Arguments.createArray();
        ContentResolver resolver = reactContext.getContentResolver();
        for (Uri uri : uris) {
          try {
            if ("content".equals(uri.getScheme())) {
              try {
                resolver.takePersistableUriPermission(uri, persistFlags);
              } catch (Throwable ignored) {}
            }
            WritableMap item = inspectAndNormalizeUri(uri);
            if (item != null) result.pushMap(item);
          } catch (Throwable ignored) {}
        }
        promise.resolve(result);
      });
    }
  };

  public LocalMediaScannerModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.reactContext = reactContext;
    reactContext.addActivityEventListener(activityEventListener);
  }

  @NonNull
  @Override
  public String getName() {
    return "LocalMediaScanner";
  }

  private String getRequiredAudioPermission() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      return Manifest.permission.READ_MEDIA_AUDIO;
    }
    return Manifest.permission.READ_EXTERNAL_STORAGE;
  }

  @ReactMethod
  public void checkAudioPermission(Promise promise) {
    String permission = getRequiredAudioPermission();
    int granted = ContextCompat.checkSelfPermission(reactContext, permission);
    promise.resolve(granted == PackageManager.PERMISSION_GRANTED);
  }

  @ReactMethod
  public void requestAudioPermission(Promise promise) {
    String permission = getRequiredAudioPermission();
    if (ContextCompat.checkSelfPermission(reactContext, permission) == PackageManager.PERMISSION_GRANTED) {
      promise.resolve(true);
      return;
    }
    Activity activity = getCurrentActivity();
    if (!(activity instanceof PermissionAwareActivity)) {
      promise.resolve(false);
      return;
    }
    pendingPermissionPromise = promise;
    PermissionAwareActivity permActivity = (PermissionAwareActivity) activity;
    permActivity.requestPermissions(new String[]{permission}, REQUEST_CODE_AUDIO_PERMISSION, new PermissionListener() {
      @Override
      public boolean onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode != REQUEST_CODE_AUDIO_PERMISSION) return false;
        Promise p = pendingPermissionPromise;
        pendingPermissionPromise = null;
        if (p != null) {
          boolean ok = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
          p.resolve(ok);
        }
        return true;
      }
    });
  }

  @ReactMethod
  public void scanMediaStore(int minDurationMs, Promise promise) {
    executor.execute(() -> {
      WritableArray list = Arguments.createArray();
      ContentResolver resolver = reactContext.getContentResolver();
      Uri collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
      String[] projection = new String[]{
        MediaStore.Audio.Media._ID,
        MediaStore.Audio.Media.TITLE,
        MediaStore.Audio.Media.ARTIST,
        MediaStore.Audio.Media.ALBUM,
        MediaStore.Audio.Media.DURATION,
        MediaStore.Audio.Media.SIZE,
        MediaStore.Audio.Media.DISPLAY_NAME,
        MediaStore.Audio.Media.MIME_TYPE,
        MediaStore.Audio.Media.DATA,
        MediaStore.Audio.Media.DATE_MODIFIED,
      };
      String selection = MediaStore.Audio.Media.DURATION + " >= ?";
      String[] selectionArgs = new String[]{String.valueOf(Math.max(0, minDurationMs))};
      String sortOrder = MediaStore.Audio.Media.DATE_MODIFIED + " DESC";

      Cursor cursor = null;
      try {
        cursor = resolver.query(collection, projection, selection, selectionArgs, sortOrder);
        if (cursor == null) {
          promise.resolve(list);
          return;
        }
        int idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
        int titleCol = cursor.getColumnIndex(MediaStore.Audio.Media.TITLE);
        int artistCol = cursor.getColumnIndex(MediaStore.Audio.Media.ARTIST);
        int albumCol = cursor.getColumnIndex(MediaStore.Audio.Media.ALBUM);
        int durationCol = cursor.getColumnIndex(MediaStore.Audio.Media.DURATION);
        int sizeCol = cursor.getColumnIndex(MediaStore.Audio.Media.SIZE);
        int nameCol = cursor.getColumnIndex(MediaStore.Audio.Media.DISPLAY_NAME);
        int mimeCol = cursor.getColumnIndex(MediaStore.Audio.Media.MIME_TYPE);
        int dataCol = cursor.getColumnIndex(MediaStore.Audio.Media.DATA);

        while (cursor.moveToNext()) {
          long id = cursor.getLong(idCol);
          long duration = durationCol >= 0 ? cursor.getLong(durationCol) : 0;
          long size = sizeCol >= 0 ? cursor.getLong(sizeCol) : 0;
          String title = titleCol >= 0 ? safeStr(cursor.getString(titleCol)) : "";
          String artist = artistCol >= 0 ? safeStr(cursor.getString(artistCol)) : "";
          String album = albumCol >= 0 ? safeStr(cursor.getString(albumCol)) : "";
          String displayName = nameCol >= 0 ? safeStr(cursor.getString(nameCol)) : "";
          String mimeType = mimeCol >= 0 ? safeStr(cursor.getString(mimeCol)) : "";
          String dataPath = dataCol >= 0 ? safeStr(cursor.getString(dataCol)) : "";
          Uri contentUri = ContentUris.withAppendedId(collection, id);

          if ("<unknown>".equalsIgnoreCase(artist)) artist = "";
          if ("<unknown>".equalsIgnoreCase(album)) album = "";

          String resolvedPath = "";
          if (!TextUtils.isEmpty(dataPath)) {
            File file = new File(dataPath);
            if (file.exists() && file.canRead() && file.length() > 0) {
              resolvedPath = file.getAbsolutePath();
            }
          }
          if (TextUtils.isEmpty(resolvedPath)) {
            resolvedPath = contentUri.toString();
          }
          if (size <= 0 && !TextUtils.isEmpty(dataPath)) {
            File file = new File(dataPath);
            if (file.exists()) size = file.length();
          }
          if (TextUtils.isEmpty(displayName) && !TextUtils.isEmpty(dataPath)) {
            displayName = new File(dataPath).getName();
          }
          String ext = getExtension(displayName, mimeType);
          if (TextUtils.isEmpty(title)) {
            title = stripExtension(displayName);
          }

          String folderPath = "";
          String folderName = "根目录";
          if (!TextUtils.isEmpty(dataPath)) {
            File parent = new File(dataPath).getParentFile();
            if (parent != null) {
              folderPath = parent.getAbsolutePath();
              folderName = TextUtils.isEmpty(parent.getName()) ? "根目录" : parent.getName();
            }
          }

          WritableMap map = Arguments.createMap();
          map.putString("id", String.valueOf(id));
          map.putString("title", title);
          map.putString("artist", artist);
          map.putString("album", album);
          map.putDouble("duration", duration);
          map.putDouble("size", size);
          map.putString("displayName", displayName);
          map.putString("mimeType", mimeType);
          map.putString("path", resolvedPath);
          map.putString("contentUri", contentUri.toString());
          map.putString("folderPath", folderPath);
          map.putString("folderName", folderName);
          map.putString("ext", ext);
          list.pushMap(map);
        }
        promise.resolve(list);
      } catch (Throwable err) {
        promise.reject("SCAN_MEDIASTORE_ERROR", err.getMessage(), err);
      } finally {
        if (cursor != null) cursor.close();
      }
    });
  }

  @ReactMethod
  public void pickAudioFiles(Promise promise) {
    Activity activity = getCurrentActivity();
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "当前界面不可用");
      return;
    }
    if (pendingPickPromise != null) {
      pendingPickPromise.reject("CANCELLED", "已开启新的文件选择");
      pendingPickPromise = null;
    }
    pendingPickPromise = promise;
    try {
      Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
      intent.addCategory(Intent.CATEGORY_OPENABLE);
      intent.setType("audio/*");
      intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
      intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
        "audio/*",
        "application/ogg",
        "application/x-ogg",
        "application/flac",
      });
      intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
      activity.startActivityForResult(intent, REQUEST_CODE_PICK_AUDIO);
    } catch (Throwable err) {
      pendingPickPromise = null;
      promise.reject("PICK_AUDIO_ERROR", err.getMessage(), err);
    }
  }

  private WritableMap inspectAndNormalizeUri(Uri uri) {
    ContentResolver resolver = reactContext.getContentResolver();
    String displayName = "";
    long size = 0;
    String mimeType = safeStr(resolver.getType(uri));

    Cursor cursor = null;
    try {
      cursor = resolver.query(uri, new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}, null, null, null);
      if (cursor != null && cursor.moveToFirst()) {
        int nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
        int sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE);
        if (nameIdx >= 0) displayName = safeStr(cursor.getString(nameIdx));
        if (sizeIdx >= 0 && !cursor.isNull(sizeIdx)) size = cursor.getLong(sizeIdx);
      }
    } catch (Throwable ignored) {
    } finally {
      if (cursor != null) cursor.close();
    }

    if (TextUtils.isEmpty(displayName)) {
      displayName = uri.getLastPathSegment();
      if (displayName != null && displayName.contains("/")) {
        displayName = displayName.substring(displayName.lastIndexOf('/') + 1);
      }
      if (TextUtils.isEmpty(displayName)) displayName = "audio_" + System.currentTimeMillis() + ".mp3";
    }

    String resolvedPath = tryResolveRealPath(uri);
    if (TextUtils.isEmpty(resolvedPath)) {
      resolvedPath = copyUriToImportedDir(uri, displayName, size);
    }
    if (TextUtils.isEmpty(resolvedPath)) {
      resolvedPath = uri.toString();
    }

    String title = stripExtension(displayName);
    String artist = "";
    String album = "";
    long duration = 0;

    MediaMetadataRetriever mmr = new MediaMetadataRetriever();
    try {
      if (resolvedPath.startsWith("/")) {
        mmr.setDataSource(resolvedPath);
      } else {
        mmr.setDataSource(reactContext, uri);
      }
      String metaTitle = safeStr(mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE));
      String metaArtist = safeStr(mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST));
      String metaAlbum = safeStr(mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM));
      String metaDur = safeStr(mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION));
      if (!TextUtils.isEmpty(metaTitle)) title = metaTitle;
      if (!TextUtils.isEmpty(metaArtist)) artist = metaArtist;
      if (!TextUtils.isEmpty(metaAlbum)) album = metaAlbum;
      if (!TextUtils.isEmpty(metaDur)) {
        try { duration = Long.parseLong(metaDur); } catch (NumberFormatException ignored) {}
      }
    } catch (Throwable ignored) {
    } finally {
      try { mmr.release(); } catch (Throwable ignored) {}
    }

    String ext = getExtension(displayName, mimeType);
    String folderPath = "";
    String folderName = "已选文件";
    if (resolvedPath.startsWith("/")) {
      File parent = new File(resolvedPath).getParentFile();
      if (parent != null) {
        folderPath = parent.getAbsolutePath();
        folderName = TextUtils.isEmpty(parent.getName()) ? "根目录" : parent.getName();
      }
    }

    WritableMap map = Arguments.createMap();
    map.putString("id", resolvedPath);
    map.putString("title", title);
    map.putString("artist", artist);
    map.putString("album", album);
    map.putDouble("duration", duration);
    map.putDouble("size", size);
    map.putString("displayName", displayName);
    map.putString("mimeType", mimeType);
    map.putString("path", resolvedPath);
    map.putString("contentUri", uri.toString());
    map.putString("folderPath", folderPath);
    map.putString("folderName", folderName);
    map.putString("ext", ext);
    return map;
  }

  private String tryResolveRealPath(Uri uri) {
    if ("file".equalsIgnoreCase(uri.getScheme())) {
      String p = uri.getPath();
      if (p != null && new File(p).exists() && new File(p).canRead()) return p;
    }
    try {
      if (DocumentsContract.isDocumentUri(reactContext, uri)) {
        String authority = uri.getAuthority();
        if ("com.android.externalstorage.documents".equals(authority)) {
          String docId = DocumentsContract.getDocumentId(uri);
          String[] split = docId.split(":", 2);
          if (split.length == 2 && "primary".equalsIgnoreCase(split[0])) {
            File file = new File(Environment.getExternalStorageDirectory(), split[1]);
            if (file.exists() && file.canRead()) return file.getAbsolutePath();
          }
        } else if ("com.android.providers.media.documents".equals(authority)) {
          String docId = DocumentsContract.getDocumentId(uri);
          String[] split = docId.split(":", 2);
          if (split.length == 2 && "audio".equalsIgnoreCase(split[0])) {
            Uri contentUri = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, Long.parseLong(split[1]));
            Cursor c = null;
            try {
              c = reactContext.getContentResolver().query(contentUri, new String[]{MediaStore.Audio.Media.DATA}, null, null, null);
              if (c != null && c.moveToFirst()) {
                String data = c.getString(0);
                if (!TextUtils.isEmpty(data) && new File(data).exists() && new File(data).canRead()) {
                  return data;
                }
              }
            } finally {
              if (c != null) c.close();
            }
          }
        }
      }
    } catch (Throwable ignored) {}
    return "";
  }

  private String copyUriToImportedDir(Uri uri, String displayName, long size) {
    File dir = new File(reactContext.getFilesDir(), "imported_local_music");
    if (!dir.exists() && !dir.mkdirs()) return "";
    String safeName = displayName.replaceAll("[\\\\/:*?\"<>|]", "_");
    String baseName = stripExtension(safeName);
    String ext = getExtension(safeName, "");
    String finalName = size > 0
      ? baseName + "_" + size + (TextUtils.isEmpty(ext) ? "" : "." + ext)
      : safeName;
    File dest = new File(dir, finalName);
    if (dest.exists() && dest.length() > 0 && (size <= 0 || dest.length() == size)) {
      return dest.getAbsolutePath();
    }
    try (InputStream in = reactContext.getContentResolver().openInputStream(uri);
         OutputStream out = new FileOutputStream(dest)) {
      if (in == null) return "";
      byte[] buf = new byte[16 * 1024];
      int len;
      while ((len = in.read(buf)) != -1) {
        out.write(buf, 0, len);
      }
      out.flush();
      return dest.getAbsolutePath();
    } catch (Throwable ignored) {
      if (dest.exists()) dest.delete();
      return "";
    }
  }

  private static String safeStr(String s) {
    return s == null ? "" : s.trim();
  }

  private static String stripExtension(String name) {
    if (TextUtils.isEmpty(name)) return "";
    int dot = name.lastIndexOf('.');
    return dot > 0 ? name.substring(0, dot) : name;
  }

  private static String getExtension(String name, String mimeType) {
    if (!TextUtils.isEmpty(name)) {
      int dot = name.lastIndexOf('.');
      if (dot > 0 && dot < name.length() - 1) {
        return name.substring(dot + 1).toLowerCase(Locale.ROOT);
      }
    }
    if (!TextUtils.isEmpty(mimeType)) {
      String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mimeType);
      if (!TextUtils.isEmpty(ext)) return ext.toLowerCase(Locale.ROOT);
    }
    return "mp3";
  }
}
