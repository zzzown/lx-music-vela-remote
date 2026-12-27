import interconnect from '@system.interconnect'
import vibrator from '@system.vibrator'
import storage from '@system.storage'
import prompt from '@system.prompt'
import {
  QUEUE_LIST_ID,
  DEFAULT_PAGE_SIZE,
  parseIncoming,
  resolveIncomingProgress,
  buildHello,
  buildCmd,
  buildGetState,
  buildGetLists,
  buildGetTracks,
  buildPlayTrack,
} from './protocol'

const VIB_KEY = 'band_vib_on'

export function createBridge() {
  const listeners = []
  let reqSeq = 1
  let conn = null
  let initialized = false
  let progressTimer = 0
  let lastCmdAt = 0

  const state = {
    apkStatus: 'UNKNOWN',
    readyState: -1,
    connected: false,
    playing: false,
    title: '未连接',
    singer: '请在手机打开 LX Band',
    cur: 0,
    dur: 0,
    mode: 'listLoop',
    vol: 50,
    listId: '',
    listName: '未同步',
    idx: -1,
    total: 0,
    lastSyncAt: 0,
    lastStateTs: 0,
    lastSeekAt: 0,
    lastErr: '',
    vibOn: true,
    lists: [],
    listsLoading: false,
    tracksReqId: 0,
    tracksListId: QUEUE_LIST_ID,
    tracksListName: '播放队列',
    tracksPage: 0,
    tracksSize: DEFAULT_PAGE_SIZE,
    tracksTotal: 0,
    tracksCurIdx: -1,
    tracks: [],
    tracksLoading: false,
  }

  function nextReqId() {
    reqSeq += 1
    if (reqSeq > 99999999) reqSeq = 1
    return reqSeq
  }

  function emit() {
    for (let i = 0; i < listeners.length; i++) {
      try {
        listeners[i](state)
      } catch (e) {}
    }
  }

  function vibrate() {
    if (!state.vibOn) return
    try {
      vibrator.vibrate({ mode: 'short' })
    } catch (e) {}
  }

  function showTip(msg) {
    if (!msg) return
    try {
      prompt.showToast({ message: String(msg), duration: 1500 })
    } catch (e) {}
  }

  function refreshConnMeta() {
    if (!conn) return
    try {
      if (typeof conn.getApkStatus === 'function') {
        const s = conn.getApkStatus()
        if (s) {
          state.apkStatus = String(s)
          state.connected = s === 'CONNECTED'
        }
      }
    } catch (e) {}
    try {
      if (typeof conn.getReadyState === 'function') {
        conn.getReadyState({
          success: function (res) {
            if (res && typeof res.status === 'number') {
              state.readyState = res.status
              if (res.status === 1) state.connected = true
            }
            emit()
          },
          fail: function () {},
        })
      }
    } catch (e) {}
  }

  function sendJson(obj, onFail) {
    if (!conn) {
      init()
    }
    if (!conn) {
      state.lastErr = '通道未就绪'
      emit()
      if (onFail) onFail('通道未就绪')
      return false
    }
    try {
      // Xiaomi Vela interconnect.send expects a plain JS Object for data.
      conn.send({
        data: obj,
        success: function () {
          state.lastErr = ''
        },
        fail: function (data, code) {
          const msg = '发失败 ' + (code != null ? code : '') + (data ? ' ' + String(data) : '')
          state.lastErr = msg
          emit()
          if (onFail) onFail(msg)
        },
      })
      return true
    } catch (e) {
      state.lastErr = '发送异常'
      emit()
      if (onFail) onFail('发送异常')
      return false
    }
  }

  function onMessage(evt) {
    if (!evt) return
    const raw = evt.data !== undefined ? evt.data : (evt.message !== undefined ? evt.message : evt)
    const msg = parseIncoming(raw)
    if (!msg) return

    state.connected = true
    state.apkStatus = 'CONNECTED'
    state.lastSyncAt = Date.now()
    state.lastErr = ''

    if (msg.t === 'state') {
      if (typeof msg.ts === 'number' && state.lastStateTs > 0 && msg.ts < state.lastStateTs && (state.lastStateTs - msg.ts) < 60000) {
        return
      }
      if (typeof msg.ts === 'number') {
        state.lastStateTs = msg.ts
      }
      const nextProgress = resolveIncomingProgress(state, msg)
      state.playing = Boolean(msg.playing)
      state.title = msg.title || '未播放'
      state.singer = msg.singer || ''
      state.cur = nextProgress.cur
      state.dur = nextProgress.dur
      state.mode = msg.mode || 'listLoop'
      state.vol = typeof msg.vol === 'number' ? msg.vol : state.vol
      state.listId = msg.listId || ''
      state.listName = msg.listName || ''
      state.idx = typeof msg.idx === 'number' ? msg.idx : -1
      state.total = typeof msg.total === 'number' ? msg.total : 0
      emit()
    } else if (msg.t === 'lists') {
      state.lists = Array.isArray(msg.items) ? msg.items : []
      state.listsLoading = false
      emit()
    } else if (msg.t === 'tracks') {
      if (state.tracksReqId && msg.reqId && msg.reqId !== state.tracksReqId) return
      state.tracksListId = msg.listId || state.tracksListId
      state.tracksListName = msg.listName || state.tracksListName
      state.tracksPage = typeof msg.page === 'number' ? msg.page : 0
      state.tracksSize = typeof msg.size === 'number' ? msg.size : DEFAULT_PAGE_SIZE
      state.tracksTotal = typeof msg.total === 'number' ? msg.total : 0
      state.tracksCurIdx = typeof msg.curIdx === 'number' ? msg.curIdx : -1
      state.tracks = Array.isArray(msg.items) ? msg.items : []
      state.tracksLoading = false
      emit()
    } else if (msg.t === 'ack') {
      if (!msg.ok && msg.err) {
        state.lastErr = String(msg.err)
        showTip(msg.err)
        emit()
      }
    }
  }

  function loadVibPref() {
    try {
      storage.get({
        key: VIB_KEY,
        default: '1',
        success: function (val) {
          state.vibOn = val !== '0'
          emit()
        },
        fail: function () {},
      })
    } catch (e) {}
  }

  function setVibOn(on) {
    state.vibOn = Boolean(on)
    try {
      storage.set({
        key: VIB_KEY,
        value: state.vibOn ? '1' : '0',
        success: function () {},
        fail: function () {},
      })
    } catch (e) {}
    emit()
  }

  function init() {
    if (initialized) return
    initialized = true
    loadVibPref()
    try {
      conn = interconnect.instance()
      conn.onmessage = onMessage
      conn.onopen = function () {
        state.connected = true
        state.apkStatus = 'CONNECTED'
        state.lastErr = ''
        emit()
        sendJson(buildHello())
      }
      conn.onclose = function () {
        state.connected = false
        state.apkStatus = 'DISCONNECTED'
        emit()
      }
      conn.onerror = function (err) {
        state.lastErr = err && err.data ? String(err.data) : '通道错误'
        emit()
      }
      refreshConnMeta()
      sendJson(buildHello())
    } catch (e) {
      conn = null
      state.lastErr = 'interconnect不可用'
      emit()
    }
  }

  function startProgressTicker() {
    stopProgressTicker()
    progressTimer = setInterval(function () {
      if (state.playing && state.dur > 0 && state.cur < state.dur) {
        state.cur += 1
        emit()
      }
    }, 1000)
  }

  function stopProgressTicker() {
    if (progressTimer) {
      clearInterval(progressTimer)
      progressTimer = 0
    }
  }

  function subscribe(fn) {
    if (listeners.indexOf(fn) === -1) {
      listeners.push(fn)
    }
    return function () {
      const idx = listeners.indexOf(fn)
      if (idx !== -1) listeners.splice(idx, 1)
    }
  }

  function hello() {
    vibrate()
    refreshConnMeta()
    sendJson(buildHello(), showTip)
    sendJson(buildGetState(nextReqId()), showTip)
  }

  function sendCommand(act, val) {
    const now = Date.now()
    if (now - lastCmdAt < 180) return
    lastCmdAt = now
    vibrate()
    if (act === 'seek_delta' && typeof val === 'number') {
      const next = state.cur + val
      state.cur = Math.max(0, state.dur > 0 ? Math.min(state.dur, next) : next)
      state.lastSeekAt = now
      emit()
    }
    sendJson(buildCmd(nextReqId(), act, val), showTip)
  }

  function requestLists() {
    state.listsLoading = true
    emit()
    const ok = sendJson(buildGetLists(nextReqId()), function (err) {
      state.listsLoading = false
      showTip(err)
      emit()
    })
    if (!ok) {
      state.listsLoading = false
      emit()
    }
  }

  function requestTracks(listId, listName, page) {
    const rid = nextReqId()
    state.tracksReqId = rid
    state.tracksListId = listId || QUEUE_LIST_ID
    if (listName) state.tracksListName = listName
    state.tracksLoading = true
    emit()
    const ok = sendJson(buildGetTracks(rid, state.tracksListId, page, DEFAULT_PAGE_SIZE), function (err) {
      state.tracksLoading = false
      showTip(err)
      emit()
    })
    if (!ok) {
      state.tracksLoading = false
      emit()
    }
  }

  function playTrack(listId, index) {
    vibrate()
    sendJson(buildPlayTrack(nextReqId(), listId, index), showTip)
  }

  return {
    state: state,
    init: init,
    hello: hello,
    subscribe: subscribe,
    refreshConnMeta: refreshConnMeta,
    sendCommand: sendCommand,
    requestLists: requestLists,
    requestTracks: requestTracks,
    playTrack: playTrack,
    setVibOn: setVibOn,
    startProgressTicker: startProgressTicker,
    stopProgressTicker: stopProgressTicker,
    showTip: showTip,
  }
}
