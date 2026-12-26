package cn.toside.music.mobile.band;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.modules.core.DeviceEventManagerModule;
import com.xiaomi.xms.wearable.BaseApi;
import com.xiaomi.xms.wearable.Status;
import com.xiaomi.xms.wearable.Wearable;
import com.xiaomi.xms.wearable.auth.AuthApi;
import com.xiaomi.xms.wearable.auth.Permission;
import com.xiaomi.xms.wearable.message.MessageApi;
import com.xiaomi.xms.wearable.message.OnMessageReceivedListener;
import com.xiaomi.xms.wearable.node.DataItem;
import com.xiaomi.xms.wearable.node.DataQueryResult;
import com.xiaomi.xms.wearable.node.DataSubscribeResult;
import com.xiaomi.xms.wearable.node.Node;
import com.xiaomi.xms.wearable.node.NodeApi;
import com.xiaomi.xms.wearable.node.OnDataChangedListener;

import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * React Native native bridge wrapping Xiaomi Wearable SDK (com.xiaomi.xms.wearable)
 * and Android STREAM_MUSIC volume control.
 */
public class BandInterconnectModule extends ReactContextBaseJavaModule {
  public static final String MODULE_NAME = "BandInterconnect";
  private static final String TAG = "BandInterconnect";
  private static final String VOLUME_CHANGED_ACTION = "android.media.VOLUME_CHANGED_ACTION";
  private static final String EXTRA_VOLUME_STREAM_TYPE = "android.media.EXTRA_VOLUME_STREAM_TYPE";

  private static final String STATE_IDLE = "IDLE";
  private static final String STATE_CONNECTING = "CONNECTING";
  private static final String STATE_NO_DEVICE = "NO_DEVICE";
  private static final String STATE_NO_PERMISSION = "NO_PERMISSION";
  private static final String STATE_CONNECTED = "CONNECTED";
  private static final String STATE_DISCONNECTED = "DISCONNECTED";
  private static final String STATE_ERROR = "ERROR";

  private final ReactApplicationContext reactContext;
  private final AudioManager audioManager;
  private final Handler mainHandler = new Handler(Looper.getMainLooper());

  private volatile String connState = STATE_IDLE;
  private volatile String activeNodeId = null;
  private volatile String activeNodeName = "";
  private volatile boolean hasPermission = false;
  private volatile boolean messageListenerRegistered = false;
  private volatile boolean connectionSubscribed = false;
  private volatile String lastError = "";
  private BroadcastReceiver volumeReceiver = null;

  private final OnMessageReceivedListener messageListener = new OnMessageReceivedListener() {
    @Override
    public void onMessageReceived(String nodeId, byte[] message) {
      if (message == null) return;
      String text = new String(message, StandardCharsets.UTF_8);
      String preview = text.length() > 80 ? text.substring(0, 80) + "..." : text;
      emitLog("info", "RAW RX(" + message.length + "B): " + preview);
      WritableMap map = Arguments.createMap();
      map.putString("nodeId", nodeId != null ? nodeId : "");
      map.putString("data", text);
      emitEvent("band:message", map);
    }
  };

  private final OnDataChangedListener dataChangedListener = (id, data, result) -> {
    if (data != null && data.getType() == DataItem.ITEM_CONNECTION.getType()) {
      boolean connected = result != null && result.getConnectedStatus() == DataSubscribeResult.RESULT_CONNECTION_CONNECTED;
      emitLog("info", "Connection state changed: " + (connected ? "CONNECTED" : "DISCONNECTED"));
      if (connected && !TextUtils.isEmpty(activeNodeId)) {
        updateState(STATE_CONNECTED, activeNodeId, activeNodeName, hasPermission, "");
        ensureMessageListener(activeNodeId, null);
      } else {
        updateState(STATE_DISCONNECTED, activeNodeId, activeNodeName, hasPermission, "Device disconnected");
      }
    }
  };

