package cn.toside.music.mobile.theme;

import android.content.Context;
import android.graphics.Color;
import android.os.Build;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableMap;

public class MaterialYouModule extends ReactContextBaseJavaModule {
  private final ReactApplicationContext reactContext;

  public MaterialYouModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.reactContext = reactContext;
  }

  @NonNull
  @Override
  public String getName() {
    return "MaterialYou";
  }

  @ReactMethod
  public void isSupported(Promise promise) {
    promise.resolve(Build.VERSION.SDK_INT >= Build.VERSION_CODES.S);
  }

  private String toRgb(int colorResId) {
    Context ctx = reactContext;
    int color = ContextCompat.getColor(ctx, colorResId);
    return "rgb(" + Color.red(color) + ", " + Color.green(color) + ", " + Color.blue(color) + ")";
  }

  @ReactMethod
  public void getDynamicPalette(boolean isDark, Promise promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
      promise.resolve(null);
      return;
    }
    try {
      WritableMap map = Arguments.createMap();
      if (isDark) {
        map.putString("primary", toRgb(android.R.color.system_accent1_200));
        map.putString("onPrimary", toRgb(android.R.color.system_accent1_800));
        map.putString("primaryContainer", toRgb(android.R.color.system_accent1_700));
        map.putString("onPrimaryContainer", toRgb(android.R.color.system_accent1_100));
        map.putString("secondary", toRgb(android.R.color.system_accent2_200));
        map.putString("secondaryContainer", toRgb(android.R.color.system_accent2_700));
        map.putString("onSecondaryContainer", toRgb(android.R.color.system_accent2_100));
        map.putString("surface", toRgb(android.R.color.system_neutral1_900));
        map.putString("surfaceDim", toRgb(android.R.color.system_neutral1_1000));
        map.putString("surfaceContainerLowest", toRgb(android.R.color.system_neutral1_1000));
        map.putString("surfaceContainerLow", toRgb(android.R.color.system_neutral1_900));
        map.putString("surfaceContainer", toRgb(android.R.color.system_neutral1_800));
        map.putString("surfaceContainerHigh", toRgb(android.R.color.system_neutral1_800));
        map.putString("surfaceContainerHighest", toRgb(android.R.color.system_neutral1_700));
        map.putString("onSurface", toRgb(android.R.color.system_neutral1_100));
        map.putString("onSurfaceVariant", toRgb(android.R.color.system_neutral2_200));
        map.putString("outline", toRgb(android.R.color.system_neutral2_400));
        map.putString("outlineVariant", toRgb(android.R.color.system_neutral2_700));
        map.putString("seedRgb", toRgb(android.R.color.system_accent1_500));
      } else {
        map.putString("primary", toRgb(android.R.color.system_accent1_600));
        map.putString("onPrimary", toRgb(android.R.color.system_neutral1_0));
        map.putString("primaryContainer", toRgb(android.R.color.system_accent1_100));
        map.putString("onPrimaryContainer", toRgb(android.R.color.system_accent1_900));
        map.putString("secondary", toRgb(android.R.color.system_accent2_600));
        map.putString("secondaryContainer", toRgb(android.R.color.system_accent2_100));
        map.putString("onSecondaryContainer", toRgb(android.R.color.system_accent2_900));
        map.putString("surface", toRgb(android.R.color.system_neutral1_10));
        map.putString("surfaceDim", toRgb(android.R.color.system_neutral1_100));
        map.putString("surfaceContainerLowest", toRgb(android.R.color.system_neutral1_0));
        map.putString("surfaceContainerLow", toRgb(android.R.color.system_neutral1_50));
        map.putString("surfaceContainer", toRgb(android.R.color.system_neutral1_100));
        map.putString("surfaceContainerHigh", toRgb(android.R.color.system_neutral1_100));
        map.putString("surfaceContainerHighest", toRgb(android.R.color.system_neutral1_200));
        map.putString("onSurface", toRgb(android.R.color.system_neutral1_900));
        map.putString("onSurfaceVariant", toRgb(android.R.color.system_neutral2_700));
        map.putString("outline", toRgb(android.R.color.system_neutral2_500));
        map.putString("outlineVariant", toRgb(android.R.color.system_neutral2_200));
        map.putString("seedRgb", toRgb(android.R.color.system_accent1_600));
      }
      promise.resolve(map);
    } catch (Throwable err) {
      promise.reject("MATERIAL_YOU_ERROR", err.getMessage(), err);
    }
  }
}