  public BandInterconnectModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.reactContext = reactContext;
    this.audioManager = (AudioManager) reactContext.getSystemService(Context.AUDIO_SERVICE);
    registerVolumeReceiver();
  }

  @NonNull
  @Override
  public String getName() {
    return MODULE_NAME;
  }

  private void registerVolumeReceiver() {
    if (volumeReceiver != null) return;
    volumeReceiver = new BroadcastReceiver() {
      @Override
      public void onReceive(Context context, Intent intent) {
        if (intent == null || !VOLUME_CHANGED_ACTION.equals(intent.getAction())) return;
        int streamType = intent.getIntExtra(EXTRA_VOLUME_STREAM_TYPE, -1);
        if (streamType == AudioManager.STREAM_MUSIC) {
          WritableMap map = Arguments.createMap();
          map.putInt("vol", readVolumePercent());
          emitEvent("band:volume", map);
        }
      }
    };
    IntentFilter filter = new IntentFilter(VOLUME_CHANGED_ACTION);
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        reactContext.registerReceiver(volumeReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
      } else {
        reactContext.registerReceiver(volumeReceiver, filter);
      }
    } catch (Throwable t) {
      Log.w(TAG, "Failed to register volume receiver", t);
    }
  }

  private void unregisterVolumeReceiver() {
    if (volumeReceiver != null) {
      try {
        reactContext.unregisterReceiver(volumeReceiver);
      } catch (Throwable ignored) {
      }
      volumeReceiver = null;
    }
  }

  private void emitEvent(String name, @Nullable WritableMap params) {
    try {
      if (reactContext.hasActiveReactInstance()) {
        reactContext
          .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
          .emit(name, params);
      }
    } catch (Throwable t) {
      Log.w(TAG, "emitEvent failed: " + name, t);
    }
  }

  private void emitLog(String level, String message) {
    WritableMap map = Arguments.createMap();
    map.putString("level", level);
    map.putString("msg", message);
    map.putDouble("ts", System.currentTimeMillis());
    emitEvent("band:log", map);
  }

  private WritableMap buildStatusMap() {
    WritableMap map = Arguments.createMap();
    map.putString("state", connState);
    map.putString("deviceId", activeNodeId != null ? activeNodeId : "");
    map.putString("deviceName", activeNodeName != null ? activeNodeName : "");
    map.putBoolean("hasPermission", hasPermission);
    map.putString("lastError", lastError != null ? lastError : "");
    map.putString("packageName", reactContext.getPackageName());
    return map;
  }

  private void updateState(String newState, @Nullable String nodeId, @Nullable String nodeName, boolean perm, String err) {
    this.connState = newState;
    if (nodeId != null) this.activeNodeId = nodeId;
    if (nodeName != null) this.activeNodeName = nodeName;
    this.hasPermission = perm;
    this.lastError = err != null ? err : "";
    emitEvent("band:status", buildStatusMap());
  }

  private String statusToText(Status status) {
    if (status == null) return "null status";
    int code = status.getCode();
    switch (code) {
      case 0: return "SUCCESS(0)";
      case -1: return "CANCELLED(-1)";
      case -2: return "TIMEOUT(-2)";
      case -3: return "INTERRUPTED(-3)";
      case -4: return "DISCONNECTED(-4)";
      case -5: return "PACKAGE_NOT_INSTALLED(-5)";
      case -6: return "SIGNATURE_VERIFY_FAILED(-6)";
      case -7: return "PERMISSION_DENIED(-7)";
      case -8: return "APP_NOT_INSTALLED(-8)";
      default: return "STATUS(" + code + ")";
    }
  }

  private int readVolumePercent() {
    if (audioManager == null) return 0;
    int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
    if (max <= 0) return 0;
    int cur = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
    return Math.max(0, Math.min(100, Math.round((cur * 100f) / max)));
  }

  @ReactMethod
  public void getStatus(Promise promise) {
    promise.resolve(buildStatusMap());
  }

  @ReactMethod
  public void connect(Promise promise) {
    mainHandler.post(() -> {
      updateState(STATE_CONNECTING, activeNodeId, activeNodeName, hasPermission, "");
      emitLog("info", "Connecting to Mi Fitness XMS wearable service...");
      try {
        NodeApi nodeApi = Wearable.getNodeApi(reactContext);
        nodeApi.getConnectedNodes(new BaseApi.Callback<List<Node>>() {
          @Override
          public void onSuccess(List<Node> nodes) {
            if (nodes == null || nodes.isEmpty()) {
              emitLog("warn", "No connected wearable devices reported by Mi Fitness");
              updateState(STATE_NO_DEVICE, "", "", false, "未检测到已连接的小米穿戴设备");
              if (promise != null) promise.resolve(buildStatusMap());
              return;
            }
            Node node = nodes.get(0);
            String nodeId = node.getId();
            String nodeName = node.getName() != null ? node.getName() : nodeId;
            activeNodeId = nodeId;
            activeNodeName = nodeName;
            emitLog("info", "Found node: " + nodeName);
            checkPermissionsAndSubscribe(nodeId, nodeName, promise);
          }

          @Override
          public void onFailure(Status status) {
            String err = "获取已连接设备失败: " + statusToText(status);
            emitLog("error", err);
            updateState(STATE_ERROR, activeNodeId, activeNodeName, false, err);
            if (promise != null) promise.resolve(buildStatusMap());
          }
        });
      } catch (Throwable t) {
        String err = "连接异常: " + t.getMessage();
        emitLog("error", err);
        updateState(STATE_ERROR, activeNodeId, activeNodeName, false, err);
        if (promise != null) promise.resolve(buildStatusMap());
      }
    });
  }

  private void checkPermissionsAndSubscribe(String nodeId, String nodeName, @Nullable Promise promise) {
    try {
      AuthApi authApi = Wearable.getAuthApi(reactContext);
      Permission[] perms = new Permission[]{Permission.DEVICE_MANAGER, Permission.NOTIFY};
      authApi.checkPermissions(nodeId, perms, new BaseApi.Callback<Boolean[]>() {
        @Override
        public void onSuccess(Boolean[] results) {
          boolean granted = results != null && results.length > 0;
          if (granted) {
            for (Boolean b : results) {
              if (b == null || !b) {
                granted = false;
                break;
              }
            }
          }
          if (!granted) {
            emitLog("warn", "Mi Fitness permission missing; tap Request Permission in Settings");
            updateState(STATE_NO_PERMISSION, nodeId, nodeName, false, "需要申请小米运动健康穿戴权限");
            if (promise != null) promise.resolve(buildStatusMap());
            return;
          }
          hasPermission = true;
          queryAndSubscribeNode(nodeId, nodeName, promise);
        }

        @Override
        public void onFailure(Status status) {
          String err = "检查权限失败: " + statusToText(status);
          emitLog("error", err);
          updateState(STATE_NO_PERMISSION, nodeId, nodeName, false, err);
          if (promise != null) promise.resolve(buildStatusMap());
        }
      });
    } catch (Throwable t) {
      String err = "权限检查异常: " + t.getMessage();
      emitLog("error", err);
      updateState(STATE_ERROR, nodeId, nodeName, false, err);
      if (promise != null) promise.resolve(buildStatusMap());
    }
  }

  private void queryAndSubscribeNode(String nodeId, String nodeName, @Nullable Promise promise) {
    try {
      NodeApi nodeApi = Wearable.getNodeApi(reactContext);
      if (!connectionSubscribed) {
        nodeApi.subscribe(nodeId, DataItem.ITEM_CONNECTION, dataChangedListener);
        connectionSubscribed = true;
      }
      nodeApi.query(nodeId, DataItem.ITEM_CONNECTION, new BaseApi.Callback<DataQueryResult>() {
        @Override
        public void onSuccess(DataQueryResult result) {
          if (result == null || !result.isConnected) {
            emitLog("warn", "Node reported disconnected: " + nodeName);
            updateState(STATE_DISCONNECTED, nodeId, nodeName, true, "手环当前未连接");
            if (promise != null) promise.resolve(buildStatusMap());
            return;
          }
          ensureMessageListener(nodeId, promise);
        }

        @Override
        public void onFailure(Status status) {
          emitLog("warn", "Query connection failed: " + statusToText(status) + ", still trying listener");
          ensureMessageListener(nodeId, promise);
        }
      });
    } catch (Throwable t) {
      String err = "查询连接异常: " + t.getMessage();
      emitLog("error", err);
      updateState(STATE_ERROR, nodeId, nodeName, hasPermission, err);
      if (promise != null) promise.resolve(buildStatusMap());
    }
  }

  private void ensureMessageListener(String nodeId, @Nullable Promise promise) {
    try {
      MessageApi messageApi = Wearable.getMessageApi(reactContext);
      if (messageListenerRegistered) {
        try {
          messageApi.removeListener(nodeId, status -> {});
        } catch (Throwable ignored) {
        }
        messageListenerRegistered = false;
      }
      messageApi.addListener(nodeId, messageListener, status -> {
        if (status != null && status.isSuccess()) {
          messageListenerRegistered = true;
          emitLog("info", "Message listener registered for " + activeNodeName);
          updateState(STATE_CONNECTED, nodeId, activeNodeName, true, "");
        } else {
          String err = "注册消息监听失败: " + statusToText(status);
          emitLog("error", err);
          updateState(STATE_ERROR, nodeId, activeNodeName, hasPermission, err);
        }
        if (promise != null) promise.resolve(buildStatusMap());
      });
    } catch (Throwable t) {
      String msg = t.getMessage() != null ? t.getMessage() : "";
      if (msg.contains("you have registered")) {
        messageListenerRegistered = true;
        emitLog("warn", "Listener already registered; reusing active listener");
        updateState(STATE_CONNECTED, nodeId, activeNodeName, hasPermission, "");
        if (promise != null) promise.resolve(buildStatusMap());
        return;
      }
      String err = "监听异常: " + msg;
      emitLog("error", err);
      updateState(STATE_ERROR, nodeId, activeNodeName, hasPermission, err);
      if (promise != null) promise.resolve(buildStatusMap());
    }
  }

  @ReactMethod
  public void requestPermission(Promise promise) {
    mainHandler.post(() -> {
      try {
        NodeApi nodeApi = Wearable.getNodeApi(reactContext);
        nodeApi.getConnectedNodes(new BaseApi.Callback<List<Node>>() {
          @Override
          public void onSuccess(List<Node> nodes) {
            if (nodes == null || nodes.isEmpty()) {
              updateState(STATE_NO_DEVICE, "", "", false, "未检测到已连接的小米穿戴设备");
              promise.resolve(buildStatusMap());
              return;
            }
            Node node = nodes.get(0);
            activeNodeId = node.getId();
            activeNodeName = node.getName() != null ? node.getName() : node.getId();
            AuthApi authApi = Wearable.getAuthApi(reactContext);
            Permission[] perms = new Permission[]{Permission.DEVICE_MANAGER, Permission.NOTIFY};
            emitLog("info", "Requesting Mi Fitness permission for " + activeNodeName);
            authApi.requestPermission(activeNodeId, perms, new BaseApi.Callback<Permission[]>() {
              @Override
              public void onSuccess(Permission[] granted) {
                emitLog("info", "Permission granted, establishing listener...");
                hasPermission = true;
                queryAndSubscribeNode(activeNodeId, activeNodeName, promise);
              }

              @Override
              public void onFailure(Status status) {
                String err = "权限申请被拒绝: " + statusToText(status);
                emitLog("error", err);
                updateState(STATE_NO_PERMISSION, activeNodeId, activeNodeName, false, err);
                promise.resolve(buildStatusMap());
              }
            });
          }

          @Override
          public void onFailure(Status status) {
            String err = "获取设备失败: " + statusToText(status);
            emitLog("error", err);
            updateState(STATE_ERROR, activeNodeId, activeNodeName, false, err);
            promise.resolve(buildStatusMap());
          }
        });
      } catch (Throwable t) {
        String err = "申请权限异常: " + t.getMessage();
        emitLog("error", err);
        updateState(STATE_ERROR, activeNodeId, activeNodeName, false, err);
        promise.resolve(buildStatusMap());
      }
    });
  }

  @ReactMethod
  public void disconnect(Promise promise) {
    mainHandler.post(() -> {
      try {
        String nodeId = activeNodeId;
        if (!TextUtils.isEmpty(nodeId)) {
          if (messageListenerRegistered) {
            Wearable.getMessageApi(reactContext).removeListener(nodeId, status -> {});
          }
          if (connectionSubscribed) {
            Wearable.getNodeApi(reactContext).unsubscribe(nodeId, DataItem.ITEM_CONNECTION);
          }
        }
      } catch (Throwable t) {
        Log.w(TAG, "disconnect error", t);
      } finally {
        messageListenerRegistered = false;
        connectionSubscribed = false;
        updateState(STATE_DISCONNECTED, activeNodeId, activeNodeName, hasPermission, "");
        emitLog("info", "Disconnected");
        if (promise != null) promise.resolve(buildStatusMap());
      }
    });
  }

  @ReactMethod
  public void sendMessage(String json, Promise promise) {
    if (TextUtils.isEmpty(activeNodeId)) {
      promise.resolve(buildSendResult(false, -4, "NO_ACTIVE_NODE"));
      return;
    }
    try {
      byte[] bytes = (json != null ? json : "").getBytes(StandardCharsets.UTF_8);
      Wearable.getMessageApi(reactContext).sendMessage(activeNodeId, bytes, status -> {
        boolean ok = status != null && status.isSuccess();
        int code = status != null ? status.getCode() : -99;
        if (!ok) {
          emitLog("warn", "sendMessage failed: " + statusToText(status));
        }
        promise.resolve(buildSendResult(ok, code, ok ? "" : statusToText(status)));
      });
    } catch (Throwable t) {
      promise.resolve(buildSendResult(false, -99, t.getMessage() != null ? t.getMessage() : "exception"));
    }
  }

  private WritableMap buildSendResult(boolean ok, int code, String err) {
    WritableMap map = Arguments.createMap();
    map.putBoolean("ok", ok);
    map.putInt("code", code);
    map.putString("err", err);
    return map;
  }

  @ReactMethod
  public void getVolume(Promise promise) {
    promise.resolve(readVolumePercent());
  }

  @ReactMethod
  public void adjustVolume(int deltaSteps, Promise promise) {
    if (audioManager == null) {
      promise.resolve(0);
      return;
    }
    int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
    int cur = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
    int target = Math.max(0, Math.min(max, cur + deltaSteps));
    audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0);
    promise.resolve(readVolumePercent());
  }

  @ReactMethod
  public void adjustVolumePercent(int deltaPercent, Promise promise) {
    if (audioManager == null) {
      promise.resolve(0);
      return;
    }
    int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
    if (max <= 0) {
      promise.resolve(0);
      return;
    }
    int curStep = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
    int curPct = readVolumePercent();
    int targetPct = Math.max(0, Math.min(100, curPct + deltaPercent));
    int targetStep = Math.round((targetPct / 100f) * max);
    if (targetStep == curStep && targetPct != curPct) {
      targetStep = Math.max(0, Math.min(max, curStep + (deltaPercent > 0 ? 1 : -1)));
    }
    audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, targetStep, 0);
    promise.resolve(readVolumePercent());
  }

  @ReactMethod
  public void setVolume(int percent, Promise promise) {
    if (audioManager == null) {
      promise.resolve(0);
      return;
    }
    int clamped = Math.max(0, Math.min(100, percent));
    int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
    int target = Math.round((clamped / 100f) * max);
    audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0);
    promise.resolve(readVolumePercent());
  }

  @ReactMethod
  public void addListener(String eventName) {
    // Required for React Native NativeEventEmitter
  }

  @ReactMethod
  public void removeListeners(int count) {
    // Required for React Native NativeEventEmitter
  }

  @Override
  public void invalidate() {
    unregisterVolumeReceiver();
    try {
      String nodeId = activeNodeId;
      if (!TextUtils.isEmpty(nodeId)) {
        if (messageListenerRegistered) {
          Wearable.getMessageApi(reactContext).removeListener(nodeId, status -> {});
        }
        if (connectionSubscribed) {
          Wearable.getNodeApi(reactContext).unsubscribe(nodeId, DataItem.ITEM_CONNECTION);
        }
      }
    } catch (Throwable ignored) {
    }
    messageListenerRegistered = false;
    connectionSubscribed = false;
    super.invalidate();
  }
}
